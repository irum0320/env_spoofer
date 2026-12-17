importScripts('presets.js');

const STORAGE_KEY = 'envSpooferConfig';
const ALL_DNR_RULE_IDS = [
  1001, 1002, 1003, 1004, 1005, 1006,
  1011, 1012, 1013, 1014, 1015, 1016
];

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
    siteScope: {
      ...DEFAULT_CONFIG.siteScope,
      ...(saved?.siteScope || {}),
      includedDomains: Array.isArray(saved?.siteScope?.includedDomains)
        ? saved.siteScope.includedDomains
        : []
    },
    settings: { ...DEFAULT_CONFIG.settings, ...(saved?.settings || {}) },
    savedLocations: Array.isArray(saved?.savedLocations) ? saved.savedLocations : [],
    savedProfiles: Array.isArray(saved?.savedProfiles) ? saved.savedProfiles : [],
    excludedDomains: Array.isArray(saved?.excludedDomains) ? saved.excludedDomains : [],
    lastToggleSnapshot: saved?.lastToggleSnapshot || null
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

function pushScopedRule(addRules, baseId, secondaryId, priority, action, urlFilter, config) {
  const scopeMode = config.siteScope?.mode === 'only' ? 'only' : 'all';

  if (scopeMode === 'only') {
    const included = (config.siteScope?.includedDomains || [])
      .map((d) => String(d).trim().toLowerCase())
      .filter(Boolean);
    if (included.length === 0) return;

    // 1) Main & sub-frame navigations to whitelisted domains
    addRules.push({
      id: baseId,
      priority,
      action,
      condition: {
        urlFilter,
        resourceTypes: ['main_frame', 'sub_frame'],
        requestDomains: included
      }
    });
    // 2) Subresources & API requests initiated by whitelisted domains
    addRules.push({
      id: secondaryId,
      priority,
      action,
      condition: {
        urlFilter,
        resourceTypes: ALL_RESOURCE_TYPES,
        initiatorDomains: included,
        excludedInitiatorDomains: [chrome.runtime.id]
      }
    });
    return;
  }

  // Default 'all' mode (blacklist)
  const excludedDomains = (config.excludedDomains || [])
    .map((d) => String(d).trim().toLowerCase())
    .filter(Boolean);
  const condition = {
    urlFilter,
    resourceTypes: ALL_RESOURCE_TYPES,
    excludedInitiatorDomains: [chrome.runtime.id, ...excludedDomains]
  };
  if (excludedDomains.length > 0) {
    condition.excludedRequestDomains = excludedDomains;
  }
  addRules.push({ id: baseId, priority, action, condition });
}

async function applyDnrRules(config) {
  const addRules = [];

  // 1. Device HTTP headers (User-Agent + Client Hints)
  const dev = config.device;
  if (dev?.enabled && dev.userAgent) {
    const requestHeaders = [
      { header: 'User-Agent', operation: 'set', value: dev.userAgent }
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
        requestHeaders.push({ header: 'Sec-CH-UA-Platform-Version', operation: 'set', value: `"${dev.chPlatformVersion}"` });
      }
      if (dev.chFullVersionList) {
        requestHeaders.push({ header: 'Sec-CH-UA-Full-Version-List', operation: 'set', value: dev.chFullVersionList });
      }
      if (typeof dev.chArch === 'string') {
        requestHeaders.push({ header: 'Sec-CH-UA-Arch', operation: 'set', value: `"${dev.chArch}"` });
      }
      if (typeof dev.chBitness === 'string') {
        requestHeaders.push({ header: 'Sec-CH-UA-Bitness', operation: 'set', value: `"${dev.chBitness}"` });
      }
    } else {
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

    pushScopedRule(
      addRules,
      1001,
      1011,
      1,
      { type: 'modifyHeaders', requestHeaders },
      '*',
      config
    );
  }

  // 2. Accept-Language header matching GPS locale
  const gps = config.gps;
  if (gps?.enabled && gps.spoofLocale && gps.locale) {
    pushScopedRule(
      addRules,
      1002,
      1012,
      1,
      {
        type: 'modifyHeaders',
        requestHeaders: [
          { header: 'Accept-Language', operation: 'set', value: buildAcceptLanguage(gps.locale) }
        ]
      },
      '*',
      config
    );
  }

  // 3. Real Offline blocking at network stack level
  const net = config.network;
  if (net?.enabled && !net.onLine && net.blockWhenOffline) {
    const schemes = ['http://', 'https://', 'ws://', 'wss://'];
    schemes.forEach((schemePrefix, idx) => {
      pushScopedRule(
        addRules,
        1003 + idx,
        1013 + idx,
        10,
        { type: 'block' },
        schemePrefix,
        config
      );
    });
  }

  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ALL_DNR_RULE_IDS,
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
            singleProxy: { scheme, host: proxyConfig.host.trim(), port },
            bypassList
          }
        },
        scope: 'regular'
      });
    }
  } catch (err) {
    console.error('[EnvSpoofer] Failed to apply proxy settings:', err);
  }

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
    const isWhitelist = config.siteScope?.mode === 'only';
    await chrome.action.setBadgeText({ text: String(activeCount) });
    await chrome.action.setBadgeBackgroundColor({ color: isWhitelist ? '#3b82f6' : '#10b981' });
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

function reloadActiveTab() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (tab?.id && tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://') || tab.url.startsWith('file://'))) {
      chrome.tabs.reload(tab.id);
    }
  });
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

// Keyboard shortcut: Alt+Shift+E toggles all spoofing ON/OFF with state memory
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-all-spoofing') return;
  const config = await getConfig();
  const anyOn = Boolean(
    config.gps.enabled ||
    config.device.enabled ||
    config.network.enabled ||
    config.proxy.enabled
  );

  if (anyOn) {
    config.lastToggleSnapshot = {
      gps: config.gps.enabled,
      device: config.device.enabled,
      network: config.network.enabled,
      proxy: config.proxy.enabled
    };
    config.gps.enabled = false;
    config.device.enabled = false;
    config.network.enabled = false;
    config.proxy.enabled = false;
  } else {
    const snap = config.lastToggleSnapshot;
    if (snap && (snap.gps || snap.device || snap.network || snap.proxy)) {
      config.gps.enabled = Boolean(snap.gps);
      config.device.enabled = Boolean(snap.device);
      config.network.enabled = Boolean(snap.network);
      config.proxy.enabled = Boolean(snap.proxy);
    } else {
      config.gps.enabled = true;
      config.device.enabled = true;
    }
  }

  await chrome.storage.local.set({ [STORAGE_KEY]: config });
  if (config.settings?.autoReload) {
    reloadActiveTab();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'RELOAD_ACTIVE_TAB') {
    reloadActiveTab();
    sendResponse({ ok: true });
    return true;
  }
  return false;
});
