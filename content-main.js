(() => {
  if (window.__ENV_SPOOFER_INSTALLED__) return;
  window.__ENV_SPOOFER_INSTALLED__ = true;

  const EVENT_CONFIG = '__ENV_SPOOFER_CONFIG__';
  const EVENT_REQUEST = '__ENV_SPOOFER_REQUEST__';
  const CACHE_KEY = '__envspoofer_cfg__';

  // Read cached config synchronously at 0ms so inline <head> scripts see spoofed values immediately
  let currentConfig = null;
  try {
    const cached = window.sessionStorage?.getItem(CACHE_KEY);
    if (cached) currentConfig = JSON.parse(cached);
  } catch (_e) {}

  let resolveReady;
  const configReady = new Promise((resolve) => {
    resolveReady = resolve;
    setTimeout(() => resolve(currentConfig), 300);
  });

  const origHadTouchStart = 'ontouchstart' in window;
  const origMatchMedia = window.matchMedia?.bind(window);
  const origStandaloneDesc = Object.getOwnPropertyDescriptor(Navigator.prototype, 'standalone');
  const origGetBatteryDesc = Object.getOwnPropertyDescriptor(Navigator.prototype, 'getBattery');
  const origGetBatteryFn = origGetBatteryDesc?.value || Navigator.prototype.getBattery;
  const origOrientationType = Object.getOwnPropertyDescriptor(ScreenOrientation.prototype, 'type')?.get;
  const origOrientationAngle = Object.getOwnPropertyDescriptor(ScreenOrientation.prototype, 'angle')?.get;

  function matchesDomainList(host, list) {
    if (!host || !Array.isArray(list) || list.length === 0) return false;
    return list.some((d) => {
      const dom = String(d || '').trim().toLowerCase();
      return dom && (host === dom || host.endsWith('.' + dom));
    });
  }

  function isHostExcluded(cfg) {
    if (!cfg) return true;
    const host = (window.location?.hostname || '').toLowerCase();
    const mode = cfg.siteScope?.mode === 'only' ? 'only' : 'all';

    if (mode === 'only') {
      // Whitelist mode: ONLY active when host is in includedDomains
      if (!host) return true;
      return !matchesDomainList(host, cfg.siteScope?.includedDomains);
    }

    // Blacklist mode ('all'): active everywhere except excludedDomains
    return matchesDomainList(host, cfg.excludedDomains);
  }

  function activeCfg() {
    if (!currentConfig || isHostExcluded(currentConfig)) return null;
    return currentConfig;
  }

  function applyTouchAndIosProps(cfg) {
    const eff = cfg && !isHostExcluded(cfg) ? cfg : null;
    const isMobile = Boolean(eff?.device?.enabled && eff.device.mobile);
    try {
      if (isMobile) {
        if (!('ontouchstart' in window)) {
          Object.defineProperty(window, 'ontouchstart', {
            value: null,
            writable: true,
            configurable: true
          });
        }
      } else if (!origHadTouchStart && 'ontouchstart' in window) {
        delete window.ontouchstart;
      }
    } catch (_e) {}
  }

  applyTouchAndIosProps(currentConfig);

  // =========================================================
  // 1. Capture Native APIs Before Overriding
  // =========================================================
  const navProto = Navigator.prototype;
  const screenProto = Screen.prototype;

  const origGetters = {
    userAgent: Object.getOwnPropertyDescriptor(navProto, 'userAgent')?.get,
    appVersion: Object.getOwnPropertyDescriptor(navProto, 'appVersion')?.get,
    platform: Object.getOwnPropertyDescriptor(navProto, 'platform')?.get,
    vendor: Object.getOwnPropertyDescriptor(navProto, 'vendor')?.get,
    maxTouchPoints: Object.getOwnPropertyDescriptor(navProto, 'maxTouchPoints')?.get,
    hardwareConcurrency: Object.getOwnPropertyDescriptor(navProto, 'hardwareConcurrency')?.get,
    deviceMemory: Object.getOwnPropertyDescriptor(navProto, 'deviceMemory')?.get,
    userAgentData: Object.getOwnPropertyDescriptor(navProto, 'userAgentData')?.get,
    language: Object.getOwnPropertyDescriptor(navProto, 'language')?.get,
    languages: Object.getOwnPropertyDescriptor(navProto, 'languages')?.get,
    onLine: Object.getOwnPropertyDescriptor(navProto, 'onLine')?.get,
    connection: Object.getOwnPropertyDescriptor(navProto, 'connection')?.get,
    screenWidth: Object.getOwnPropertyDescriptor(screenProto, 'width')?.get,
    screenHeight: Object.getOwnPropertyDescriptor(screenProto, 'height')?.get,
    availWidth: Object.getOwnPropertyDescriptor(screenProto, 'availWidth')?.get,
    availHeight: Object.getOwnPropertyDescriptor(screenProto, 'availHeight')?.get,
    outerWidth: Object.getOwnPropertyDescriptor(window, 'outerWidth')?.get,
    outerHeight: Object.getOwnPropertyDescriptor(window, 'outerHeight')?.get,
    devicePixelRatio: Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')?.get
  };

  const origDprValue = window.devicePixelRatio;
  const origGeolocation = navigator.geolocation;
  const origGetCurrentPosition = origGeolocation?.getCurrentPosition?.bind(origGeolocation);
  const origWatchPosition = origGeolocation?.watchPosition?.bind(origGeolocation);
  const origClearWatch = origGeolocation?.clearWatch?.bind(origGeolocation);
  const origPermissionsQuery = navigator.permissions?.query?.bind(navigator.permissions);

  const OrigDateTimeFormat = Intl.DateTimeFormat;
  const origDateProto = {
    getTime: Date.prototype.getTime,
    getTimezoneOffset: Date.prototype.getTimezoneOffset,
    getFullYear: Date.prototype.getFullYear,
    getMonth: Date.prototype.getMonth,
    getDate: Date.prototype.getDate,
    getDay: Date.prototype.getDay,
    getHours: Date.prototype.getHours,
    getMinutes: Date.prototype.getMinutes,
    getSeconds: Date.prototype.getSeconds,
    toString: Date.prototype.toString,
    toDateString: Date.prototype.toDateString,
    toTimeString: Date.prototype.toTimeString,
    toLocaleString: Date.prototype.toLocaleString,
    toLocaleDateString: Date.prototype.toLocaleDateString,
    toLocaleTimeString: Date.prototype.toLocaleTimeString
  };

  const origFetch = window.fetch?.bind(window);
  const origXhrOpen = XMLHttpRequest.prototype.open;
  const origXhrSend = XMLHttpRequest.prototype.send;
  const origXhrAbort = XMLHttpRequest.prototype.abort;

  function defineGetter(target, prop, getter) {
    try {
      Object.defineProperty(target, prop, {
        get: getter,
        configurable: true
      });
    } catch (_err) {
      // Ignore locked properties
    }
  }

  // =========================================================
  // 2. Device, Client Hints, Hardware & WebGL Spoofing
  // =========================================================
  function parseBrands(str) {
    if (!str) return [];
    const brands = [];
    const regex = /"([^"]+)"\s*;\s*v="([^"]+)"/g;
    let match;
    while ((match = regex.exec(str)) !== null) {
      brands.push({ brand: match[1], version: match[2] });
    }
    return brands;
  }

  function buildUserAgentData(dev) {
    if (!dev.chUa || !dev.chUa.trim()) {
      return undefined;
    }
    const brands = parseBrands(dev.chUa);
    const fullVersionList = dev.chFullVersionList
      ? parseBrands(dev.chFullVersionList)
      : brands.map((b) => ({ brand: b.brand, version: `${b.version}.0.0.0` }));

    const mobile = Boolean(dev.mobile);
    const platform = dev.chPlatform || 'Windows';
    const platformVersion = dev.chPlatformVersion || '15.0.0';
    const model = dev.chModel || '';
    const architecture = typeof dev.chArch === 'string' ? dev.chArch : (mobile ? '' : 'x86');
    const bitness = typeof dev.chBitness === 'string' ? dev.chBitness : (mobile ? '' : '64');
    const chromeEntry = fullVersionList.find((b) => b.brand.includes('Chrome') || b.brand.includes('Chromium'));
    const uaFullVersion = chromeEntry?.version || '133.0.6943.137';

    return {
      brands,
      mobile,
      platform,
      getHighEntropyValues(hints = []) {
        const result = { brands, mobile, platform };
        const map = {
          architecture,
          bitness,
          formFactors: mobile ? ['Mobile'] : ['Desktop'],
          fullVersionList,
          model,
          platformVersion,
          uaFullVersion,
          wow64: false
        };
        for (const hint of hints) {
          if (hint in map) {
            result[hint] = map[hint];
          }
        }
        return Promise.resolve(result);
      },
      toJSON() {
        return { brands, mobile, platform };
      }
    };
  }

  defineGetter(navProto, 'userAgent', function () {
    const cfg = activeCfg();
    if (cfg?.device?.enabled && cfg.device.userAgent) {
      return cfg.device.userAgent;
    }
    return origGetters.userAgent ? origGetters.userAgent.call(this) : '';
  });

  defineGetter(navProto, 'appVersion', function () {
    const cfg = activeCfg();
    if (cfg?.device?.enabled && cfg.device.userAgent) {
      return cfg.device.userAgent.replace(/^Mozilla\//, '');
    }
    return origGetters.appVersion ? origGetters.appVersion.call(this) : '';
  });

  defineGetter(navProto, 'platform', function () {
    const cfg = activeCfg();
    if (cfg?.device?.enabled && typeof cfg.device.platform === 'string') {
      return cfg.device.platform;
    }
    return origGetters.platform ? origGetters.platform.call(this) : '';
  });

  defineGetter(navProto, 'vendor', function () {
    const cfg = activeCfg();
    if (cfg?.device?.enabled && typeof cfg.device.vendor === 'string') {
      return cfg.device.vendor;
    }
    return origGetters.vendor ? origGetters.vendor.call(this) : '';
  });

  defineGetter(navProto, 'maxTouchPoints', function () {
    const cfg = activeCfg();
    if (cfg?.device?.enabled && typeof cfg.device.maxTouchPoints === 'number') {
      return cfg.device.maxTouchPoints;
    }
    return origGetters.maxTouchPoints ? origGetters.maxTouchPoints.call(this) : 0;
  });

  defineGetter(navProto, 'hardwareConcurrency', function () {
    const cfg = activeCfg();
    if (cfg?.device?.enabled && typeof cfg.device.hardwareConcurrency === 'number') {
      return cfg.device.hardwareConcurrency;
    }
    return origGetters.hardwareConcurrency ? origGetters.hardwareConcurrency.call(this) : 4;
  });

  defineGetter(navProto, 'deviceMemory', function () {
    const cfg = activeCfg();
    if (cfg?.device?.enabled) {
      if (cfg.device.deviceMemory === null || cfg.device.deviceMemory === undefined) {
        return undefined;
      }
      return Number(cfg.device.deviceMemory);
    }
    return origGetters.deviceMemory ? origGetters.deviceMemory.call(this) : undefined;
  });

  defineGetter(navProto, 'userAgentData', function () {
    const cfg = activeCfg();
    if (cfg?.device?.enabled) {
      return buildUserAgentData(cfg.device);
    }
    return origGetters.userAgentData ? origGetters.userAgentData.call(this) : undefined;
  });

  defineGetter(navProto, 'standalone', function () {
    const dev = activeCfg()?.device;
    if (dev?.enabled && (dev.isIOS || /iPhone|iPad/i.test(dev.platform || ''))) {
      return false;
    }
    return origStandaloneDesc?.get ? origStandaloneDesc.get.call(this) : undefined;
  });

  // Battery API spoofing (undefined on Safari/iOS/Firefox; realistic values on Android/Chrome)
  const batteryListeners = new Map();
  const spoofedBatteryManager = {
    get charging() {
      return Boolean(activeCfg()?.device?.batteryCharging);
    },
    get level() {
      const raw = Number(activeCfg()?.device?.batteryLevel);
      const pct = Number.isFinite(raw) ? Math.max(1, Math.min(100, raw)) : 78;
      return Number((pct / 100).toFixed(2));
    },
    get chargingTime() {
      if (!this.charging) return Infinity;
      return this.level >= 1 ? 0 : Math.round((1 - this.level) * 3600);
    },
    get dischargingTime() {
      if (this.charging) return Infinity;
      return Math.max(300, Math.round(this.level * 28800));
    },
    onchargingchange: null,
    onchargingtimechange: null,
    ondischargingtimechange: null,
    onlevelchange: null,
    addEventListener(type, fn) {
      if (typeof fn !== 'function') return;
      if (!batteryListeners.has(type)) batteryListeners.set(type, new Set());
      batteryListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      batteryListeners.get(type)?.delete(fn);
    },
    dispatchEvent(evt) {
      const list = batteryListeners.get(evt?.type);
      if (list) {
        for (const fn of list) {
          try { fn.call(spoofedBatteryManager, evt); } catch (_e) {}
        }
      }
      return true;
    }
  };

  function spoofedGetBattery() {
    return Promise.resolve(spoofedBatteryManager);
  }

  defineGetter(navProto, 'getBattery', function () {
    const dev = activeCfg()?.device;
    if (dev?.enabled) {
      if (dev.supportsBattery === false) {
        return undefined;
      }
      if (dev.spoofBattery) {
        return spoofedGetBattery;
      }
    }
    return origGetBatteryFn;
  });

  // Mobile pointer / hover + prefers-color-scheme media queries consistency
  if (origMatchMedia) {
    window.matchMedia = function (query) {
      const mql = origMatchMedia(query);
      const dev = activeCfg()?.device;
      if (!dev?.enabled || typeof query !== 'string') {
        return mql;
      }
      const q = query.replace(/\s+/g, '').toLowerCase();
      let forced = null;

      if (dev.colorScheme === 'dark') {
        if (q === '(prefers-color-scheme:dark)') forced = true;
        else if (q === '(prefers-color-scheme:light)') forced = false;
      } else if (dev.colorScheme === 'light') {
        if (q === '(prefers-color-scheme:light)') forced = true;
        else if (q === '(prefers-color-scheme:dark)') forced = false;
      }

      if (forced === null && dev.mobile) {
        if (q === '(pointer:coarse)' || q === '(any-pointer:coarse)' || q === '(hover:none)' || q === '(any-hover:none)') {
          forced = true;
        } else if (q === '(pointer:fine)' || q === '(hover:hover)') {
          forced = false;
        }
      }

      if (forced === null) return mql;
      return {
        matches: forced,
        media: mql.media,
        onchange: null,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent() { return false; }
      };
    };
  }

  // Screen orientation consistency for mobile portrait devices
  if (typeof ScreenOrientation !== 'undefined' && ScreenOrientation.prototype) {
    defineGetter(ScreenOrientation.prototype, 'type', function () {
      const dev = activeCfg()?.device;
      if (dev?.enabled && dev.spoofScreen && dev.mobile) {
        return Number(dev.screenHeight) >= Number(dev.screenWidth) ? 'portrait-primary' : 'landscape-primary';
      }
      return origOrientationType ? origOrientationType.call(this) : 'landscape-primary';
    });
    defineGetter(ScreenOrientation.prototype, 'angle', function () {
      const dev = activeCfg()?.device;
      if (dev?.enabled && dev.spoofScreen && dev.mobile) {
        return 0;
      }
      return origOrientationAngle ? origOrientationAngle.call(this) : 0;
    });
  }

  // Screen & DPR
  defineGetter(screenProto, 'width', function () {
    const dev = activeCfg()?.device;
    if (dev?.enabled && dev.spoofScreen && dev.screenWidth) {
      return Number(dev.screenWidth);
    }
    return origGetters.screenWidth ? origGetters.screenWidth.call(this) : 0;
  });

  defineGetter(screenProto, 'height', function () {
    const dev = activeCfg()?.device;
    if (dev?.enabled && dev.spoofScreen && dev.screenHeight) {
      return Number(dev.screenHeight);
    }
    return origGetters.screenHeight ? origGetters.screenHeight.call(this) : 0;
  });

  defineGetter(screenProto, 'availWidth', function () {
    const dev = activeCfg()?.device;
    if (dev?.enabled && dev.spoofScreen && dev.screenWidth) {
      return Number(dev.screenWidth);
    }
    return origGetters.availWidth ? origGetters.availWidth.call(this) : 0;
  });

  defineGetter(screenProto, 'availHeight', function () {
    const dev = activeCfg()?.device;
    if (dev?.enabled && dev.spoofScreen && dev.screenHeight) {
      return Number(dev.screenHeight);
    }
    return origGetters.availHeight ? origGetters.availHeight.call(this) : 0;
  });

  defineGetter(window, 'outerWidth', function () {
    const dev = activeCfg()?.device;
    if (dev?.enabled && dev.spoofScreen && dev.screenWidth) {
      return Number(dev.screenWidth);
    }
    return origGetters.outerWidth ? origGetters.outerWidth.call(window) : window.innerWidth;
  });

  defineGetter(window, 'outerHeight', function () {
    const dev = activeCfg()?.device;
    if (dev?.enabled && dev.spoofScreen && dev.screenHeight) {
      return Number(dev.screenHeight);
    }
    return origGetters.outerHeight ? origGetters.outerHeight.call(window) : window.innerHeight;
  });

  defineGetter(window, 'devicePixelRatio', function () {
    const dev = activeCfg()?.device;
    if (dev?.enabled && dev.spoofScreen && dev.devicePixelRatio) {
      return Number(dev.devicePixelRatio);
    }
    return origGetters.devicePixelRatio ? origGetters.devicePixelRatio.call(window) : origDprValue;
  });

  // WebGL GPU Vendor / Renderer spoofing
  function patchWebGL(Ctor) {
    if (!Ctor || !Ctor.prototype || !Ctor.prototype.getParameter) return;
    const origGetParam = Ctor.prototype.getParameter;
    Ctor.prototype.getParameter = function (param) {
      const dev = activeCfg()?.device;
      if (dev?.enabled && dev.spoofWebgl) {
        if (param === 0x9245 && dev.webglVendor) {
          return dev.webglVendor;
        }
        if (param === 0x9246 && dev.webglRenderer) {
          return dev.webglRenderer;
        }
      }
      return origGetParam.call(this, param);
    };
  }
  patchWebGL(window.WebGLRenderingContext);
  patchWebGL(window.WebGL2RenderingContext);

  // =========================================================
  // 3. GPS Location + Sensor Movement + Timezone + Locale
  // =========================================================
  let syntheticWatchSeq = 900000;
  const syntheticWatches = new Map();

  function buildPosition(gps, elapsedSeconds = 0) {
    let lat = Number(gps.lat) || 0;
    let lng = Number(gps.lng) || 0;
    const accuracy = Math.max(1, Number(gps.accuracy) || 12);
    const speed = Math.max(0, Number(gps.speed) || 0);
    const heading = Number(gps.heading) || 0;
    const hasAltitude = gps.altitude !== '' && gps.altitude !== null && gps.altitude !== undefined && !Number.isNaN(Number(gps.altitude));
    const altitude = hasAltitude ? Number(gps.altitude) : null;

    // Simulate realistic movement along heading if speed > 0
    if (speed > 0 && elapsedSeconds > 0) {
      const distMeters = speed * elapsedSeconds;
      const rad = (heading * Math.PI) / 180;
      const dLat = (distMeters * Math.cos(rad)) / 111320;
      const cosLat = Math.max(0.01, Math.cos((lat * Math.PI) / 180));
      const dLng = (distMeters * Math.sin(rad)) / (111320 * cosLat);
      lat += dLat;
      lng += dLng;
    }

    if (gps.jitter) {
      // Natural GPS drift (~±4 meters)
      lat += (Math.random() - 0.5) * 0.00008;
      lng += (Math.random() - 0.5) * 0.00008;
    }

    const coords = {
      latitude: Number(Math.max(-90, Math.min(90, lat)).toFixed(6)),
      longitude: Number(Math.max(-180, Math.min(180, lng)).toFixed(6)),
      accuracy,
      altitude,
      altitudeAccuracy: hasAltitude ? Math.max(3, Math.round(accuracy * 0.8)) : null,
      heading: speed > 0 ? ((heading % 360) + 360) % 360 : null,
      speed: speed > 0 ? speed : 0,
      toJSON() {
        return {
          latitude: this.latitude,
          longitude: this.longitude,
          accuracy: this.accuracy,
          altitude: this.altitude,
          altitudeAccuracy: this.altitudeAccuracy,
          heading: this.heading,
          speed: this.speed
        };
      }
    };

    return {
      coords,
      timestamp: Date.now(),
      toJSON() {
        return {
          coords: coords.toJSON(),
          timestamp: this.timestamp
        };
      }
    };
  }

  if (origGeolocation) {
    const geoProto = Object.getPrototypeOf(origGeolocation);
    try {
      Object.defineProperty(geoProto, 'getCurrentPosition', {
        value: function (success, error, options) {
          configReady.then(() => {
            const cfg = activeCfg();
            if (cfg?.gps?.enabled) {
              if (typeof success === 'function') {
                setTimeout(() => success(buildPosition(cfg.gps, 0)), 15);
              }
            } else if (origGetCurrentPosition) {
              origGetCurrentPosition(success, error, options);
            }
          });
        },
        configurable: true,
        writable: true
      });

      Object.defineProperty(geoProto, 'watchPosition', {
        value: function (success, error, options) {
          const id = ++syntheticWatchSeq;
          const entry = { success, startedAt: Date.now(), timer: null, nativeId: null, cleared: false };
          syntheticWatches.set(id, entry);

          configReady.then(() => {
            if (entry.cleared || !syntheticWatches.has(id)) return;
            const cfg = activeCfg();
            if (cfg?.gps?.enabled) {
              if (typeof success === 'function') {
                setTimeout(() => {
                  const latest = activeCfg();
                  if (!entry.cleared && syntheticWatches.has(id) && latest?.gps?.enabled) {
                    success(buildPosition(latest.gps, 0));
                  }
                }, 15);

                entry.timer = setInterval(() => {
                  const latest = activeCfg();
                  if (
                    !entry.cleared &&
                    syntheticWatches.has(id) &&
                    latest?.gps?.enabled &&
                    (latest.gps.jitter || Number(latest.gps.speed) > 0)
                  ) {
                    const elapsed = (Date.now() - entry.startedAt) / 1000;
                    success(buildPosition(latest.gps, elapsed));
                  }
                }, 2000);
              }
            } else if (origWatchPosition) {
              entry.nativeId = origWatchPosition(success, error, options);
            }
          });

          return id;
        },
        configurable: true,
        writable: true
      });

      Object.defineProperty(geoProto, 'clearWatch', {
        value: function (id) {
          if (syntheticWatches.has(id)) {
            const entry = syntheticWatches.get(id);
            entry.cleared = true;
            if (entry.timer) clearInterval(entry.timer);
            if (entry.nativeId !== null && origClearWatch) {
              origClearWatch(entry.nativeId);
            }
            syntheticWatches.delete(id);
            return;
          }
          if (origClearWatch) origClearWatch(id);
        },
        configurable: true,
        writable: true
      });
    } catch (_err) {}
  }

  if (origPermissionsQuery && navigator.permissions) {
    try {
      const permProto = Object.getPrototypeOf(navigator.permissions);
      Object.defineProperty(permProto, 'query', {
        value: function (desc) {
          if (desc?.name === 'geolocation' && activeCfg()?.gps?.enabled) {
            return Promise.resolve({
              name: 'geolocation',
              state: 'granted',
              onchange: null,
              addEventListener() {},
              removeEventListener() {},
              dispatchEvent() {
                return true;
              }
            });
          }
          return origPermissionsQuery(desc);
        },
        configurable: true,
        writable: true
      });
    } catch (_err) {}
  }

  // --- Locale Spoofing ---
  defineGetter(navProto, 'language', function () {
    const gps = activeCfg()?.gps;
    if (gps?.enabled && gps.spoofLocale && gps.locale) {
      return gps.locale;
    }
    return origGetters.language ? origGetters.language.call(this) : 'en-US';
  });

  defineGetter(navProto, 'languages', function () {
    const gps = activeCfg()?.gps;
    if (gps?.enabled && gps.spoofLocale && gps.locale) {
      const loc = gps.locale;
      const base = loc.split('-')[0];
      const list = base && base !== loc ? [loc, base] : [loc];
      return Object.freeze(list);
    }
    return origGetters.languages ? origGetters.languages.call(this) : ['en-US', 'en'];
  });

  // --- Timezone Spoofing (DST-accurate via native Intl) ---
  function getActiveTimeZone() {
    const gps = activeCfg()?.gps;
    if (gps?.enabled && gps.spoofTimezone && gps.timeZone) {
      return gps.timeZone;
    }
    return null;
  }

  function getOffsetMinutesForTz(date, timeZone) {
    try {
      const ts = origDateProto.getTime.call(date);
      if (Number.isNaN(ts)) return NaN;
      const fmt = new OrigDateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      });
      const parts = {};
      for (const p of fmt.formatToParts(new Date(ts))) {
        parts[p.type] = p.value;
      }
      const asUtc = Date.UTC(
        Number(parts.year),
        Number(parts.month) - 1,
        Number(parts.day),
        Number(parts.hour) % 24,
        Number(parts.minute),
        Number(parts.second)
      );
      const secTs = Math.floor(ts / 1000) * 1000;
      return Math.round((secTs - asUtc) / 60000);
    } catch (_err) {
      return origDateProto.getTimezoneOffset.call(date);
    }
  }

  function getShiftedUtcDate(date, timeZone) {
    const ts = origDateProto.getTime.call(date);
    if (Number.isNaN(ts)) return null;
    const offsetMin = getOffsetMinutesForTz(date, timeZone);
    return { shifted: new Date(ts - offsetMin * 60000), offsetMin };
  }

  // Patch Intl.DateTimeFormat via Proxy
  try {
    Intl.DateTimeFormat = new Proxy(OrigDateTimeFormat, {
      apply(target, thisArg, args) {
        const tz = getActiveTimeZone();
        if (tz) {
          const [locales, options] = args;
          const nextOpts = options && typeof options === 'object' ? { ...options } : {};
          if (!nextOpts.timeZone) nextOpts.timeZone = tz;
          return Reflect.apply(target, thisArg, [locales, nextOpts]);
        }
        return Reflect.apply(target, thisArg, args);
      },
      construct(target, args, newTarget) {
        const tz = getActiveTimeZone();
        if (tz) {
          const [locales, options] = args;
          const nextOpts = options && typeof options === 'object' ? { ...options } : {};
          if (!nextOpts.timeZone) nextOpts.timeZone = tz;
          return Reflect.construct(target, [locales, nextOpts], newTarget);
        }
        return Reflect.construct(target, args, newTarget);
      }
    });
  } catch (_err) {}

  Date.prototype.getTimezoneOffset = function () {
    const tz = getActiveTimeZone();
    if (tz) return getOffsetMinutesForTz(this, tz);
    return origDateProto.getTimezoneOffset.call(this);
  };

  Date.prototype.getFullYear = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      return s ? s.shifted.getUTCFullYear() : NaN;
    }
    return origDateProto.getFullYear.call(this);
  };

  Date.prototype.getMonth = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      return s ? s.shifted.getUTCMonth() : NaN;
    }
    return origDateProto.getMonth.call(this);
  };

  Date.prototype.getDate = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      return s ? s.shifted.getUTCDate() : NaN;
    }
    return origDateProto.getDate.call(this);
  };

  Date.prototype.getDay = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      return s ? s.shifted.getUTCDay() : NaN;
    }
    return origDateProto.getDay.call(this);
  };

  Date.prototype.getHours = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      return s ? s.shifted.getUTCHours() : NaN;
    }
    return origDateProto.getHours.call(this);
  };

  Date.prototype.getMinutes = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      return s ? s.shifted.getUTCMinutes() : NaN;
    }
    return origDateProto.getMinutes.call(this);
  };

  Date.prototype.getSeconds = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      return s ? s.shifted.getUTCSeconds() : NaN;
    }
    return origDateProto.getSeconds.call(this);
  };

  function formatTzGmtString(date, timeZone, offsetMin) {
    const sign = offsetMin <= 0 ? '+' : '-';
    const abs = Math.abs(offsetMin);
    const hh = String(Math.floor(abs / 60)).padStart(2, '0');
    const mm = String(abs % 60).padStart(2, '0');
    let tzLong = timeZone;
    try {
      const parts = new OrigDateTimeFormat('en-US', {
        timeZone,
        timeZoneName: 'long'
      }).formatToParts(new Date(origDateProto.getTime.call(date)));
      const found = parts.find((p) => p.type === 'timeZoneName');
      if (found) tzLong = found.value;
    } catch (_e) {}
    return `GMT${sign}${hh}${mm} (${tzLong})`;
  }

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  Date.prototype.toDateString = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      if (!s) return 'Invalid Date';
      const d = s.shifted;
      return `${DAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')} ${d.getUTCFullYear()}`;
    }
    return origDateProto.toDateString.call(this);
  };

  Date.prototype.toTimeString = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      if (!s) return 'Invalid Date';
      const d = s.shifted;
      const t = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}:${String(d.getUTCSeconds()).padStart(2, '0')}`;
      return `${t} ${formatTzGmtString(this, tz, s.offsetMin)}`;
    }
    return origDateProto.toTimeString.call(this);
  };

  Date.prototype.toString = function () {
    const tz = getActiveTimeZone();
    if (tz) {
      const s = getShiftedUtcDate(this, tz);
      if (!s) return 'Invalid Date';
      return `${this.toDateString()} ${this.toTimeString()}`;
    }
    return origDateProto.toString.call(this);
  };

  Date.prototype.toLocaleString = function (locales, options) {
    const tz = getActiveTimeZone();
    if (tz) {
      const nextOpts = options && typeof options === 'object' ? { ...options } : {};
      if (!nextOpts.timeZone) nextOpts.timeZone = tz;
      return origDateProto.toLocaleString.call(this, locales, nextOpts);
    }
    return origDateProto.toLocaleString.call(this, locales, options);
  };

  Date.prototype.toLocaleDateString = function (locales, options) {
    const tz = getActiveTimeZone();
    if (tz) {
      const nextOpts = options && typeof options === 'object' ? { ...options } : {};
      if (!nextOpts.timeZone) nextOpts.timeZone = tz;
      return origDateProto.toLocaleDateString.call(this, locales, nextOpts);
    }
    return origDateProto.toLocaleDateString.call(this, locales, options);
  };

  Date.prototype.toLocaleTimeString = function (locales, options) {
    const tz = getActiveTimeZone();
    if (tz) {
      const nextOpts = options && typeof options === 'object' ? { ...options } : {};
      if (!nextOpts.timeZone) nextOpts.timeZone = tz;
      return origDateProto.toLocaleTimeString.call(this, locales, nextOpts);
    }
    return origDateProto.toLocaleTimeString.call(this, locales, options);
  };

  // =========================================================
  // 4. Network Info Spoofing + Real Fetch / XHR Throttling
  // =========================================================
  const connectionListeners = new Set();
  let connectionOnChange = null;

  // Singleton object so `navigator.connection === navigator.connection` stays true
  const spoofedConnectionObj = {
    get type() {
      return activeCfg()?.network?.type || 'wifi';
    },
    get effectiveType() {
      return activeCfg()?.network?.effectiveType || '4g';
    },
    get downlink() {
      const dl = activeCfg()?.network?.downlink;
      return typeof dl === 'number' ? dl : 10;
    },
    get downlinkMax() {
      return activeCfg()?.network?.type === 'none' ? 0 : Infinity;
    },
    get rtt() {
      const rtt = activeCfg()?.network?.rtt;
      return typeof rtt === 'number' ? rtt : 50;
    },
    get saveData() {
      return Boolean(activeCfg()?.network?.saveData);
    },
    get onchange() {
      return connectionOnChange;
    },
    set onchange(fn) {
      connectionOnChange = typeof fn === 'function' ? fn : null;
    },
    addEventListener(type, listener) {
      if (type === 'change' && typeof listener === 'function') {
        connectionListeners.add(listener);
      }
    },
    removeEventListener(type, listener) {
      if (type === 'change') {
        connectionListeners.delete(listener);
      }
    },
    dispatchEvent(event) {
      if (event?.type === 'change') {
        if (typeof connectionOnChange === 'function') {
          try {
            connectionOnChange.call(spoofedConnectionObj, event);
          } catch (_e) {}
        }
        for (const fn of connectionListeners) {
          try {
            fn.call(spoofedConnectionObj, event);
          } catch (_e) {}
        }
      }
      return true;
    }
  };

  function fireConnectionChange() {
    spoofedConnectionObj.dispatchEvent(new Event('change'));
  }

  defineGetter(navProto, 'onLine', function () {
    const net = activeCfg()?.network;
    if (net?.enabled) {
      return Boolean(net.onLine);
    }
    return origGetters.onLine ? origGetters.onLine.call(this) : true;
  });

  defineGetter(navProto, 'connection', function () {
    if (activeCfg()?.network?.enabled) {
      return spoofedConnectionObj;
    }
    return origGetters.connection ? origGetters.connection.call(this) : undefined;
  });

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

  // Real fetch() latency & bandwidth throttling
  if (origFetch) {
    window.fetch = async function (...args) {
      const net = activeCfg()?.network;
      if (!net?.enabled || !net.realThrottle) {
        return origFetch(...args);
      }

      if (!net.onLine) {
        await sleep(30);
        throw new TypeError('Failed to fetch');
      }

      const rtt = Math.max(0, Number(net.rtt) || 0);
      if (rtt > 0) {
        const jittered = Math.round(rtt * (0.85 + Math.random() * 0.3));
        await sleep(jittered);
      }

      const response = await origFetch(...args);

      // Skip null-body / opaque responses so Response construction never throws
      const canThrottleBody =
        response.body &&
        typeof ReadableStream === 'function' &&
        response.type !== 'opaque' &&
        response.type !== 'opaqueredirect' &&
        !NULL_BODY_STATUSES.has(response.status);

      const downlink = Number(net.downlink);
      if (downlink > 0 && downlink < 25 && canThrottleBody) {
        const bytesPerSec = (downlink * 1000000) / 8;
        const reader = response.body.getReader();
        const throttledStream = new ReadableStream({
          async pull(controller) {
            try {
              const { done, value } = await reader.read();
              if (done) {
                controller.close();
                return;
              }
              if (value && value.byteLength > 0) {
                const delayMs = Math.min(4000, Math.round((value.byteLength / bytesPerSec) * 1000));
                if (delayMs > 5) await sleep(delayMs);
              }
              controller.enqueue(value);
            } catch (err) {
              controller.error(err);
            }
          },
          cancel(reason) {
            return reader.cancel(reason);
          }
        });

        const wrapped = new Response(throttledStream, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers
        });
        try {
          Object.defineProperty(wrapped, 'url', { value: response.url });
          Object.defineProperty(wrapped, 'redirected', { value: response.redirected });
        } catch (_e) {}
        return wrapped;
      }

      return response;
    };
  }

  // Real XMLHttpRequest latency, offline simulation & safe abort cancellation
  XMLHttpRequest.prototype.open = function (method, url, async = true, user, password) {
    this.__envSpooferAsync = async !== false;
    this.__envSpooferAborted = false;
    if (this.__envSpooferTimer) {
      clearTimeout(this.__envSpooferTimer);
      this.__envSpooferTimer = null;
    }
    return origXhrOpen.call(this, method, url, async, user, password);
  };

  XMLHttpRequest.prototype.abort = function () {
    this.__envSpooferAborted = true;
    if (this.__envSpooferTimer) {
      clearTimeout(this.__envSpooferTimer);
      this.__envSpooferTimer = null;
    }
    return origXhrAbort.call(this);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    const net = activeCfg()?.network;
    if (!net?.enabled || !net.realThrottle || !this.__envSpooferAsync) {
      return origXhrSend.apply(this, args);
    }

    if (!net.onLine) {
      this.__envSpooferTimer = setTimeout(() => {
        this.__envSpooferTimer = null;
        if (this.__envSpooferAborted) return;
        try {
          this.dispatchEvent(new ProgressEvent('error'));
          this.dispatchEvent(new ProgressEvent('loadend'));
        } catch (_e) {}
      }, 30);
      return;
    }

    const rtt = Math.max(0, Number(net.rtt) || 0);
    if (rtt > 0) {
      const jittered = Math.round(rtt * (0.85 + Math.random() * 0.3));
      this.__envSpooferTimer = setTimeout(() => {
        this.__envSpooferTimer = null;
        if (this.__envSpooferAborted) return;
        try {
          origXhrSend.apply(this, args);
        } catch (_e) {}
      }, jittered);
      return;
    }

    return origXhrSend.apply(this, args);
  };

  // =========================================================
  // 5. Config Sync From Isolated Content Script
  // =========================================================
  window.addEventListener(EVENT_CONFIG, (event) => {
    const prevEff = activeCfg();
    const prevOnline = prevEff?.network?.enabled ? Boolean(prevEff.network.onLine) : true;
    const prevNetEnabled = Boolean(prevEff?.network?.enabled);

    try {
      currentConfig = event.detail ? JSON.parse(event.detail) : null;
    } catch (_err) {
      currentConfig = null;
    }

    // Update synchronous sessionStorage cache for 0ms startup on next load
    try {
      const eff = activeCfg();
      const anyActive = Boolean(
        eff?.gps?.enabled ||
        eff?.device?.enabled ||
        eff?.network?.enabled
      );
      if (anyActive) {
        window.sessionStorage?.setItem(CACHE_KEY, JSON.stringify(currentConfig));
      } else {
        window.sessionStorage?.removeItem(CACHE_KEY);
      }
    } catch (_e) {}

    applyTouchAndIosProps(currentConfig);
    resolveReady(currentConfig);

    // Notify active geolocation watchers when coordinates update
    const nextEff = activeCfg();
    if (nextEff?.gps?.enabled && syntheticWatches.size > 0) {
      const pos = buildPosition(nextEff.gps, 0);
      for (const entry of syntheticWatches.values()) {
        if (entry.cleared || entry.nativeId !== null) continue;
        entry.startedAt = Date.now();
        if (typeof entry.success === 'function') {
          try {
            entry.success(pos);
          } catch (_e) {}
        }
      }
    }

    // Notify network change listeners & online/offline window events
    const nextNetEnabled = Boolean(nextEff?.network?.enabled);
    const nextOnline = nextNetEnabled ? Boolean(nextEff.network.onLine) : true;

    if (nextNetEnabled || prevNetEnabled) {
      fireConnectionChange();
    }
    if (prevOnline !== nextOnline) {
      window.dispatchEvent(new Event(nextOnline ? 'online' : 'offline'));
    }
  });

  window.dispatchEvent(new CustomEvent(EVENT_REQUEST));
})();
