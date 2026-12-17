const STORAGE_KEY = 'envSpooferConfig';

let config = structuredClone(DEFAULT_CONFIG);
let saveTimer = null;
let autoReloadTimer = null;
let activeTabHost = '';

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

function $(id) {
  return document.getElementById(id);
}

function setSaveStatus(text) {
  const el = $('save-status');
  if (el) el.textContent = text;
}

function normalizeDomain(raw) {
  const trimmed = String(raw || '').trim().toLowerCase();
  if (!trimmed) return '';
  try {
    const withProto = trimmed.includes('://') ? trimmed : `https://${trimmed}`;
    return new URL(withProto).hostname.toLowerCase();
  } catch (_e) {
    return trimmed.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  }
}

function triggerAutoReloadIfEnabled() {
  if (!config.settings?.autoReload) return;
  if (autoReloadTimer) clearTimeout(autoReloadTimer);
  autoReloadTimer = setTimeout(() => {
    chrome.runtime.sendMessage({ type: 'RELOAD_ACTIVE_TAB' });
  }, 250);
}

function saveConfig(immediate = false, mayAutoReload = false) {
  updateStatusPills();
  const commit = () => {
    chrome.storage.local.set({ [STORAGE_KEY]: config }, () => {
      if (mayAutoReload && config.settings?.autoReload) {
        setSaveStatus('저장 완료 ✓ (자동 새로고침 실행)');
        triggerAutoReloadIfEnabled();
      } else {
        setSaveStatus('저장 및 적용 완료 ✓ (HTTP 헤더 변경은 ↻ 새로고침 시 반영)');
      }
    });
  };

  if (saveTimer) clearTimeout(saveTimer);
  if (immediate) {
    commit();
  } else {
    setSaveStatus('저장 중...');
    saveTimer = setTimeout(commit, 150);
  }
}

function updateStatusPills() {
  const gpsOn = Boolean(config.gps.enabled);
  const devOn = Boolean(config.device.enabled);
  const netOn = Boolean(config.network.enabled);
  const proxyOn = Boolean(config.proxy.enabled && config.proxy.host.trim());

  const setPill = (id, label, on) => {
    const el = $(id);
    el.textContent = `${label} ${on ? 'ON' : 'OFF'}`;
    el.classList.toggle('on', on);
  };

  setPill('pill-gps', 'GPS', gpsOn);
  setPill('pill-device', '기기', devOn);
  setPill('pill-network', '네트워크', netOn);
  setPill('pill-proxy', '프록시', proxyOn);
  updateCurrentSiteBar();
}

function matchesDomainList(host, list) {
  if (!host || !Array.isArray(list)) return false;
  const h = host.toLowerCase();
  return list.some((d) => {
    const dom = String(d).trim().toLowerCase();
    return dom && (h === dom || h.endsWith('.' + dom));
  });
}

function updateCurrentSiteBar() {
  const hostEl = $('current-site-host');
  const btnEl = $('btn-toggle-site');
  const dotEl = $('site-dot');
  if (!hostEl || !btnEl || !dotEl) return;

  const isWhitelist = config.siteScope?.mode === 'only';

  if (!activeTabHost) {
    hostEl.textContent = isWhitelist ? '화이트리스트 모드 (일반 웹 탭 아님)' : '일반 웹페이지 탭이 아닙니다';
    btnEl.textContent = isWhitelist ? '이 사이트 허용' : '이 사이트 제외';
    btnEl.disabled = true;
    btnEl.classList.remove('excluded');
    dotEl.classList.toggle('excluded', isWhitelist);
    return;
  }

  if (isWhitelist) {
    const included = matchesDomainList(activeTabHost, config.siteScope.includedDomains);
    const count = config.siteScope.includedDomains.length;
    hostEl.textContent = included
      ? `[허용됨] ${activeTabHost} (지정 ${count}곳)`
      : `[미허용] ${activeTabHost} (지정 ${count}곳만 작동)`;
    btnEl.textContent = included ? '허용 해제' : '이 사이트 허용';
    btnEl.disabled = false;
    btnEl.classList.toggle('excluded', !included);
    dotEl.classList.toggle('excluded', !included);
    return;
  }

  const excluded = matchesDomainList(activeTabHost, config.excludedDomains);
  const count = config.excludedDomains.length;
  hostEl.textContent = excluded
    ? `${activeTabHost} (위장 제외됨)`
    : `${activeTabHost}${count > 0 ? ` · 제외 ${count}곳` : ''}`;
  btnEl.textContent = excluded ? '제외 해제' : '이 사이트 제외';
  btnEl.disabled = false;
  btnEl.classList.toggle('excluded', excluded);
  dotEl.classList.toggle('excluded', excluded);
}

