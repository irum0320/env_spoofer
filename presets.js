// Shared realistic presets and default configuration for EnvSpoofer v2.2 (2026 devices)

const ENV_SPOOFER_PRESETS = {
  gps: [
    { id: 'seoul', name: '서울 (강남)', lat: 37.4979, lng: 127.0276, accuracy: 12, altitude: 38, timeZone: 'Asia/Seoul', locale: 'ko-KR' },
    { id: 'busan', name: '부산 (해운대)', lat: 35.1587, lng: 129.1604, accuracy: 15, altitude: 12, timeZone: 'Asia/Seoul', locale: 'ko-KR' },
    { id: 'jeju', name: '제주 (제주시)', lat: 33.4996, lng: 126.5312, accuracy: 18, altitude: 25, timeZone: 'Asia/Seoul', locale: 'ko-KR' },
    { id: 'tokyo', name: '도쿄 (시부야)', lat: 35.6595, lng: 139.7004, accuracy: 12, altitude: 35, timeZone: 'Asia/Tokyo', locale: 'ja-JP' },
    { id: 'newyork', name: '뉴욕 (맨해튼)', lat: 40.7580, lng: -73.9855, accuracy: 12, altitude: 18, timeZone: 'America/New_York', locale: 'en-US' },
    { id: 'sanfrancisco', name: '샌프란시스코', lat: 37.7749, lng: -122.4194, accuracy: 12, altitude: 20, timeZone: 'America/Los_Angeles', locale: 'en-US' },
    { id: 'london', name: '런던 (웨스트민스터)', lat: 51.5007, lng: -0.1246, accuracy: 14, altitude: 11, timeZone: 'Europe/London', locale: 'en-GB' },
    { id: 'paris', name: '파리 (에펠탑)', lat: 48.8584, lng: 2.2945, accuracy: 14, altitude: 33, timeZone: 'Europe/Paris', locale: 'fr-FR' },
    { id: 'sydney', name: '시드니 (오페라하우스)', lat: -33.8568, lng: 151.2153, accuracy: 16, altitude: 15, timeZone: 'Australia/Sydney', locale: 'en-AU' }
  ],

  timeZones: [
    { value: 'Asia/Seoul', label: 'Asia/Seoul (한국 UTC+9)', locale: 'ko-KR' },
    { value: 'Asia/Tokyo', label: 'Asia/Tokyo (일본 UTC+9)', locale: 'ja-JP' },
    { value: 'America/New_York', label: 'America/New_York (미국 동부)', locale: 'en-US' },
    { value: 'America/Los_Angeles', label: 'America/Los_Angeles (미국 서부)', locale: 'en-US' },
    { value: 'Europe/London', label: 'Europe/London (영국)', locale: 'en-GB' },
    { value: 'Europe/Paris', label: 'Europe/Paris (프랑스/중부유럽)', locale: 'fr-FR' },
    { value: 'Europe/Berlin', label: 'Europe/Berlin (독일)', locale: 'de-DE' },
    { value: 'Australia/Sydney', label: 'Australia/Sydney (호주 시드니)', locale: 'en-AU' },
    { value: 'Asia/Singapore', label: 'Asia/Singapore (싱가포르 UTC+8)', locale: 'en-SG' },
    { value: 'UTC', label: 'UTC (협정 세계시)', locale: 'en-US' }
  ],

  devices: [
    {
      id: 'iphone18pro_ios27',
      name: 'iPhone 18 Pro (iOS 27.3)',
      sublabel: 'Safari 27.3 · 1206×2622 (CSS 402×874 @3x)',
      category: 'mobile',
      isIOS: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1',
      frozenUserAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      vendor: 'Apple Computer, Inc.',
      mobile: true,
      maxTouchPoints: 5,
      hardwareConcurrency: 6,
      deviceMemory: null,
      screenWidth: 402,
      screenHeight: 874,
      devicePixelRatio: 3,
      chUa: '',
      chFullVersionList: '',
      chPlatform: 'iOS',
      chPlatformVersion: '27.3.0',
      chModel: 'iPhone',
      chArch: '',
      chBitness: '',
      chMobile: '?1',
      webglVendor: 'Apple Inc.',
      webglRenderer: 'Apple GPU'
    },
    {
      id: 'iphone18promax_ios27',
      name: 'iPhone 18 Pro Max (iOS 27.3)',
      sublabel: 'Safari 27.3 · 1320×2868 (CSS 440×956 @3x)',
      category: 'mobile',
      isIOS: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1',
      frozenUserAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      vendor: 'Apple Computer, Inc.',
      mobile: true,
      maxTouchPoints: 5,
      hardwareConcurrency: 6,
      deviceMemory: null,
      screenWidth: 440,
      screenHeight: 956,
      devicePixelRatio: 3,
      chUa: '',
      chFullVersionList: '',
      chPlatform: 'iOS',
      chPlatformVersion: '27.3.0',
      chModel: 'iPhone',
      chArch: '',
      chBitness: '',
      chMobile: '?1',
      webglVendor: 'Apple Inc.',
      webglRenderer: 'Apple GPU'
    },
    {
      id: 'iphone17pro_ios27',
      name: 'iPhone 17 Pro (iOS 27.3)',
      sublabel: 'Safari 27.3 · 1206×2622 (CSS 402×874 @3x)',
      category: 'mobile',
      isIOS: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1',
      frozenUserAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      vendor: 'Apple Computer, Inc.',
      mobile: true,
      maxTouchPoints: 5,
      hardwareConcurrency: 6,
      deviceMemory: null,
      screenWidth: 402,
      screenHeight: 874,
      devicePixelRatio: 3,
      chUa: '',
      chFullVersionList: '',
      chPlatform: 'iOS',
      chPlatformVersion: '27.3.0',
      chModel: 'iPhone',
      chArch: '',
      chBitness: '',
      chMobile: '?1',
      webglVendor: 'Apple Inc.',
      webglRenderer: 'Apple GPU'
    },
    {
      id: 'iphone17pro_chrome_ios27',
      name: 'iPhone 17 Pro (Chrome iOS 27.3)',
      sublabel: 'CriOS · 1206×2622 (CSS 402×874 @3x)',
      category: 'mobile',
      isIOS: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/142.0.7444.82 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      vendor: 'Apple Computer, Inc.',
      mobile: true,
      maxTouchPoints: 5,
      hardwareConcurrency: 6,
      deviceMemory: null,
      screenWidth: 402,
      screenHeight: 874,
      devicePixelRatio: 3,
      chUa: '',
      chFullVersionList: '',
      chPlatform: 'iOS',
      chPlatformVersion: '27.3.0',
      chModel: 'iPhone',
      chArch: '',
      chBitness: '',
      chMobile: '?1',
      webglVendor: 'Apple Inc.',
      webglRenderer: 'Apple GPU'
    },
    {
      id: 'galaxys26_kr_chrome',
      name: 'Galaxy S26 Ultra (SM-S948N)',
      sublabel: 'Android 16 Chrome · 1440×3120 (CSS 412×891 @3.5x)',
      category: 'mobile',
      isIOS: false,
      userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.7444.82 Mobile Safari/537.36',
      platform: 'Linux armv8l',
      vendor: 'Google Inc.',
      mobile: true,
      maxTouchPoints: 5,
      hardwareConcurrency: 8,
      deviceMemory: 8,
      screenWidth: 412,
      screenHeight: 891,
      devicePixelRatio: 3.5,
      chUa: '"Not(A:Brand";v="99", "Google Chrome";v="142", "Chromium";v="142"',
      chFullVersionList: '"Not(A:Brand";v="99.0.0.0", "Google Chrome";v="142.0.7444.82", "Chromium";v="142.0.7444.82"',
      chPlatform: 'Android',
      chPlatformVersion: '16.0.0',
      chModel: 'SM-S948N',
      chArch: '',
      chBitness: '',
      chMobile: '?1',
      webglVendor: 'Qualcomm',
      webglRenderer: 'Adreno (TM) 840'
    },
    {
      id: 'galaxys25_kr_samsung',
      name: 'Galaxy S25 Ultra (SM-S938N)',
      sublabel: '삼성 인터넷 · 1440×3120 (CSS 412×891 @3.5x)',
      category: 'mobile',
      isIOS: false,
      userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S938N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/136.0.0.0 Mobile Safari/537.36',
      platform: 'Linux armv8l',
      vendor: 'Google Inc.',
      mobile: true,
      maxTouchPoints: 5,
      hardwareConcurrency: 8,
      deviceMemory: 8,
      screenWidth: 412,
      screenHeight: 891,
      devicePixelRatio: 3.5,
      chUa: '"Chromium";v="136", "Samsung Internet";v="28", "Not.A/Brand";v="24"',
      chFullVersionList: '"Chromium";v="136.0.7103.92", "Samsung Internet";v="28.0.0.51", "Not.A/Brand";v="24.0.0.0"',
      chPlatform: 'Android',
      chPlatformVersion: '15.0.0',
      chModel: 'SM-S938N',
      chArch: '',
      chBitness: '',
      chMobile: '?1',
      webglVendor: 'Qualcomm',
      webglRenderer: 'Adreno (TM) 830'
    },
    {
      id: 'ipadpro_ipados27',
      name: 'iPad Pro M4 (iPadOS 27.3)',
      sublabel: 'Safari 27.3 · 2064×2752 (CSS 1032×1376 @2x)',
      category: 'tablet',
      isIOS: true,
      userAgent: 'Mozilla/5.0 (iPad; CPU OS 27_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1',
      frozenUserAgent: 'Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1',
      platform: 'iPad',
      vendor: 'Apple Computer, Inc.',
      mobile: true,
      maxTouchPoints: 5,
      hardwareConcurrency: 10,
      deviceMemory: null,
      screenWidth: 1032,
      screenHeight: 1376,
      devicePixelRatio: 2,
      chUa: '',
      chFullVersionList: '',
      chPlatform: 'iOS',
      chPlatformVersion: '27.3.0',
      chModel: 'iPad',
      chArch: '',
      chBitness: '',
      chMobile: '?1',
      webglVendor: 'Apple Inc.',
      webglRenderer: 'Apple GPU'
    },
    {
      id: 'windows11',
      name: 'Windows 11 (Chrome)',
      sublabel: 'x86_64 · 1920×1080 @1x · RTX 4070',
      category: 'desktop',
      isIOS: false,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
      platform: 'Win32',
      vendor: 'Google Inc.',
      mobile: false,
      maxTouchPoints: 0,
      hardwareConcurrency: 16,
      deviceMemory: 8,
      screenWidth: 1920,
      screenHeight: 1080,
      devicePixelRatio: 1,
      chUa: '"Not(A:Brand";v="99", "Google Chrome";v="142", "Chromium";v="142"',
      chFullVersionList: '"Not(A:Brand";v="99.0.0.0", "Google Chrome";v="142.0.7444.82", "Chromium";v="142.0.7444.82"',
      chPlatform: 'Windows',
      chPlatformVersion: '15.0.0',
      chModel: '',
      chArch: 'x86',
      chBitness: '64',
      chMobile: '?0',
      webglVendor: 'Google Inc. (NVIDIA)',
      webglRenderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 (0x00002786) Direct3D11 vs_5_0 ps_5_0, D3D11)'
    },
    {
      id: 'macos_safari',
      name: 'macOS Tahoe 26 (Safari)',
      sublabel: 'MacBook Pro · 3024×1964 (1512×982 @2x)',
      category: 'desktop',
      isIOS: false,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.3 Safari/605.1.15',
      platform: 'MacIntel',
      vendor: 'Apple Computer, Inc.',
      mobile: false,
      maxTouchPoints: 0,
      hardwareConcurrency: 12,
      deviceMemory: null,
      screenWidth: 1512,
      screenHeight: 982,
      devicePixelRatio: 2,
      chUa: '',
      chFullVersionList: '',
      chPlatform: 'macOS',
      chPlatformVersion: '26.3.0',
      chModel: '',
      chArch: 'arm',
      chBitness: '64',
      chMobile: '?0',
      webglVendor: 'Apple Inc.',
      webglRenderer: 'Apple GPU'
    },
    {
      id: 'linux_chrome',
      name: 'Linux Ubuntu (Chrome)',
      sublabel: 'x86_64 · 1920×1080 @1x · Mesa GPU',
      category: 'desktop',
      isIOS: false,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
      platform: 'Linux x86_64',
      vendor: 'Google Inc.',
      mobile: false,
      maxTouchPoints: 0,
      hardwareConcurrency: 8,
      deviceMemory: 8,
      screenWidth: 1920,
      screenHeight: 1080,
      devicePixelRatio: 1,
      chUa: '"Not(A:Brand";v="99", "Google Chrome";v="142", "Chromium";v="142"',
      chFullVersionList: '"Not(A:Brand";v="99.0.0.0", "Google Chrome";v="142.0.7444.82", "Chromium";v="142.0.7444.82"',
      chPlatform: 'Linux',
      chPlatformVersion: '6.11.0',
      chModel: '',
      chArch: 'x86',
      chBitness: '64',
      chMobile: '?0',
      webglVendor: 'Google Inc. (Intel)',
      webglRenderer: 'ANGLE (Intel, Mesa Intel(R) UHD Graphics 770 (ADL-S GT1), OpenGL 4.6)'
    }
  ],

  networks: [
    {
      id: 'wifi',
      name: 'Wi-Fi (초고속)',
      type: 'wifi',
      effectiveType: '4g',
      downlink: 100,
      rtt: 20,
      saveData: false,
      onLine: true
    },
    {
      id: 'ethernet',
      name: '유선 랜 (Ethernet)',
      type: 'ethernet',
      effectiveType: '4g',
      downlink: 500,
      rtt: 10,
      saveData: false,
      onLine: true
    },
    {
      id: '5g',
      name: '모바일 5G / LTE',
      type: 'cellular',
      effectiveType: '4g',
      downlink: 40,
      rtt: 45,
      saveData: false,
      onLine: true
    },
    {
      id: '3g',
      name: '모바일 3G (느림)',
      type: 'cellular',
      effectiveType: '3g',
      downlink: 1.5,
      rtt: 300,
      saveData: false,
      onLine: true
    },
    {
      id: '2g',
      name: '모바일 2G (매우 느림)',
      type: 'cellular',
      effectiveType: '2g',
      downlink: 0.25,
      rtt: 1400,
      saveData: true,
      onLine: true
    },
    {
      id: 'offline',
      name: '오프라인 (연결 끊김)',
      type: 'none',
      effectiveType: 'slow-2g',
      downlink: 0,
      rtt: 0,
      saveData: false,
      onLine: false
    }
  ]
};

