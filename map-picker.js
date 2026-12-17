const STORAGE_KEY = 'envSpooferConfig';
const TILE_SIZE = 256;
const MIN_ZOOM = 2;
const MAX_ZOOM = 19;

const state = {
  centerLat: 37.4979,
  centerLng: 127.0276,
  pinLat: 37.4979,
  pinLng: 127.0276,
  zoom: 15,
  layer: 'google_roadmap',
  dragging: false,
  dragMoved: false,
  dragStartX: 0,
  dragStartY: 0,
  dragOriginWorldX: 0,
  dragOriginWorldY: 0
};

const tileCache = new Map();

function $(id) {
  return document.getElementById(id);
}

function clampLat(lat) {
  return Math.max(-85.0511, Math.min(85.0511, lat));
}

function wrapLng(lng) {
  let v = ((lng + 180) % 360 + 360) % 360 - 180;
  if (v === -180 && lng > 0) v = 180;
  return v;
}

function worldSize(zoom) {
  return TILE_SIZE * Math.pow(2, zoom);
}

function latLngToWorldPx(lat, lng, zoom) {
  const size = worldSize(zoom);
  const x = ((lng + 180) / 360) * size;
  const sinLat = Math.sin((clampLat(lat) * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * size;
  return { x, y };
}

function worldPxToLatLng(x, y, zoom) {
  const size = worldSize(zoom);
  const lng = wrapLng((x / size) * 360 - 180);
  const n = Math.PI - (2 * Math.PI * y) / size;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: clampLat(lat), lng };
}

function getTileUrl(layer, z, tx, ty) {
  const sub = ((tx + ty) % 4 + 4) % 4;
  if (layer === 'google_hybrid') {
    return `https://mt${sub}.google.com/vt/lyrs=y&hl=ko&x=${tx}&y=${ty}&z=${z}`;
  }
  if (layer === 'osm') {
    return `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`;
  }
  return `https://mt${sub}.google.com/vt/lyrs=m&hl=ko&x=${tx}&y=${ty}&z=${z}`;
}

function renderMap() {
  const stage = $('map-stage');
  const layerEl = $('tile-layer');
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (!width || !height) return;

  const z = state.zoom;
  const maxTiles = Math.pow(2, z);
  const centerPx = latLngToWorldPx(state.centerLat, state.centerLng, z);
  const topLeftX = centerPx.x - width / 2;
  const topLeftY = centerPx.y - height / 2;

  const startTx = Math.floor(topLeftX / TILE_SIZE) - 1;
  const endTx = Math.floor((topLeftX + width) / TILE_SIZE) + 1;
  const startTy = Math.max(0, Math.floor(topLeftY / TILE_SIZE) - 1);
  const endTy = Math.min(maxTiles - 1, Math.floor((topLeftY + height) / TILE_SIZE) + 1);

  const visibleKeys = new Set();

  for (let tx = startTx; tx <= endTx; tx++) {
    const wrappedTx = ((tx % maxTiles) + maxTiles) % maxTiles;
    for (let ty = startTy; ty <= endTy; ty++) {
      const key = `${state.layer}_${z}_${tx}_${ty}`;
      visibleKeys.add(key);

      let img = tileCache.get(key);
      if (!img) {
        img = document.createElement('img');
        img.src = getTileUrl(state.layer, z, wrappedTx, ty);
        img.alt = '';
        img.decoding = 'async';
        tileCache.set(key, img);
        layerEl.appendChild(img);
      }

      const left = Math.round(tx * TILE_SIZE - topLeftX);
      const top = Math.round(ty * TILE_SIZE - topLeftY);
      img.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    }
  }

  // Prune non-visible tiles
  for (const [key, img] of tileCache.entries()) {
    if (!visibleKeys.has(key)) {
      img.remove();
      tileCache.delete(key);
    }
  }

  // Position Pin Marker
  const pinPx = latLngToWorldPx(state.pinLat, state.pinLng, z);
  const pinScreenX = pinPx.x - topLeftX;
  const pinScreenY = pinPx.y - topLeftY;
  const pinEl = $('pin-marker');
  pinEl.style.transform = `translate3d(${Math.round(pinScreenX)}px, ${Math.round(pinScreenY)}px, 0)`;

  // Update labels
  $('zoom-level').textContent = String(z);
  $('selected-coords').textContent = `${state.pinLat.toFixed(6)}, ${state.pinLng.toFixed(6)}`;
  const tz = estimateTimezoneFromCoords(state.pinLat, state.pinLng);
  $('selected-tz').textContent = tz.timeZone;
}

function setZoom(nextZoom, pivotClientX = null, pivotClientY = null) {
  const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
  if (clamped === state.zoom) return;

  const stage = $('map-stage');
  const rect = stage.getBoundingClientRect();

  if (pivotClientX !== null && pivotClientY !== null) {
    const offsetX = pivotClientX - rect.left - rect.width / 2;
    const offsetY = pivotClientY - rect.top - rect.height / 2;
    const oldCenterPx = latLngToWorldPx(state.centerLat, state.centerLng, state.zoom);
    const pivotLatLng = worldPxToLatLng(oldCenterPx.x + offsetX, oldCenterPx.y + offsetY, state.zoom);

    state.zoom = clamped;
    const newPivotPx = latLngToWorldPx(pivotLatLng.lat, pivotLatLng.lng, clamped);
    const newCenter = worldPxToLatLng(newPivotPx.x - offsetX, newPivotPx.y - offsetY, clamped);
    state.centerLat = newCenter.lat;
    state.centerLng = newCenter.lng;
  } else {
    state.zoom = clamped;
  }
  renderMap();
}

async function runSearch() {
  const query = $('search-input').value.trim();
  const resultsEl = $('search-results');
  if (!query) {
    resultsEl.classList.add('hidden');
    return;
  }

  // Check if user pasted a Google Maps URL or raw lat,lng
  const parsed = parseCoordsFromTextOrUrl(query);
  if (parsed) {
    state.centerLat = parsed.lat;
    state.centerLng = parsed.lng;
    state.pinLat = parsed.lat;
    state.pinLng = parsed.lng;
    state.zoom = Math.max(state.zoom, 15);
    resultsEl.classList.add('hidden');
    renderMap();
    return;
  }

  resultsEl.innerHTML = '<div class="search-item"><div class="search-item-title">검색 중...</div></div>';
  resultsEl.classList.remove('hidden');

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&accept-language=ko&limit=6&q=${encodeURIComponent(query)}`;
    const res = await fetch(url);
    const items = await res.json();

    if (!Array.isArray(items) || items.length === 0) {
      resultsEl.innerHTML = '<div class="search-item"><div class="search-item-title">검색 결과가 없습니다</div></div>';
      return;
    }

    resultsEl.textContent = '';
    for (const item of items) {
      const div = document.createElement('div');
      div.className = 'search-item';
      const parts = (item.display_name || '').split(',');
      const titleEl = document.createElement('div');
      titleEl.className = 'search-item-title';
      titleEl.textContent = parts[0] || item.display_name || '';
      const subEl = document.createElement('div');
      subEl.className = 'search-item-sub';
      subEl.textContent = parts.slice(1).join(',').trim();
      div.appendChild(titleEl);
      div.appendChild(subEl);
      div.addEventListener('click', () => {
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        state.centerLat = lat;
        state.centerLng = lng;
        state.pinLat = lat;
        state.pinLng = lng;
        state.zoom = 16;
        resultsEl.classList.add('hidden');
        renderMap();
      });
      resultsEl.appendChild(div);
    }
  } catch (err) {
    resultsEl.textContent = '';
    const errDiv = document.createElement('div');
    errDiv.className = 'search-item';
    const errTitle = document.createElement('div');
    errTitle.className = 'search-item-title';
    errTitle.textContent = `검색 실패: ${err.message}`;
    errDiv.appendChild(errTitle);
    resultsEl.appendChild(errDiv);
  }
}

function bindEvents() {
  const stage = $('map-stage');

  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dragging');
    state.dragging = true;
    state.dragMoved = false;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    const c = latLngToWorldPx(state.centerLat, state.centerLng, state.zoom);
    state.dragOriginWorldX = c.x;
    state.dragOriginWorldY = c.y;
  });

  stage.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    const dx = e.clientX - state.dragStartX;
    const dy = e.clientY - state.dragStartY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      state.dragMoved = true;
    }
    const next = worldPxToLatLng(state.dragOriginWorldX - dx, state.dragOriginWorldY - dy, state.zoom);
    state.centerLat = next.lat;
    state.centerLng = next.lng;
    renderMap();
  });

  stage.addEventListener('pointerup', (e) => {
    if (!state.dragging) return;
    state.dragging = false;
    stage.classList.remove('dragging');
    try { stage.releasePointerCapture(e.pointerId); } catch (_err) {}

    if (!state.dragMoved) {
      // Drop GPS pin at clicked location
      const rect = stage.getBoundingClientRect();
      const offsetX = e.clientX - rect.left - rect.width / 2;
      const offsetY = e.clientY - rect.top - rect.height / 2;
      const centerPx = latLngToWorldPx(state.centerLat, state.centerLng, state.zoom);
      const clicked = worldPxToLatLng(centerPx.x + offsetX, centerPx.y + offsetY, state.zoom);
      state.pinLat = Number(clicked.lat.toFixed(6));
      state.pinLng = Number(clicked.lng.toFixed(6));
      renderMap();
    }
  });

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1 : -1;
    setZoom(state.zoom + delta, e.clientX, e.clientY);
  }, { passive: false });

  $('btn-zoom-in').addEventListener('click', () => setZoom(state.zoom + 1));
  $('btn-zoom-out').addEventListener('click', () => setZoom(state.zoom - 1));

  document.querySelectorAll('.layer-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.layer-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.layer = btn.dataset.layer;
      renderMap();
    });
  });

  $('btn-search').addEventListener('click', runSearch);
  $('search-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') runSearch();
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) {
      $('search-results').classList.add('hidden');
    }
  });

  $('btn-open-gmaps').addEventListener('click', () => {
    const url = `https://www.google.com/maps/@${state.pinLat.toFixed(6)},${state.pinLng.toFixed(6)},${state.zoom}z`;
    chrome.tabs.create({ url });
  });

  function applyCoordinates(alsoSave) {
    chrome.storage.local.get(STORAGE_KEY, (res) => {
      const saved = res[STORAGE_KEY] || {};
      const tz = estimateTimezoneFromCoords(state.pinLat, state.pinLng);
      const lat = Number(state.pinLat.toFixed(6));
      const lng = Number(state.pinLng.toFixed(6));
      const existingList = Array.isArray(saved.savedLocations) ? saved.savedLocations : [];
      let nextList = existingList;
      let savedId = '';

      if (alsoSave) {
        const rawName = ($('save-name-input').value || '').trim();
        const searchVal = ($('search-input').value || '').trim();
        const name = rawName || (searchVal && !parseCoordsFromTextOrUrl(searchVal) ? searchVal.slice(0, 30) : `위치 (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
        savedId = `loc_${Date.now()}`;
        const newLoc = {
          id: savedId,
          name,
          lat,
          lng,
          accuracy: saved.gps?.accuracy ?? 12,
          altitude: saved.gps?.altitude ?? null,
          timeZone: tz.timeZone,
          locale: tz.locale
        };
        nextList = [newLoc, ...existingList];
      }

      const merged = {
        ...saved,
        gps: {
          ...DEFAULT_CONFIG.gps,
          ...(saved.gps || {}),
          enabled: true,
          savedId,
          lat,
          lng,
          timeZone: tz.timeZone,
          locale: tz.locale
        },
        device: { ...DEFAULT_CONFIG.device, ...(saved.device || {}) },
        network: { ...DEFAULT_CONFIG.network, ...(saved.network || {}) },
        proxy: { ...DEFAULT_CONFIG.proxy, ...(saved.proxy || {}) },
        siteScope: {
          ...DEFAULT_CONFIG.siteScope,
          ...(saved.siteScope || {}),
          includedDomains: Array.isArray(saved.siteScope?.includedDomains) ? saved.siteScope.includedDomains : []
        },
        settings: { ...DEFAULT_CONFIG.settings, ...(saved.settings || {}) },
        savedLocations: nextList,
        savedProfiles: Array.isArray(saved.savedProfiles) ? saved.savedProfiles : [],
        excludedDomains: Array.isArray(saved.excludedDomains) ? saved.excludedDomains : []
      };

      chrome.storage.local.set({ [STORAGE_KEY]: merged }, () => {
        window.close();
      });
    });
  }

  $('btn-apply').addEventListener('click', () => applyCoordinates(false));
  $('btn-save-apply').addEventListener('click', () => applyCoordinates(true));
  $('save-name-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyCoordinates(true);
  });

  window.addEventListener('resize', renderMap);
}

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  chrome.storage.local.get(STORAGE_KEY, (res) => {
    const gps = res[STORAGE_KEY]?.gps;
    if (gps && typeof gps.lat === 'number' && typeof gps.lng === 'number') {
      state.centerLat = gps.lat;
      state.centerLng = gps.lng;
      state.pinLat = gps.lat;
      state.pinLng = gps.lng;
    }
    renderMap();
  });
});