function applySavedLocation(loc) {
  config.gps.savedId = loc.id;
  config.gps.lat = loc.lat;
  config.gps.lng = loc.lng;
  config.gps.accuracy = loc.accuracy ?? 12;
  config.gps.altitude = loc.altitude ?? null;
  const fallbackTz = estimateTimezoneFromCoords(loc.lat, loc.lng);
  config.gps.timeZone = loc.timeZone || fallbackTz.timeZone;
  config.gps.locale = loc.locale || fallbackTz.locale;
  config.gps.enabled = true;
  syncUiFromConfig();
  saveConfig(true, true);
  setSaveStatus(`저장 위치 적용: ${loc.name} (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)})`);
}

function renderQuickSavedBar() {
  const bar = $('quick-saved-bar');
  if (!bar) return;
  const list = config.savedLocations || [];
  bar.textContent = '';
  if (list.length === 0) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  for (const loc of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quick-chip';
    btn.textContent = `⭐ ${loc.name}`;
    btn.title = `${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)} (${loc.timeZone || ''})`;
    btn.addEventListener('click', () => applySavedLocation(loc));
    bar.appendChild(btn);
  }
}

function updateMapPin(lat, lng) {
  const clampedLat = Math.max(-90, Math.min(90, Number(lat) || 0));
  const clampedLng = Math.max(-180, Math.min(180, Number(lng) || 0));
  const x = clampedLng + 180;
  const y = 90 - clampedLat;
  const pin = $('map-pin');
  if (pin) {
    pin.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);
  }
  const label = $('map-coords-label');
  if (label) {
    label.textContent = `${clampedLat.toFixed(4)}, ${clampedLng.toFixed(4)}`;
  }
}

function populateTimezones() {
  const select = $('gps-timezone');
  select.textContent = '';
  for (const tz of ENV_SPOOFER_PRESETS.timeZones) {
    const opt = document.createElement('option');
    opt.value = tz.value;
    opt.textContent = tz.label;
    select.appendChild(opt);
  }
}

function renderSavedLocations() {
  const container = $('gps-saved-list');
  container.textContent = '';
  const list = config.savedLocations || [];

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'saved-empty';
    empty.textContent = '저장된 위치가 없습니다. 지도에서 위치를 고르거나 좌표를 입력한 뒤 저장해 보세요.';
    container.appendChild(empty);
    renderQuickSavedBar();
    return;
  }

  for (const loc of list) {
    const chip = document.createElement('div');
    chip.className = 'saved-chip' + (config.gps.savedId === loc.id ? ' selected' : '');

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'saved-chip-apply';
    applyBtn.textContent = loc.name;
    applyBtn.title = `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`;
    applyBtn.addEventListener('click', () => applySavedLocation(loc));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'saved-chip-del';
    delBtn.textContent = '×';
    delBtn.title = '저장 위치 삭제';
    delBtn.addEventListener('click', () => {
      config.savedLocations = config.savedLocations.filter((item) => item.id !== loc.id);
      if (config.gps.savedId === loc.id) config.gps.savedId = '';
      syncUiFromConfig();
      saveConfig(true);
      setSaveStatus(`"${loc.name}" 위치를 삭제했습니다`);
    });

    chip.appendChild(applyBtn);
    chip.appendChild(delBtn);
    container.appendChild(chip);
  }

  renderQuickSavedBar();
}

function renderDevicePresets() {
  const container = $('device-presets');
  container.textContent = '';
  for (const preset of ENV_SPOOFER_PRESETS.devices) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'device-card' + (config.device.presetId === preset.id ? ' selected' : '');

    const icon = preset.category === 'mobile' ? '📱' : preset.category === 'tablet' ? '📲' : '💻';
    const nameEl = document.createElement('div');
    nameEl.className = 'device-card-name';
    nameEl.textContent = `${icon} ${preset.name}`;
    const metaEl = document.createElement('div');
    metaEl.className = 'device-card-meta';
    metaEl.textContent = preset.sublabel || preset.platform;
    btn.appendChild(nameEl);
    btn.appendChild(metaEl);

    btn.addEventListener('click', () => {
      const useFrozen = Boolean(config.device.useSafariFrozenUa && preset.frozenUserAgent);
      config.device = {
        ...config.device,
        enabled: true,
        presetId: preset.id,
        isIOS: Boolean(preset.isIOS),
        supportsBattery: Boolean(preset.supportsBattery),
        userAgent: useFrozen ? preset.frozenUserAgent : preset.userAgent,
        platform: preset.platform,
        vendor: preset.vendor,
        mobile: preset.mobile,
        maxTouchPoints: preset.maxTouchPoints,
        hardwareConcurrency: preset.hardwareConcurrency,
        deviceMemory: preset.deviceMemory,
        screenWidth: preset.screenWidth,
        screenHeight: preset.screenHeight,
        devicePixelRatio: preset.devicePixelRatio,
        webglVendor: preset.webglVendor,
        webglRenderer: preset.webglRenderer,
        chUa: preset.chUa,
        chFullVersionList: preset.chFullVersionList,
        chPlatform: preset.chPlatform,
        chPlatformVersion: preset.chPlatformVersion,
        chModel: preset.chModel,
        chArch: preset.chArch,
        chBitness: preset.chBitness,
        chMobile: preset.chMobile
      };
      syncUiFromConfig();
      saveConfig(true, true);
    });
    container.appendChild(btn);
  }
}

