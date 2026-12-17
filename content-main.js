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
  const origOrientationType = Object.getOwnPropertyDescriptor(ScreenOrientation.prototype, 'type')?.get;
  const origOrientationAngle = Object.getOwnPropertyDescriptor(ScreenOrientation.prototype, 'angle')?.get;

  function applyTouchAndIosProps(cfg) {
    const isMobile = Boolean(cfg?.device?.enabled && cfg.device.mobile);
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
    if (currentConfig?.device?.enabled && currentConfig.device.userAgent) {
      return currentConfig.device.userAgent;
    }
    return origGetters.userAgent ? origGetters.userAgent.call(this) : '';
  });

  defineGetter(navProto, 'appVersion', function () {
    if (currentConfig?.device?.enabled && currentConfig.device.userAgent) {
      return currentConfig.device.userAgent.replace(/^Mozilla\//, '');
    }
    return origGetters.appVersion ? origGetters.appVersion.call(this) : '';
  });

  defineGetter(navProto, 'platform', function () {
    if (currentConfig?.device?.enabled && typeof currentConfig.device.platform === 'string') {
      return currentConfig.device.platform;
    }
    return origGetters.platform ? origGetters.platform.call(this) : '';
  });

  defineGetter(navProto, 'vendor', function () {
    if (currentConfig?.device?.enabled && typeof currentConfig.device.vendor === 'string') {
      return currentConfig.device.vendor;
    }
    return origGetters.vendor ? origGetters.vendor.call(this) : '';
  });

  defineGetter(navProto, 'maxTouchPoints', function () {
    if (currentConfig?.device?.enabled && typeof currentConfig.device.maxTouchPoints === 'number') {
      return currentConfig.device.maxTouchPoints;
    }
    return origGetters.maxTouchPoints ? origGetters.maxTouchPoints.call(this) : 0;
  });

  defineGetter(navProto, 'hardwareConcurrency', function () {
    if (currentConfig?.device?.enabled && typeof currentConfig.device.hardwareConcurrency === 'number') {
      return currentConfig.device.hardwareConcurrency;
    }
    return origGetters.hardwareConcurrency ? origGetters.hardwareConcurrency.call(this) : 4;
  });

  defineGetter(navProto, 'deviceMemory', function () {
    if (currentConfig?.device?.enabled) {
      if (currentConfig.device.deviceMemory === null || currentConfig.device.deviceMemory === undefined) {
        return undefined;
      }
      return Number(currentConfig.device.deviceMemory);
    }
    return origGetters.deviceMemory ? origGetters.deviceMemory.call(this) : undefined;
  });

  defineGetter(navProto, 'userAgentData', function () {
    if (currentConfig?.device?.enabled) {
      return buildUserAgentData(currentConfig.device);
    }
    return origGetters.userAgentData ? origGetters.userAgentData.call(this) : undefined;
  });

  defineGetter(navProto, 'standalone', function () {
    const dev = currentConfig?.device;
    if (dev?.enabled && (dev.isIOS || /iPhone|iPad/i.test(dev.platform || ''))) {
      return false;
    }
    return origStandaloneDesc?.get ? origStandaloneDesc.get.call(this) : undefined;
  });

  // Mobile pointer / hover media queries consistency
  if (origMatchMedia) {
    window.matchMedia = function (query) {
      const mql = origMatchMedia(query);
      const dev = currentConfig?.device;
      if (!dev?.enabled || !dev.mobile || typeof query !== 'string') {
        return mql;
      }
      const q = query.replace(/\s+/g, '').toLowerCase();
      let forced = null;
      if (q === '(pointer:coarse)' || q === '(any-pointer:coarse)' || q === '(hover:none)' || q === '(any-hover:none)') {
        forced = true;
      } else if (q === '(pointer:fine)' || q === '(hover:hover)') {
        forced = false;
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
      const dev = currentConfig?.device;
      if (dev?.enabled && dev.spoofScreen && dev.mobile) {
        return Number(dev.screenHeight) >= Number(dev.screenWidth) ? 'portrait-primary' : 'landscape-primary';
      }
      return origOrientationType ? origOrientationType.call(this) : 'landscape-primary';
    });
    defineGetter(ScreenOrientation.prototype, 'angle', function () {
      const dev = currentConfig?.device;
      if (dev?.enabled && dev.spoofScreen && dev.mobile) {
        return 0;
      }
      return origOrientationAngle ? origOrientationAngle.call(this) : 0;
    });
  }

  // Screen & DPR
  defineGetter(screenProto, 'width', function () {
    if (currentConfig?.device?.enabled && currentConfig.device.spoofScreen && currentConfig.device.screenWidth) {
      return Number(currentConfig.device.screenWidth);
    }
    return origGetters.screenWidth ? origGetters.screenWidth.call(this) : 0;
  });

  defineGetter(screenProto, 'height', function () {
    if (currentConfig?.device?.enabled && currentConfig.device.spoofScreen && currentConfig.device.screenHeight) {
      return Number(currentConfig.device.screenHeight);
    }
    return origGetters.screenHeight ? origGetters.screenHeight.call(this) : 0;
  });

  defineGetter(screenProto, 'availWidth', function () {
    if (currentConfig?.device?.enabled && currentConfig.device.spoofScreen && currentConfig.device.screenWidth) {
      return Number(currentConfig.device.screenWidth);
    }
    return origGetters.availWidth ? origGetters.availWidth.call(this) : 0;
  });

  defineGetter(screenProto, 'availHeight', function () {
    if (currentConfig?.device?.enabled && currentConfig.device.spoofScreen && currentConfig.device.screenHeight) {
      return Number(currentConfig.device.screenHeight);
    }
    return origGetters.availHeight ? origGetters.availHeight.call(this) : 0;
  });

  defineGetter(window, 'outerWidth', function () {
    if (currentConfig?.device?.enabled && currentConfig.device.spoofScreen && currentConfig.device.screenWidth) {
      return Number(currentConfig.device.screenWidth);
    }
    return origGetters.outerWidth ? origGetters.outerWidth.call(window) : window.innerWidth;
  });

  defineGetter(window, 'outerHeight', function () {
    if (currentConfig?.device?.enabled && currentConfig.device.spoofScreen && currentConfig.device.screenHeight) {
      return Number(currentConfig.device.screenHeight);
    }
    return origGetters.outerHeight ? origGetters.outerHeight.call(window) : window.innerHeight;
  });

  defineGetter(window, 'devicePixelRatio', function () {
    if (currentConfig?.device?.enabled && currentConfig.device.spoofScreen && currentConfig.device.devicePixelRatio) {
      return Number(currentConfig.device.devicePixelRatio);
    }
    return origGetters.devicePixelRatio ? origGetters.devicePixelRatio.call(window) : origDprValue;
  });

  // WebGL GPU Vendor / Renderer spoofing
  function patchWebGL(Ctor) {
    if (!Ctor || !Ctor.prototype || !Ctor.prototype.getParameter) return;
    const origGetParam = Ctor.prototype.getParameter;
    Ctor.prototype.getParameter = function (param) {
      if (currentConfig?.device?.enabled && currentConfig.device.spoofWebgl) {
        if (param === 0x9245 && currentConfig.device.webglVendor) {
          return currentConfig.device.webglVendor;
        }
        if (param === 0x9246 && currentConfig.device.webglRenderer) {
          return currentConfig.device.webglRenderer;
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
            if (currentConfig?.gps?.enabled) {
              if (typeof success === 'function') {
                setTimeout(() => success(buildPosition(currentConfig.gps, 0)), 15);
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
          if (currentConfig?.gps?.enabled) {
            const id = ++syntheticWatchSeq;
            const startedAt = Date.now();
            const entry = { success, startedAt, timer: null };
            syntheticWatches.set(id, entry);

            if (typeof success === 'function') {
              setTimeout(() => {
                if (syntheticWatches.has(id) && currentConfig?.gps?.enabled) {
                  success(buildPosition(currentConfig.gps, 0));
                }
              }, 15);

              entry.timer = setInterval(() => {
                if (
                  syntheticWatches.has(id) &&
                  currentConfig?.gps?.enabled &&
                  (currentConfig.gps.jitter || Number(currentConfig.gps.speed) > 0)
                ) {
                  const elapsed = (Date.now() - entry.startedAt) / 1000;
                  success(buildPosition(currentConfig.gps, elapsed));
                }
              }, 2000);
            }
            return id;
          }

          return origWatchPosition ? origWatchPosition(success, error, options) : 0;
        },
        configurable: true,
        writable: true
      });

      Object.defineProperty(geoProto, 'clearWatch', {
        value: function (id) {
          if (syntheticWatches.has(id)) {
            const entry = syntheticWatches.get(id);
            if (entry?.timer) clearInterval(entry.timer);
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
          if (desc?.name === 'geolocation' && currentConfig?.gps?.enabled) {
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
    if (currentConfig?.gps?.enabled && currentConfig.gps.spoofLocale && currentConfig.gps.locale) {
      return currentConfig.gps.locale;
    }
    return origGetters.language ? origGetters.language.call(this) : 'en-US';
  });

  defineGetter(navProto, 'languages', function () {
    if (currentConfig?.gps?.enabled && currentConfig.gps.spoofLocale && currentConfig.gps.locale) {
      const loc = currentConfig.gps.locale;
      const base = loc.split('-')[0];
      const list = base && base !== loc ? [loc, base] : [loc];
      return Object.freeze(list);
    }
    return origGetters.languages ? origGetters.languages.call(this) : ['en-US', 'en'];
  });

  // --- Timezone Spoofing (DST-accurate via native Intl) ---
  function getActiveTimeZone() {
    if (currentConfig?.gps?.enabled && currentConfig.gps.spoofTimezone && currentConfig.gps.timeZone) {
      return currentConfig.gps.timeZone;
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

  function getSpoofedConnectionObj() {
    const net = currentConfig?.network;
    const obj = {
      get type() {
        return net?.type || 'wifi';
      },
      get effectiveType() {
        return net?.effectiveType || '4g';
      },
      get downlink() {
        return typeof net?.downlink === 'number' ? net.downlink : 10;
      },
      get downlinkMax() {
        return net?.type === 'none' ? 0 : Infinity;
      },
      get rtt() {
        return typeof net?.rtt === 'number' ? net.rtt : 50;
      },
      get saveData() {
        return Boolean(net?.saveData);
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
              connectionOnChange.call(obj, event);
            } catch (_e) {}
          }
          for (const fn of connectionListeners) {
            try {
              fn.call(obj, event);
            } catch (_e) {}
          }
        }
        return true;
      }
    };
    return obj;
  }

  function fireConnectionChange() {
    getSpoofedConnectionObj().dispatchEvent(new Event('change'));
  }

  defineGetter(navProto, 'onLine', function () {
    if (currentConfig?.network?.enabled) {
      return Boolean(currentConfig.network.onLine);
    }
    return origGetters.onLine ? origGetters.onLine.call(this) : true;
  });

  defineGetter(navProto, 'connection', function () {
    if (currentConfig?.network?.enabled) {
      return getSpoofedConnectionObj();
    }
    return origGetters.connection ? origGetters.connection.call(this) : undefined;
  });

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Real fetch() latency & bandwidth throttling
  if (origFetch) {
    window.fetch = async function (...args) {
      const net = currentConfig?.network;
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

      // Throttle download stream bandwidth for slower links (< 25 Mbps)
      const downlink = Number(net.downlink);
      if (downlink > 0 && downlink < 25 && response.body && typeof ReadableStream === 'function') {
        const bytesPerSec = (downlink * 1000000) / 8;
        const reader = response.body.getReader();
        const throttledStream = new ReadableStream({
          async pull(controller) {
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

  // Real XMLHttpRequest latency & offline simulation
  XMLHttpRequest.prototype.open = function (method, url, async = true, user, password) {
    this.__envSpooferAsync = async !== false;
    return origXhrOpen.call(this, method, url, async, user, password);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    const net = currentConfig?.network;
    if (!net?.enabled || !net.realThrottle || !this.__envSpooferAsync) {
      return origXhrSend.apply(this, args);
    }

    if (!net.onLine) {
      setTimeout(() => {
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
      setTimeout(() => {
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
    const prevOnline = currentConfig?.network?.enabled ? Boolean(currentConfig.network.onLine) : true;
    const prevNetEnabled = Boolean(currentConfig?.network?.enabled);

    try {
      currentConfig = event.detail ? JSON.parse(event.detail) : null;
    } catch (_err) {
      currentConfig = null;
    }

    // Update synchronous sessionStorage cache for 0ms startup on next load
    try {
      const anyActive = Boolean(
        currentConfig?.gps?.enabled ||
        currentConfig?.device?.enabled ||
        currentConfig?.network?.enabled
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
    if (currentConfig?.gps?.enabled && syntheticWatches.size > 0) {
      const pos = buildPosition(currentConfig.gps, 0);
      for (const entry of syntheticWatches.values()) {
        entry.startedAt = Date.now();
        if (typeof entry.success === 'function') {
          try {
            entry.success(pos);
          } catch (_e) {}
        }
      }
    }

    // Notify network change listeners & online/offline window events
    const nextNetEnabled = Boolean(currentConfig?.network?.enabled);
    const nextOnline = nextNetEnabled ? Boolean(currentConfig.network.onLine) : true;

    if (nextNetEnabled || prevNetEnabled) {
      fireConnectionChange();
    }
    if (prevOnline !== nextOnline) {
      window.dispatchEvent(new Event(nextOnline ? 'online' : 'offline'));
    }
  });

  window.dispatchEvent(new CustomEvent(EVENT_REQUEST));
})();
