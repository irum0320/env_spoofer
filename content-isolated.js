(() => {
  const STORAGE_KEY = 'envSpooferConfig';
  const EVENT_CONFIG = '__ENV_SPOOFER_CONFIG__';
  const EVENT_REQUEST = '__ENV_SPOOFER_REQUEST__';

  let latestConfig = null;

  function broadcast(config) {
    latestConfig = config || null;
    try {
      window.dispatchEvent(
        new CustomEvent(EVENT_CONFIG, {
          detail: JSON.stringify(latestConfig)
        })
      );
    } catch (_err) {
      // Ignore cross-realm dispatch errors
    }
  }

  function loadAndBroadcast() {
    try {
      chrome.storage.local.get(STORAGE_KEY, (result) => {
        if (chrome.runtime.lastError) return;
        broadcast(result[STORAGE_KEY] || null);
      });
    } catch (_err) {
      // Extension context may be invalidated on reload
    }
  }

  window.addEventListener(EVENT_REQUEST, () => {
    if (latestConfig !== null) {
      broadcast(latestConfig);
    } else {
      loadAndBroadcast();
    }
  });

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[STORAGE_KEY]) {
        broadcast(changes[STORAGE_KEY].newValue || null);
      }
    });
  } catch (_err) {
    // Ignore if unavailable
  }

  loadAndBroadcast();
})();