function renderNetworkPresets() {
  const container = $('network-presets');
  container.textContent = '';
  for (const preset of ENV_SPOOFER_PRESETS.networks) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (config.network.presetId === preset.id ? ' selected' : '');
    btn.textContent = preset.name;
    btn.addEventListener('click', () => {
      config.network = {
        ...config.network,
        enabled: true,
        presetId: preset.id,
        type: preset.type,
        effectiveType: preset.effectiveType,
        downlink: preset.downlink,
        rtt: preset.rtt,
        saveData: preset.saveData,
        onLine: preset.onLine
      };
      syncUiFromConfig();
      saveConfig(true, true);
    });
    container.appendChild(btn);
  }
}

function renderProfiles() {
  const container = $('profile-list');
  container.textContent = '';
  const list = config.savedProfiles || [];

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'saved-empty';
    empty.textContent = '저장된 통합 프로필이 없습니다. GPS·기기·네트워크를 맞춘 뒤 세트로 저장해 보세요.';
    container.appendChild(empty);
    return;
  }

  for (const prof of list) {
    const card = document.createElement('div');
    card.className = 'profile-card';

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'profile-card-main';

    const nameEl = document.createElement('div');
    nameEl.className = 'profile-card-name';
    nameEl.textContent = `📦 ${prof.name}`;

    const summaryParts = [];
    if (prof.gps?.enabled) summaryParts.push(`📍 ${Number(prof.gps.lat).toFixed(2)},${Number(prof.gps.lng).toFixed(2)}`);
    if (prof.device?.enabled) {
      const devPreset = ENV_SPOOFER_PRESETS.devices.find((d) => d.id === prof.device.presetId);
      summaryParts.push(`📱 ${devPreset ? devPreset.name.split('(')[0].trim() : prof.device.platform}`);
    }
    if (prof.network?.enabled) summaryParts.push(`🌐 ${prof.network.type}/${prof.network.effectiveType}`);
    if (prof.proxy?.enabled && prof.proxy.host) summaryParts.push(`🔒 ${prof.proxy.scheme.toUpperCase()}`);

    const metaEl = document.createElement('div');
    metaEl.className = 'profile-card-meta';
    metaEl.textContent = summaryParts.length > 0 ? summaryParts.join(' · ') : '모두 OFF 상태';

    mainBtn.appendChild(nameEl);
    mainBtn.appendChild(metaEl);
    mainBtn.addEventListener('click', () => {
      config.gps = { ...DEFAULT_CONFIG.gps, ...(prof.gps || {}) };
      config.device = { ...DEFAULT_CONFIG.device, ...(prof.device || {}) };
      config.network = { ...DEFAULT_CONFIG.network, ...(prof.network || {}) };
      config.proxy = { ...DEFAULT_CONFIG.proxy, ...(prof.proxy || {}) };
      syncUiFromConfig();
      saveConfig(true, true);
      setSaveStatus(`프로필 적용 완료: ${prof.name}`);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'saved-chip-del';
    delBtn.textContent = '×';
    delBtn.title = '프로필 삭제';
    delBtn.addEventListener('click', () => {
      config.savedProfiles = config.savedProfiles.filter((p) => p.id !== prof.id);
      syncUiFromConfig();
      saveConfig(true);
      setSaveStatus(`"${prof.name}" 프로필을 삭제했습니다`);
    });

    card.appendChild(mainBtn);
    card.appendChild(delBtn);
    container.appendChild(card);
  }
}

function renderDomainRuleList() {
  const isWhitelist = config.siteScope?.mode === 'only';
  $('scope-mode-all').classList.toggle('active', !isWhitelist);
  $('scope-mode-only').classList.toggle('active', isWhitelist);

  const container = $('domain-rule-list');
  container.textContent = '';
  const list = isWhitelist ? (config.siteScope.includedDomains || []) : (config.excludedDomains || []);

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'saved-empty';
    empty.textContent = isWhitelist
      ? '허용된 사이트가 없습니다. 위장을 작동시킬 도메인을 추가해 주세요.'
      : '제외된 사이트가 없습니다. (현재 모든 웹페이지에 적용)';
    container.appendChild(empty);
    return;
  }

  for (const dom of list) {
    const chip = document.createElement('div');
    chip.className = 'saved-chip';

    const label = document.createElement('span');
    label.textContent = dom;

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'saved-chip-del';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', () => {
      if (isWhitelist) {
        config.siteScope.includedDomains = config.siteScope.includedDomains.filter((d) => d !== dom);
      } else {
        config.excludedDomains = config.excludedDomains.filter((d) => d !== dom);
      }
      syncUiFromConfig();
      saveConfig(true, true);
    });

    chip.appendChild(label);
    chip.appendChild(delBtn);
    container.appendChild(chip);
  }
}

