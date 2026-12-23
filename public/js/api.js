/* Klien API Google Apps Script + Client-Side In-Memory Caching */

import { state, setAdminSession } from './store.js';

var memoryCache = {};

export function getApiUrl() {
  var cfg = window.CILA_CONFIG || {};
  return String(cfg.GAS_API_URL || '').trim();
}

export function isApiConfigured() {
  var url = getApiUrl();
  return url.indexOf('https://') === 0 || url.indexOf('http://') === 0;
}

export function invalidateCache(prefix) {
  if (!prefix) {
    memoryCache = {};
    return;
  }
  var keys = Object.keys(memoryCache);
  for (var i = 0; i < keys.length; i++) {
    if (keys[i].indexOf(prefix) === 0) {
      delete memoryCache[keys[i]];
    }
  }
}

export function getCachedValue(key) {
  return memoryCache[key];
}

/**
 * Mengirim permintaan POST text/plain ke GAS Web App agar bebas hambatan CORS preflight.
 */
export async function apiRequest(action, payload) {
  var url = getApiUrl();
  if (!url) {
    throw new Error('URL Backend Google Apps Script belum diatur di public/config.js.');
  }

  var body = Object.assign({}, payload || {}, { action: action });
  if (action.indexOf('admin') === 0 && action !== 'adminLogin' && !body.token) {
    body.token = state.adminToken;
  }

  var res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
    redirect: 'follow'
  });

  if (!res.ok) {
    throw new Error('Server backend merespons status ' + res.status);
  }

  var json = await res.json();
  if (!json || !json.ok) {
    var errMsg = (json && json.error) ? json.error : 'Terjadi kesalahan pada server.';
    if (errMsg.indexOf('Sesi') !== -1 || errMsg.indexOf('Token') !== -1) {
      setAdminSession('', '');
    }
    throw new Error(errMsg);
  }

  return json.data;
}

/**
 * Fetch dengan Client-Side In-Memory Caching (pindah menu instan 0 detik).
 */
export async function apiCached(cacheKey, action, payload, forceRefresh) {
  if (!forceRefresh && memoryCache[cacheKey] !== undefined) {
    return memoryCache[cacheKey];
  }
  var data = await apiRequest(action, payload);
  memoryCache[cacheKey] = data;
  return data;
}