const DEFAULT_CONFIG = {
  gps: {
    enabled: false,
    presetId: 'seoul',
    lat: 37.4979,
    lng: 127.0276,
    accuracy: 12,
    altitude: 38,
    speed: 0,
    heading: 0,
    jitter: true,
    spoofTimezone: true,
    timeZone: 'Asia/Seoul',
    spoofLocale: false,
    locale: 'ko-KR'
  },
  device: {
    enabled: false,
    presetId: 'iphone18pro_ios27',
    isIOS: true,
    useSafariFrozenUa: false,
    userAgent: ENV_SPOOFER_PRESETS.devices[0].userAgent,
    platform: ENV_SPOOFER_PRESETS.devices[0].platform,
    vendor: ENV_SPOOFER_PRESETS.devices[0].vendor,
    mobile: ENV_SPOOFER_PRESETS.devices[0].mobile,
    maxTouchPoints: ENV_SPOOFER_PRESETS.devices[0].maxTouchPoints,
    hardwareConcurrency: ENV_SPOOFER_PRESETS.devices[0].hardwareConcurrency,
    deviceMemory: ENV_SPOOFER_PRESETS.devices[0].deviceMemory,
    spoofScreen: true,
    screenWidth: ENV_SPOOFER_PRESETS.devices[0].screenWidth,
    screenHeight: ENV_SPOOFER_PRESETS.devices[0].screenHeight,
    devicePixelRatio: ENV_SPOOFER_PRESETS.devices[0].devicePixelRatio,
    spoofWebgl: true,
    webglVendor: ENV_SPOOFER_PRESETS.devices[0].webglVendor,
    webglRenderer: ENV_SPOOFER_PRESETS.devices[0].webglRenderer,
    chUa: ENV_SPOOFER_PRESETS.devices[0].chUa,
    chFullVersionList: ENV_SPOOFER_PRESETS.devices[0].chFullVersionList,
    chPlatform: ENV_SPOOFER_PRESETS.devices[0].chPlatform,
    chPlatformVersion: ENV_SPOOFER_PRESETS.devices[0].chPlatformVersion,
    chModel: ENV_SPOOFER_PRESETS.devices[0].chModel,
    chArch: ENV_SPOOFER_PRESETS.devices[0].chArch,
    chBitness: ENV_SPOOFER_PRESETS.devices[0].chBitness,
    chMobile: ENV_SPOOFER_PRESETS.devices[0].chMobile
  },
  network: {
    enabled: false,
    presetId: 'wifi',
    type: 'wifi',
    effectiveType: '4g',
    downlink: 100,
    rtt: 20,
    saveData: false,
    onLine: true,
    realThrottle: true,
    blockWhenOffline: true
  },
  proxy: {
    enabled: false,
    scheme: 'http',
    host: '',
    port: 8080,
    bypassList: 'localhost,127.0.0.1',
    protectWebRtc: true
  },
  excludedDomains: []
};