function updatePhysicalResLabel() {
  const w = Number(config.device.screenWidth) || 402;
  const h = Number(config.device.screenHeight) || 874;
  const dpr = Number(config.device.devicePixelRatio) || 1;
  const pw = Math.round(w * dpr);
  const ph = Math.round(h * dpr);
  const el = $('device-physical-res');
  if (el) {
    el.textContent = `물리 해상도: ${pw} × ${ph} px (CSS 논리 ${w}×${h} @${dpr}x)`;
  }
}

function updateBatteryUi() {
  const supported = config.device.supportsBattery !== false;
  const controls = $('battery-controls');
  const hint = $('battery-support-hint');
  const pct = Number(config.device.batteryLevel) || 78;

  $('battery-level-label').textContent = `${pct}%`;
  controls.classList.toggle('disabled', !supported || !config.device.spoofBattery);
  if (!supported) {
    hint.textContent = '※ Safari / iOS / Firefox는 실제 기기처럼 navigator.getBattery가 undefined로 숨겨집니다.';
  } else {
    hint.textContent = '※ navigator.getBattery() 호출 시 설정한 잔량·충전 상태로 응답합니다.';
  }
}

function syncUiFromConfig() {
  // GPS
  $('gps-enabled').checked = Boolean(config.gps.enabled);
  $('gps-lat').value = config.gps.lat;
  $('gps-lng').value = config.gps.lng;
  $('gps-accuracy').value = config.gps.accuracy;
  $('gps-altitude').value = config.gps.altitude ?? '';
  $('gps-speed').value = config.gps.speed ?? 0;
  $('gps-heading').value = config.gps.heading ?? 0;
  $('gps-jitter').checked = Boolean(config.gps.jitter);
  $('gps-spoof-tz').checked = Boolean(config.gps.spoofTimezone);
  $('gps-timezone').value = config.gps.timeZone || 'Asia/Seoul';
  $('gps-spoof-locale').checked = Boolean(config.gps.spoofLocale);
  updateMapPin(config.gps.lat, config.gps.lng);
  renderSavedLocations();

  // Device
  $('device-enabled').checked = Boolean(config.device.enabled);
  $('device-spoof-screen').checked = Boolean(config.device.spoofScreen);
  $('device-spoof-webgl').checked = Boolean(config.device.spoofWebgl);
  $('device-safari-frozen').checked = Boolean(config.device.useSafariFrozenUa);
  $('device-spoof-battery').checked = Boolean(config.device.spoofBattery);
  $('device-battery-level').value = config.device.batteryLevel ?? 78;
  $('device-battery-charging').checked = Boolean(config.device.batteryCharging);
  $('device-color-scheme').value = config.device.colorScheme || 'auto';
  $('device-ua').value = config.device.userAgent || '';
  $('device-ch-model').value = config.device.chModel || '';
  $('device-platform').value = config.device.platform || '';
  $('device-ch-platform').value = config.device.chPlatform || '';
  $('device-webgl-renderer').value = config.device.webglRenderer || '';
  $('device-touch').value = config.device.maxTouchPoints ?? 0;
  $('device-width').value = config.device.screenWidth ?? 1920;
  $('device-height').value = config.device.screenHeight ?? 1080;
  $('device-dpr').value = config.device.devicePixelRatio ?? 1;
  $('device-mobile').checked = Boolean(config.device.mobile);
  updatePhysicalResLabel();
  updateBatteryUi();
  renderDevicePresets();

  // Network
  $('network-enabled').checked = Boolean(config.network.enabled);
  $('net-type').value = config.network.type || 'wifi';
  $('net-effective').value = config.network.effectiveType || '4g';
  $('net-downlink').value = config.network.downlink ?? 100;
  $('net-rtt').value = config.network.rtt ?? 20;
  $('net-online').checked = Boolean(config.network.onLine);
  $('net-savedata').checked = Boolean(config.network.saveData);
  $('net-real-throttle').checked = Boolean(config.network.realThrottle);
  $('net-block-offline').checked = Boolean(config.network.blockWhenOffline);
  renderNetworkPresets();

  // Proxy
  $('proxy-enabled').checked = Boolean(config.proxy.enabled);
  $('proxy-scheme').value = config.proxy.scheme || 'http';
  $('proxy-host').value = config.proxy.host || '';
  $('proxy-port').value = config.proxy.port || 8080;
  $('proxy-bypass').value = config.proxy.bypassList || '';
  $('proxy-webrtc').checked = Boolean(config.proxy.protectWebRtc);

  // Profiles & Settings
  $('setting-auto-reload').checked = Boolean(config.settings?.autoReload);
  renderProfiles();
  renderDomainRuleList();

  updateStatusPills();
}

