importScripts('presets.js');

const STORAGE_KEY = 'envSpooferConfig';
const DNR_DEVICE_RULE_ID = 1001;
const DNR_LOCALE_RULE_ID = 1002;
const DNR_OFFLINE_RULE_IDS = [1003, 1004, 1005, 1006];

const ALL_RESOURCE_TYPES = [
  'main_frame',
  'sub_frame',
  'stylesheet',
  'script',
  'image',
  'font',
  'object',
  'xmlhttprequest',
  'ping',
  'csp_report',
  'media',
  'websocket',
  'webtransport',
  'webbundle',
  'other'
];

function mergeWithDefaults(saved) {
  return {
    gps: { ...DEFAULT_CONFIG.gps, ...(saved?.gps || {}) },
    device: { ...DEFAULT_CONFIG.device, ...(saved?.device || {}) },
    network: { ...DEFAULT_CONFIG.network, ...(saved?.network || {}) },
    proxy: { ...DEFAULT_CONFIG.proxy, ...(saved?.proxy || {}) },
    savedLocations: Array.isArray(saved?.savedLocations) ? saved.savedLocations : [],
    excludedDomains: Array.isArray(saved?.excludedDomains) ? saved.excludedDomains : []
  };
}

async function getConfig() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return mergeWithDefaults(result[STORAGE_KEY]);
}

function buildAcceptLanguage(locale) {
  const primary = (locale || 'en-US').trim();
  const base = primary.split('-')[0];
  if (base && base !== primary) {
    return `${primary},${base};q=0.9,en-US;q=0.8,en;q=0.7`;
  }
  return `${primary},en-US;q=0.9,en;q=0.8`;
}

async function applyDnrRules(config) {
  const removeRuleIds = [
    DNR_DEVICE_RULE_ID,
    DNR_LOCALE_RULE_ID,
    ...DNR_OFFLINE_RULE_IDS
  ];
  const addRules = [];

  const excludedDomains = Array.isArray(config.excludedDomains)
    ? config.excludedDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
    : [];
  const excludedInitiators = [chrome.runtime.id, ...excludedDomains];

  const baseCondition = {
    urlFilter: '*',
    resourceTypes: ALL_RESOURCE_TYPES,
    excludedInitiatorDomains: excludedInitiators
  };
  if (excludedDomains.length > 0) {
    baseCondition.excludedRequestDomains = excludedDomains;
  }

  // 1. Device HTTP headers (User-Agent + Client Hints)
  const dev = config.device;
  if (dev?.enabled && dev.userAgent) {
    const requestHeaders = [
      {
        header: 'User-Agent',
        operation: 'set',
        value: dev.userAgent
      }
    ];

    const hasClientHints = Boolean(dev.chUa && dev.chUa.trim());
    if (hasClientHints) {
      requestHeaders.push(
        { header: 'Sec-CH-UA', operation: 'set', value: dev.chUa },
        { header: 'Sec-CH-UA-Mobile', operation: 'set', value: dev.chMobile || (dev.mobile ? '?1' : '?0') },
        { header: 'Sec-CH-UA-Platform', operation: 'set', value: `"${dev.chPlatform || 'Windows'}"` },
        { header: 'Sec-CH-UA-Model', operation: 'set', value: `"${dev.chModel || ''}"` }
      );

      if (dev.chPlatformVersion) {
        requestHeaders.push({
          header: 'Sec-CH-UA-Platform-Version',
          operation: 'set',
          value: `"${dev.chPlatformVersion}"`
        });
      }
      if (dev.chFullVersionList) {
        requestHeaders.push({
          header: 'Sec-CH-UA-Full-Version-List',
          operation: 'set',
          value: dev.chFullVersionList
        });
      }
      if (typeof dev.chArch === 'string') {
        requestHeaders.push({
          header: 'Sec-CH-UA-Arch',
          operation: 'set',
          value: `"${dev.chArch}"`
        });
      }
      if (typeof dev.chBitness === 'string') {
        requestHeaders.push({
          header: 'Sec-CH-UA-Bitness',
          operation: 'set',
          value: `"${dev.chBitness}"`
        });
      }
    } else {
      // Safari / Firefox do not send Chromium Client Hints
      requestHeaders.push(
        { header: 'Sec-CH-UA', operation: 'remove' },
        { header: 'Sec-CH-UA-Mobile', operation: 'remove' },
        { header: 'Sec-CH-UA-Platform', operation: 'remove' },
        { header: 'Sec-CH-UA-Model', operation: 'remove' },
        { header: 'Sec-CH-UA-Platform-Version', operation: 'remove' },
        { header: 'Sec-CH-UA-Full-Version-List', operation: 'remove' },
        { header: 'Sec-CH-UA-Arch', operation: 'remove' },
        { header: 'Sec-CH-UA-Bitness', operation: 'remove' }
      );
    }

    addRules.push({
      id: DNR_DEVICE_RULE_ID,
      priority: 1,
      action: { type: 'modifyHeaders', requestHeaders },
      condition: { ...baseCondition }
    });
  }

  // 2. Accept-Language header matching GPS locale
  const gps = config.gps;
  if (gps?.enabled && gps.spoofLocale && gps.locale) {
    addRules.push({
      id: DNR_LOCALE_RULE_ID,
      priority: 1,
      action: {
        type: 'modifyHeaders',
        requestHeaders: [
          {
            header: 'Accept-Language',
            operation: 'set',
            value: buildAcceptLanguage(gps.locale)
          }
        ]
      },
      condition: { ...baseCondition }
    });
  }

  // 3. Real Offline blocking at network stack level (excluding extension's own UI & excluded domains)
  const net = config.network;
  if (net?.enabled && !net.onLine && net.blockWhenOffline) {
    const schemes = ['http://', 'https://', 'ws://', 'wss://'];
    schemes.forEach((schemePrefix, idx) => {
      const offlineCond = {
        urlFilter: schemePrefix,
        resourceTypes: ALL_RESOURCE_TYPES,
        excludedInitiatorDomains: excludedInitiators
      };
      if (excludedDomains.length > 0) {
        offlineCond.excludedRequestDomains = excludedDomains;
      }
      addRules.push({
        id: DNR_OFFLINE_RULE_IDS[idx],
        priority: 10,
        action: { type: 'block' },
        condition: offlineCond
      });
    });
  }

  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules
    });
  } catch (err) {
    console.error('[EnvSpoofer] Failed to update DNR rules:', err);
  }
}

