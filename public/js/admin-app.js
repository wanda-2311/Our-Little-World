/* Entrypoint Standalone untuk Portal Admin (/admin -> public/admin.html) */

import { state } from './store.js';
import { apiCached, isApiConfigured } from './api.js';
import { renderAdminPage } from './admin.js';

window.__cilaAdminInstallPrompt = null;

window.addEventListener('beforeinstallprompt', function (ev) {
  ev.preventDefault();
  window.__cilaAdminInstallPrompt = ev;
  var btn = document.getElementById('adm-btn-install');
  if (btn) btn.style.display = 'inline-flex';
});

function registerAdminPwa() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(function () {});
  }
}

async function loadBrandSettings(forceRefresh) {
  if (!isApiConfigured()) return;
  try {
    var data = await apiCached('init', 'getStorefrontInit', {}, Boolean(forceRefresh));
    if (data) {
      state.settings = data.settings || {};
      state.zones = data.zones || [];
      state.customRefs = data.customRefs || { Ukuran: [], Rasa: [], UkuranProduk: [] };
    }
  } catch (err) {
    // Tetap izinkan login admin walau init awal gagal
  }
}

async function bootstrapAdminPortal() {
  var root = document.getElementById('admin-app-root');
  if (!root) return;

  registerAdminPwa();
  await loadBrandSettings(false);

  renderAdminPage(root, function () {
    window.location.href = '/';
  }, function () {
    loadBrandSettings(true);
  });
}

bootstrapAdminPortal();