function bindEvents() {
  // Tabs
  document.querySelectorAll('.tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
      tabBtn.classList.add('active');
      $(`panel-${tabBtn.dataset.tab}`).classList.add('active');
    });
  });

  // Header
  $('btn-reload').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'RELOAD_ACTIVE_TAB' });
    setSaveStatus('현재 탭을 새로고침했습니다');
  });

  $('btn-reset-all').addEventListener('click', () => {
    config.gps.enabled = false;
    config.device.enabled = false;
    config.network.enabled = false;
    config.proxy.enabled = false;
    syncUiFromConfig();
    saveConfig(true, true);
    setSaveStatus('모든 위장 설정을 해제했습니다');
  });

  // Current site toggle (respects 'all' blacklist vs 'only' whitelist mode)
  $('btn-toggle-site').addEventListener('click', () => {
    if (!activeTabHost) return;
    const h = activeTabHost.toLowerCase();
    const isWhitelist = config.siteScope?.mode === 'only';

    if (isWhitelist) {
      if (matchesDomainList(h, config.siteScope.includedDomains)) {
        config.siteScope.includedDomains = config.siteScope.includedDomains.filter(
          (d) => String(d).trim().toLowerCase() !== h && !h.endsWith('.' + String(d).trim().toLowerCase())
        );
        setSaveStatus(`${h} 을(를) 허용 목록에서 제거했습니다`);
      } else {
        config.siteScope.includedDomains = [...new Set([...config.siteScope.includedDomains, h])];
        setSaveStatus(`${h} 을(를) 허용 사이트에 추가했습니다`);
      }
    } else {
      if (matchesDomainList(h, config.excludedDomains)) {
        config.excludedDomains = config.excludedDomains.filter(
          (d) => String(d).trim().toLowerCase() !== h && !h.endsWith('.' + String(d).trim().toLowerCase())
        );
        setSaveStatus(`${h} 제외 해제 완료`);
      } else {
        config.excludedDomains = [...new Set([...config.excludedDomains, h])];
        setSaveStatus(`${h} 사이트를 위장 대상에서 제외했습니다`);
      }
    }
    syncUiFromConfig();
    saveConfig(true, true);
  });

  // GPS Map Picker & Google Maps Tab Import
  $('btn-open-map-picker').addEventListener('click', () => {
    chrome.windows.create({
      url: chrome.runtime.getURL('map-picker.html'),
      type: 'popup',
      width: 980,
      height: 680
    });
  });

  $('btn-import-gmaps-tab').addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs[0]?.url || '';
      const parsed = parseCoordsFromTextOrUrl(url);
      if (!parsed) {
        setSaveStatus('현재 탭이 구글 지도가 아니거나 좌표가 없습니다 (먼저 구글 지도에서 장소를 클릭하세요)');
        return;
      }

      const lat = Number(parsed.lat.toFixed(6));
      const lng = Number(parsed.lng.toFixed(6));
      const estimated = estimateTimezoneFromCoords(lat, lng);

      config.gps.lat = lat;
      config.gps.lng = lng;
      config.gps.timeZone = estimated.timeZone;
      config.gps.locale = estimated.locale;
      config.gps.savedId = '';
      config.gps.enabled = true;
      syncUiFromConfig();
      saveConfig(true, true);
      setSaveStatus(`구글 지도 좌표 적용 완료: ${lat}, ${lng}`);
    });
  });

  // Save current GPS location
  function saveCurrentLocation() {
    const nameInput = $('gps-save-name');
    const rawName = (nameInput.value || '').trim();
    const lat = Number(config.gps.lat);
    const lng = Number(config.gps.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setSaveStatus('올바른 위도/경도를 먼저 입력해 주세요');
      return;
    }
    const name = rawName || `위치 (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
    const fallbackTz = estimateTimezoneFromCoords(lat, lng);
    const newLoc = {
      id: `loc_${Date.now()}`,
      name,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      accuracy: Number(config.gps.accuracy) || 12,
      altitude: config.gps.altitude ?? null,
      timeZone: config.gps.timeZone || fallbackTz.timeZone,
      locale: config.gps.locale || fallbackTz.locale
    };
    config.savedLocations = [newLoc, ...(config.savedLocations || [])];
    config.gps.savedId = newLoc.id;
    nameInput.value = '';
    syncUiFromConfig();
    saveConfig(true);
    setSaveStatus(`"${name}" 위치가 저장되었습니다 ⭐`);
  }

  $('btn-save-location').addEventListener('click', saveCurrentLocation);
  $('gps-save-name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveCurrentLocation();
  });

  // GPS fields
  $('gps-enabled').addEventListener('change', (e) => {
    config.gps.enabled = e.target.checked;
    saveConfig(true, true);
  });

  $('gps-lat').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    if (!Number.isFinite(val)) return;
    config.gps.lat = Math.max(-90, Math.min(90, val));
    config.gps.savedId = '';
    updateMapPin(config.gps.lat, config.gps.lng);
    renderSavedLocations();
    saveConfig();
  });

  $('gps-lng').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    if (!Number.isFinite(val)) return;
    config.gps.lng = Math.max(-180, Math.min(180, val));
    config.gps.savedId = '';
    updateMapPin(config.gps.lat, config.gps.lng);
    renderSavedLocations();
    saveConfig();
  });

  $('gps-accuracy').addEventListener('input', (e) => {
    config.gps.accuracy = Math.max(1, parseInt(e.target.value, 10) || 12);
    saveConfig();
  });

  $('gps-altitude').addEventListener('input', (e) => {
    config.gps.altitude = e.target.value === '' ? null : parseFloat(e.target.value);
    saveConfig();
  });

  $('gps-speed').addEventListener('input', (e) => {
    config.gps.speed = Math.max(0, parseFloat(e.target.value) || 0);
    saveConfig();
  });

  $('gps-heading').addEventListener('input', (e) => {
    config.gps.heading = Math.max(0, Math.min(360, parseFloat(e.target.value) || 0));
    saveConfig();
  });

  $('gps-jitter').addEventListener('change', (e) => {
    config.gps.jitter = e.target.checked;
    saveConfig(true);
  });

  $('gps-spoof-tz').addEventListener('change', (e) => {
    config.gps.spoofTimezone = e.target.checked;
    saveConfig(true, true);
  });

  $('gps-timezone').addEventListener('change', (e) => {
    config.gps.timeZone = e.target.value;
    const match = ENV_SPOOFER_PRESETS.timeZones.find((t) => t.value === e.target.value);
    if (match) config.gps.locale = match.locale;
    saveConfig(true, true);
  });

  $('gps-spoof-locale').addEventListener('change', (e) => {
    config.gps.spoofLocale = e.target.checked;
    saveConfig(true, true);
  });

  $('gps-map').addEventListener('click', (e) => {
    const svg = $('world-svg');
    const rect = svg.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const lng = Number((relX * 360 - 180).toFixed(4));
    const lat = Number((90 - relY * 180).toFixed(4));

    config.gps.lat = Math.max(-90, Math.min(90, lat));
    config.gps.lng = Math.max(-180, Math.min(180, lng));
    const estimated = estimateTimezoneFromCoords(config.gps.lat, config.gps.lng);
    config.gps.timeZone = estimated.timeZone;
    config.gps.locale = estimated.locale;
    config.gps.savedId = '';
    config.gps.enabled = true;
    syncUiFromConfig();
    saveConfig(true, true);
  });

  // Device
  $('device-enabled').addEventListener('change', (e) => {
    config.device.enabled = e.target.checked;
    saveConfig(true, true);
  });

  $('device-spoof-screen').addEventListener('change', (e) => {
    config.device.spoofScreen = e.target.checked;
    saveConfig(true, true);
  });

  $('device-spoof-webgl').addEventListener('change', (e) => {
    config.device.spoofWebgl = e.target.checked;
    saveConfig(true, true);
  });

  $('device-safari-frozen').addEventListener('change', (e) => {
    config.device.useSafariFrozenUa = e.target.checked;
    const preset = ENV_SPOOFER_PRESETS.devices.find((d) => d.id === config.device.presetId);
    if (preset && preset.frozenUserAgent) {
      config.device.userAgent = e.target.checked ? preset.frozenUserAgent : preset.userAgent;
      $('device-ua').value = config.device.userAgent;
    }
    saveConfig(true, true);
  });

  $('device-spoof-battery').addEventListener('change', (e) => {
    config.device.spoofBattery = e.target.checked;
    updateBatteryUi();
    saveConfig(true);
  });

  $('device-battery-level').addEventListener('input', (e) => {
    config.device.batteryLevel = Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 78));
    updateBatteryUi();
    saveConfig();
  });

  $('device-battery-charging').addEventListener('change', (e) => {
    config.device.batteryCharging = e.target.checked;
    saveConfig(true);
  });

  $('device-color-scheme').addEventListener('change', (e) => {
    config.device.colorScheme = e.target.value;
    saveConfig(true, true);
  });

  $('btn-open-device-viewport').addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs[0]?.url;
      if (!url || url.startsWith('chrome://') || url.startsWith('edge://')) {
        setSaveStatus('일반 웹사이트 탭에서 실행해 주세요');
        return;
      }
      config.device.enabled = true;
      saveConfig(true);

      const targetW = Math.max(320, Math.min(1600, (Number(config.device.screenWidth) || 402) + 16));
      const targetH = Math.max(480, Math.min(window.screen.availHeight - 40, (Number(config.device.screenHeight) || 874) + 74));
      chrome.windows.create({ url, type: 'popup', width: targetW, height: targetH });
    });
  });

  $('device-ua').addEventListener('input', (e) => {
    config.device.userAgent = e.target.value;
    config.device.presetId = 'custom';
    renderDevicePresets();
    saveConfig();
  });

  $('device-ch-model').addEventListener('input', (e) => {
    config.device.chModel = e.target.value;
    config.device.presetId = 'custom';
    renderDevicePresets();
    saveConfig();
  });

  $('device-platform').addEventListener('input', (e) => {
    config.device.platform = e.target.value;
    config.device.presetId = 'custom';
    saveConfig();
  });

  $('device-ch-platform').addEventListener('input', (e) => {
    config.device.chPlatform = e.target.value;
    config.device.presetId = 'custom';
    saveConfig();
  });

  $('device-webgl-renderer').addEventListener('input', (e) => {
    config.device.webglRenderer = e.target.value;
    config.device.presetId = 'custom';
    saveConfig();
  });

  $('device-touch').addEventListener('input', (e) => {
    config.device.maxTouchPoints = Math.max(0, parseInt(e.target.value, 10) || 0);
    saveConfig();
  });

  $('device-width').addEventListener('input', (e) => {
    config.device.screenWidth = Math.max(200, parseInt(e.target.value, 10) || 1920);
    updatePhysicalResLabel();
    saveConfig();
  });

  $('device-height').addEventListener('input', (e) => {
    config.device.screenHeight = Math.max(200, parseInt(e.target.value, 10) || 1080);
    updatePhysicalResLabel();
    saveConfig();
  });

  $('device-dpr').addEventListener('input', (e) => {
    config.device.devicePixelRatio = Math.max(1, Math.min(5, parseFloat(e.target.value) || 1));
    updatePhysicalResLabel();
    saveConfig();
  });

  $('device-mobile').addEventListener('change', (e) => {
    config.device.mobile = e.target.checked;
    config.device.chMobile = e.target.checked ? '?1' : '?0';
    saveConfig(true);
  });

  // Network
  $('network-enabled').addEventListener('change', (e) => {
    config.network.enabled = e.target.checked;
    saveConfig(true, true);
  });

  $('net-type').addEventListener('change', (e) => {
    config.network.type = e.target.value;
    config.network.presetId = 'custom';
    if (e.target.value === 'none') {
      config.network.onLine = false;
      $('net-online').checked = false;
    }
    renderNetworkPresets();
    saveConfig(true);
  });

  $('net-effective').addEventListener('change', (e) => {
    config.network.effectiveType = e.target.value;
    config.network.presetId = 'custom';
    renderNetworkPresets();
    saveConfig(true);
  });

  $('net-downlink').addEventListener('input', (e) => {
    config.network.downlink = Math.max(0, parseFloat(e.target.value) || 0);
    config.network.presetId = 'custom';
    renderNetworkPresets();
    saveConfig();
  });

  $('net-rtt').addEventListener('input', (e) => {
    config.network.rtt = Math.max(0, parseInt(e.target.value, 10) || 0);
    config.network.presetId = 'custom';
    renderNetworkPresets();
    saveConfig();
  });

  $('net-online').addEventListener('change', (e) => {
    config.network.onLine = e.target.checked;
    config.network.presetId = 'custom';
    renderNetworkPresets();
    saveConfig(true);
  });

  $('net-savedata').addEventListener('change', (e) => {
    config.network.saveData = e.target.checked;
    config.network.presetId = 'custom';
    renderNetworkPresets();
    saveConfig(true);
  });

  $('net-real-throttle').addEventListener('change', (e) => {
    config.network.realThrottle = e.target.checked;
    saveConfig(true);
  });

  $('net-block-offline').addEventListener('change', (e) => {
    config.network.blockWhenOffline = e.target.checked;
    saveConfig(true);
  });

  // Proxy
  $('proxy-enabled').addEventListener('change', (e) => {
    config.proxy.enabled = e.target.checked;
    saveConfig(true, true);
  });

  $('proxy-scheme').addEventListener('change', (e) => {
    config.proxy.scheme = e.target.value;
    saveConfig(true);
  });

  $('proxy-host').addEventListener('input', (e) => {
    config.proxy.host = e.target.value;
    saveConfig();
  });

  $('proxy-port').addEventListener('input', (e) => {
    config.proxy.port = parseInt(e.target.value, 10) || 8080;
    saveConfig();
  });

  $('proxy-bypass').addEventListener('input', (e) => {
    config.proxy.bypassList = e.target.value;
    saveConfig();
  });

  $('proxy-webrtc').addEventListener('change', (e) => {
    config.proxy.protectWebRtc = e.target.checked;
    saveConfig(true);
  });

  $('btn-check-ip').addEventListener('click', async () => {
    const out = $('ip-check-result');
    out.textContent = '현재 공인 IP 조회 중...';
    try {
      const res = await fetch('https://ipwho.is/', { cache: 'no-store' });
      const data = await res.json();
      if (data && data.ip) {
        const loc = [data.country, data.city].filter(Boolean).join(' / ');
        const isp = data.connection?.isp || data.connection?.org || '';
        out.textContent = `IP: ${data.ip}${loc ? ` (${loc})` : ''}${isp ? ` · ${isp}` : ''}`;
      } else {
        throw new Error('empty response');
      }
    } catch (_err) {
      try {
        const res2 = await fetch('https://api.ipify.org?format=json', { cache: 'no-store' });
        const data2 = await res2.json();
        out.textContent = `IP: ${data2.ip}`;
      } catch (err2) {
        out.textContent = `연결 실패 — 프록시 주소/포트가 올바른지 확인하세요 (${err2.message})`;
      }
    }
  });

  // Profiles & Settings tab
  function saveCurrentProfile() {
    const input = $('profile-save-name');
    const name = (input.value || '').trim() || `프로필 ${(config.savedProfiles?.length || 0) + 1}`;
    const newProfile = {
      id: `prof_${Date.now()}`,
      name,
      gps: structuredClone(config.gps),
      device: structuredClone(config.device),
      network: structuredClone(config.network),
      proxy: structuredClone(config.proxy)
    };
    config.savedProfiles = [newProfile, ...(config.savedProfiles || [])];
    input.value = '';
    syncUiFromConfig();
    saveConfig(true);
    setSaveStatus(`"${name}" 통합 프로필이 저장되었습니다 📦`);
  }

  $('btn-save-profile').addEventListener('click', saveCurrentProfile);
  $('profile-save-name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveCurrentProfile();
  });

  $('scope-mode-all').addEventListener('click', () => {
    config.siteScope.mode = 'all';
    syncUiFromConfig();
    saveConfig(true, true);
    setSaveStatus('전체 적용 모드로 전환했습니다');
  });

  $('scope-mode-only').addEventListener('click', () => {
    config.siteScope.mode = 'only';
    syncUiFromConfig();
    saveConfig(true, true);
    setSaveStatus('화이트리스트 모드(지정 사이트만 작동)로 전환했습니다');
  });

  function addManualDomain() {
    const input = $('domain-add-input');
    const dom = normalizeDomain(input.value);
    if (!dom) {
      setSaveStatus('올바른 도메인을 입력해 주세요 (예: example.com)');
      return;
    }
    const isWhitelist = config.siteScope?.mode === 'only';
    if (isWhitelist) {
      config.siteScope.includedDomains = [...new Set([...config.siteScope.includedDomains, dom])];
    } else {
      config.excludedDomains = [...new Set([...config.excludedDomains, dom])];
    }
    input.value = '';
    syncUiFromConfig();
    saveConfig(true, true);
    setSaveStatus(`${dom} 도메인을 추가했습니다`);
  }

  $('btn-add-domain').addEventListener('click', addManualDomain);
  $('domain-add-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addManualDomain();
  });

  $('setting-auto-reload').addEventListener('change', (e) => {
    config.settings.autoReload = e.target.checked;
    saveConfig(true);
  });

  // Export & Import JSON backup
  $('btn-export-json').addEventListener('click', () => {
    const payload = JSON.stringify(config, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `envspoofer-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSaveStatus('설정을 JSON 파일로 내보냈습니다 📤');
  });

  $('btn-import-json').addEventListener('click', () => {
    $('import-json-file').click();
  });

  $('import-json-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
        config = mergeWithDefaults(parsed);
        syncUiFromConfig();
        saveConfig(true, true);
        setSaveStatus('JSON 설정을 성공적으로 불러왔습니다 📥');
      } catch (err) {
        setSaveStatus(`JSON 불러오기 실패: ${err.message}`);
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  });
}

// Keep popup live-synced when map-picker window or keyboard shortcut updates storage
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[STORAGE_KEY]) {
    config = mergeWithDefaults(changes[STORAGE_KEY].newValue);
    syncUiFromConfig();
  }
});

document.addEventListener('DOMContentLoaded', () => {
  populateTimezones();
  bindEvents();

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    try {
      const u = new URL(tabs[0]?.url || '');
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        activeTabHost = u.hostname;
      }
    } catch (_e) {}
    updateCurrentSiteBar();
  });

  chrome.storage.local.get(STORAGE_KEY, (result) => {
    config = mergeWithDefaults(result[STORAGE_KEY]);
    syncUiFromConfig();
  });
});