async function applyProxyAndPrivacy(proxyConfig) {
  const proxyActive = Boolean(proxyConfig?.enabled && proxyConfig?.host?.trim());

  try {
    if (!proxyActive) {
      await chrome.proxy.settings.clear({ scope: 'regular' });
    } else {
      const scheme = ['http', 'https', 'socks4', 'socks5'].includes(proxyConfig.scheme)
        ? proxyConfig.scheme
        : 'http';
      const port = Number(proxyConfig.port) || 8080;
      const bypassList = (proxyConfig.bypassList || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await chrome.proxy.settings.set({
        value: {
          mode: 'fixed_servers',
          rules: {
            singleProxy: {
              scheme,
              host: proxyConfig.host.trim(),
              port
            },
            bypassList
          }
        },
        scope: 'regular'
      });
    }
  } catch (err) {
    console.error('[EnvSpoofer] Failed to apply proxy settings:', err);
  }

  // WebRTC IP leak protection when proxy is active
  try {
    if (chrome.privacy?.network?.webRTCIPHandlingPolicy) {
      if (proxyActive && proxyConfig.protectWebRtc) {
        await chrome.privacy.network.webRTCIPHandlingPolicy.set({
          value: 'disable_non_proxied_udp'
        });
      } else {
        await chrome.privacy.network.webRTCIPHandlingPolicy.clear({});
      }
    }
  } catch (err) {
    console.error('[EnvSpoofer] Failed to update WebRTC privacy policy:', err);
  }
}

async function updateBadge(config) {
  const activeCount = [
    config.gps?.enabled,
    config.device?.enabled,
    config.network?.enabled,
    config.proxy?.enabled && Boolean(config.proxy?.host?.trim())
  ].filter(Boolean).length;

  if (activeCount > 0) {
    await chrome.action.setBadgeText({ text: String(activeCount) });
    await chrome.action.setBadgeBackgroundColor({ color: '#10b981' });
  } else {
    await chrome.action.setBadgeText({ text: '' });
  }
}

async function syncAll(config) {
  await Promise.all([
    applyDnrRules(config),
    applyProxyAndPrivacy(config.proxy),
    updateBadge(config)
  ]);
}

chrome.runtime.onInstalled.addListener(async () => {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const config = mergeWithDefaults(result[STORAGE_KEY]);
  await chrome.storage.local.set({ [STORAGE_KEY]: config });
  await syncAll(config);
});

chrome.runtime.onStartup.addListener(async () => {
  const config = await getConfig();
  await syncAll(config);
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area === 'local' && changes[STORAGE_KEY]) {
    const config = mergeWithDefaults(changes[STORAGE_KEY].newValue);
    await syncAll(config);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'RELOAD_ACTIVE_TAB') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.tabs.reload(tabs[0].id);
      }
      sendResponse({ ok: true });
    });
    return true;
  }
  return false;
});