const QUICK_SCENARIOS = [
  {
    id: 'kr_iphone18_5g',
    label: '🇰🇷 서울 · iPhone 18 Pro · 5G',
    gpsPresetId: 'seoul',
    devicePresetId: 'iphone18pro_ios27',
    networkPresetId: '5g'
  },
  {
    id: 'kr_galaxy26_5g',
    label: '🇰🇷 서울 · Galaxy S26U · 5G',
    gpsPresetId: 'seoul',
    devicePresetId: 'galaxys26_kr_chrome',
    networkPresetId: '5g'
  },
  {
    id: 'us_iphone17_wifi',
    label: '🇺🇸 뉴욕 · iPhone 17 Pro · Wi-Fi',
    gpsPresetId: 'newyork',
    devicePresetId: 'iphone17pro_ios27',
    networkPresetId: 'wifi'
  },
  {
    id: 'jp_iphone18_5g',
    label: '🇯🇵 도쿄 · iPhone 18 Pro · 5G',
    gpsPresetId: 'tokyo',
    devicePresetId: 'iphone18pro_ios27',
    networkPresetId: '5g'
  }
];

function estimateTimezoneFromCoords(lat, lng) {
  if (lng >= 124 && lng <= 132 && lat >= 33 && lat <= 40) return { timeZone: 'Asia/Seoul', locale: 'ko-KR' };
  if (lng > 132 && lng <= 146 && lat >= 30 && lat <= 46) return { timeZone: 'Asia/Tokyo', locale: 'ja-JP' };
  if (lng >= 98 && lng <= 115 && lat >= -10 && lat <= 20) return { timeZone: 'Asia/Singapore', locale: 'en-SG' };
  if (lng >= 112 && lng <= 155 && lat <= -10) return { timeZone: 'Australia/Sydney', locale: 'en-AU' };
  if (lng >= -10 && lng <= 2 && lat >= 49 && lat <= 60) return { timeZone: 'Europe/London', locale: 'en-GB' };
  if (lng > 2 && lng <= 16 && lat >= 42 && lat <= 55) return { timeZone: 'Europe/Paris', locale: 'fr-FR' };
  if (lng >= -85 && lng <= -65 && lat >= 24 && lat <= 50) return { timeZone: 'America/New_York', locale: 'en-US' };
  if (lng >= -130 && lng <= -105 && lat >= 24 && lat <= 50) return { timeZone: 'America/Los_Angeles', locale: 'en-US' };
  // Longitude-based fallback so clicking anywhere on Earth gets a reasonable timezone
  const offsetHour = Math.round(lng / 15);
  if (offsetHour >= 8 && offsetHour <= 10) return { timeZone: 'Asia/Seoul', locale: 'ko-KR' };
  if (offsetHour >= 1 && offsetHour <= 3) return { timeZone: 'Europe/Paris', locale: 'fr-FR' };
  if (offsetHour <= -4 && offsetHour >= -6) return { timeZone: 'America/New_York', locale: 'en-US' };
  if (offsetHour <= -7 && offsetHour >= -9) return { timeZone: 'America/Los_Angeles', locale: 'en-US' };
  return { timeZone: 'UTC', locale: 'en-US' };
}

function parseCoordsFromTextOrUrl(text) {
  const s = (text || '').trim();
  const pinMatch = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pinMatch) {
    return { lat: parseFloat(pinMatch[1]), lng: parseFloat(pinMatch[2]) };
  }
  const atMatch = s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
  }
  const qMatch = s.match(/[?&](?:q|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (qMatch) {
    return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
  }
  const plainMatch = s.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (plainMatch) {
    const lat = parseFloat(plainMatch[1]);
    const lng = parseFloat(plainMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }
  return null;
}

if (typeof globalThis !== 'undefined') {
  globalThis.ENV_SPOOFER_PRESETS = ENV_SPOOFER_PRESETS;
  globalThis.DEFAULT_CONFIG = DEFAULT_CONFIG;
  globalThis.QUICK_SCENARIOS = QUICK_SCENARIOS;
  globalThis.estimateTimezoneFromCoords = estimateTimezoneFromCoords;
  globalThis.parseCoordsFromTextOrUrl = parseCoordsFromTextOrUrl;
}
