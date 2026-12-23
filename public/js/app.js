/* Router Utama, Navigasi Pintar + Overflow Menu, dan Registrasi PWA */

import { icon } from './icons.js';
import { esc, formatWaLink, showToast } from './utils.js';
import { state, subscribe, getCartCount, getStoreInfo } from './store.js';
import { apiCached, isApiConfigured } from './api.js';
import { renderHomePage, renderMenuPage, renderTrackPage, renderReviewsPage } from './storefront.js';
import { openCartDrawer, renderCheckoutPage } from './checkout.js';

var deferredInstallPrompt = null;

function initChromeIcons() {
  document.getElementById('cart-icon-slot').innerHTML = icon('cart', 19);
  document.getElementById('nav-cta-arrow').innerHTML = icon('arrowRight', 15);
  document.getElementById('btn-overflow-menu').innerHTML = icon('menu', 19);
  document.getElementById('btn-install-pwa').innerHTML = icon('phone', 18);
  renderBottomDock();
  updateCartBadge();
  updateStoreBranding();
}

function updateCartBadge() {
  var count = getCartCount();
  var badge = document.getElementById('nav-cart-badge');
  if (badge) {
    badge.textContent = String(count);
    badge.classList.toggle('hidden', count <= 0);
  }
  var dockBadge = document.getElementById('dock-cart-badge');
  if (dockBadge) {
    dockBadge.textContent = String(count);
    dockBadge.classList.toggle('hidden', count <= 0);
  }
}

function updateStoreBranding() {
  var store = getStoreInfo();
  var hName = document.getElementById('header-store-name');
  var hTag = document.getElementById('header-store-tagline');
  var fName = document.getElementById('footer-store-name');
  var fTag = document.getElementById('footer-store-tagline');
  var fContact = document.getElementById('footer-contact-text');
  var fSocial = document.getElementById('footer-socials');

  if (hName) hName.textContent = store.namaToko;
  if (hTag) hTag.textContent = store.tagline;
  if (fName) fName.textContent = store.namaToko;
  if (fTag) fTag.textContent = store.tagline;
  if (fContact) fContact.textContent = 'IG: ' + store.instagram + ' • WA: ' + store.noWA;

  if (fSocial) {
    var igHandle = String(store.instagram || '').replace(/^@/, '');
    var html = '';
    html += '<a class="icon-btn" href="https://instagram.com/' + esc(igHandle) + '" target="_blank" rel="noopener" aria-label="Instagram">' + icon('instagram', 18) + '</a>';
    html += '<a class="icon-btn" href="' + esc(formatWaLink(store.noWA, 'Halo ' + store.namaToko + ', saya ingin bertanya seputar menu kue.')) + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + icon('whatsapp', 18) + '</a>';
    fSocial.innerHTML = html;
  }
}

function renderOverflowMenu() {
  var menu = document.getElementById('overflow-menu');
  if (!menu) return;
  var r = state.route;
  var html = '';
  html += buildOverflowBtn('home', 'store', 'Beranda', r === 'home');
  html += buildOverflowBtn('menu', 'cake', 'Katalog Menu', r === 'menu');
  html += buildOverflowBtn('reviews', 'star', 'Ulasan Pelanggan', r === 'reviews');
  html += buildOverflowBtn('track', 'receipt', 'Lacak Pesanan & Struk', r === 'track');
  menu.innerHTML = html;

  var items = menu.querySelectorAll('[data-ov-nav]');
  for (var i = 0; i < items.length; i++) {
    items[i].addEventListener('click', function (ev) {
      var target = ev.currentTarget.getAttribute('data-ov-nav');
      menu.classList.add('hidden');
      navigate(target);
    });
  }
}

function buildOverflowBtn(routeKey, ico, label, isActive) {
  return '<button type="button" class="overflow-item' + (isActive ? ' active' : '') + '" data-ov-nav="' + routeKey + '">' + icon(ico, 17) + ' ' + esc(label) + '</button>';
}

function renderBottomDock() {
  var dock = document.getElementById('mobile-bottom-dock');
  if (!dock) return;
  var r = state.route;
  var count = getCartCount();
  var html = '';
  html += buildDockBtn('home', 'store', 'Beranda', r === 'home');
  html += buildDockBtn('menu', 'cake', 'Menu', r === 'menu');
  html += buildDockBtn('reviews', 'star', 'Ulasan', r === 'reviews');
  html += buildDockBtn('track', 'receipt', 'Lacak', r === 'track');
  html += '<button type="button" class="dock-item' + (r === 'checkout' ? ' active' : '') + '" id="dock-btn-cart" aria-label="Keranjang">';
  html += '<span class="dock-icon">' + icon('cart', 19) + '<span class="dock-badge' + (count <= 0 ? ' hidden' : '') + '" id="dock-cart-badge">' + count + '</span></span>';
  html += '<span class="dock-label">Keranjang</span>';
  html += '</button>';
  dock.innerHTML = html;

  var navBtns = dock.querySelectorAll('[data-dock-nav]');
  for (var i = 0; i < navBtns.length; i++) {
    navBtns[i].addEventListener('click', function (ev) {
      navigate(ev.currentTarget.getAttribute('data-dock-nav'));
    });
  }
  var cartBtn = document.getElementById('dock-btn-cart');
  if (cartBtn) {
    cartBtn.addEventListener('click', function () {
      openCartDrawer(navigate);
    });
  }
}

function buildDockBtn(routeKey, ico, label, isActive) {
  return '<button type="button" class="dock-item' + (isActive ? ' active' : '') + '" data-dock-nav="' + routeKey + '">' +
    '<span class="dock-icon">' + icon(ico, 19) + '</span>' +
    '<span class="dock-label">' + esc(label) + '</span>' +
    '</button>';
}

function updateActiveNav(route) {
  var links = document.querySelectorAll('.nav-links [data-nav]');
  for (var i = 0; i < links.length; i++) {
    links[i].classList.toggle('active', links[i].getAttribute('data-nav') === route);
  }
  renderOverflowMenu();
  renderBottomDock();
}

export function navigate(route, params) {
  if (route === 'admin') {
    window.location.href = '/admin';
    return;
  }
  if (route === 'custom') {
    route = 'menu';
  }
  var validRoutes = ['home', 'menu', 'reviews', 'track', 'checkout'];
  var target = validRoutes.indexOf(route) !== -1 ? route : 'home';
  state.route = target;

  var hash = target === 'home' ? '#/' : ('#/' + target);
  if (window.location.hash !== hash) {
    window.history.pushState(null, '', hash);
  }

  updateActiveNav(target);
  renderCurrentView(params);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderCurrentView(params) {
  var main = document.getElementById('app-main');
  if (!main) return;

  if (state.route === 'home') {
    renderHomePage(main, navigate);
  } else if (state.route === 'menu') {
    renderMenuPage(main, navigate);
  } else if (state.route === 'reviews') {
    renderReviewsPage(main, navigate);
  } else if (state.route === 'track') {
    renderTrackPage(main, params);
  } else if (state.route === 'checkout') {
    renderCheckoutPage(main, navigate);
  }
}

async function loadStorefrontInit(forceRefresh) {
  var banner = document.getElementById('config-banner');
  if (!isApiConfigured()) {
    if (banner) banner.classList.remove('hidden');
    state.initialized = true;
    renderCurrentView();
    return;
  }
  if (banner) banner.classList.add('hidden');

  try {
    var data = await apiCached('init', 'getStorefrontInit', {}, forceRefresh);
    state.settings = data.settings || {};
    state.featuredProducts = data.featuredProducts || [];
    state.categories = data.categories || [];
    state.testimonials = data.testimonials || [];
    state.reviewSummary = data.reviewSummary || { avgRating: 5, totalReviews: state.testimonials.length };
    state.zones = data.zones || [];
    state.customRefs = data.customRefs || { Ukuran: [], Rasa: [], UkuranProduk: [], TambahanOpsional: [] };
    state.initialized = true;
    updateStoreBranding();
    if (state.route === 'home' || state.route === 'reviews' || state.route === 'checkout') {
      renderCurrentView();
    }
  } catch (err) {
    state.initialized = true;
    showToast('Koneksi backend: ' + err.message, 'error');
    renderCurrentView();
  }
}

function parseRouteFromHash() {
  var raw = String(window.location.hash || '#/').replace(/^#\/?/, '').split('?')[0];
  return raw || 'home';
}

function registerPwa() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(function () {
      // Abaikan pada mode file://
    });
  }

  window.addEventListener('beforeinstallprompt', function (ev) {
    ev.preventDefault();
    deferredInstallPrompt = ev;
    var btn = document.getElementById('btn-install-pwa');
    if (btn) btn.style.display = 'inline-flex';
  });

  var installBtn = document.getElementById('btn-install-pwa');
  if (installBtn) {
    installBtn.addEventListener('click', async function () {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installBtn.style.display = 'none';
    });
  }
}

function bootstrap() {
  initChromeIcons();
  subscribe(function (evt) {
    if (evt === 'cart') updateCartBadge();
  });

  // Pintu rahasia Admin untuk HP/PWA: ketuk logo Cila Cakeland 5x cepat berturut-turut
  var secretTapCount = 0;
  var secretTapTimer = null;

  // Delegasi klik navigasi header & footer
  document.addEventListener('click', function (ev) {
    var brandEl = ev.target.closest('.brand-link');
    if (brandEl) {
      ev.preventDefault();
      secretTapCount++;
      clearTimeout(secretTapTimer);
      if (secretTapCount >= 5) {
        secretTapCount = 0;
        showToast('Membuka Portal Admin...', 'success');
        window.location.href = '/admin';
        return;
      }
      secretTapTimer = setTimeout(function () {
        secretTapCount = 0;
      }, 1800);
      if (state.route !== 'home') {
        navigate('home');
      }
      return;
    }

    var navEl = ev.target.closest('[data-nav]');
    if (navEl) {
      ev.preventDefault();
      navigate(navEl.getAttribute('data-nav'));
      return;
    }

    var menu = document.getElementById('overflow-menu');
    var menuBtn = document.getElementById('btn-overflow-menu');
    if (menu && !menu.classList.contains('hidden')) {
      if (!menu.contains(ev.target) && (!menuBtn || !menuBtn.contains(ev.target))) {
        menu.classList.add('hidden');
      }
    }
  });

  document.getElementById('btn-open-cart').addEventListener('click', function () {
    openCartDrawer(navigate);
  });

  document.getElementById('btn-overflow-menu').addEventListener('click', function () {
    var menu = document.getElementById('overflow-menu');
    if (!menu) return;
    renderOverflowMenu();
    menu.classList.toggle('hidden');
  });

  window.addEventListener('popstate', function () {
    var initialRoute = parseRouteFromHash();
  if (initialRoute === 'admin') {
    window.location.replace('/admin');
    return;
  }
  state.route = initialRoute;
    updateActiveNav(state.route);
    renderCurrentView();
  });

  var initialRoute = parseRouteFromHash();
  if (initialRoute === 'admin') {
    window.location.replace('/admin');
    return;
  }
  state.route = initialRoute;
  updateActiveNav(state.route);
  renderCurrentView();
  loadStorefrontInit(false);
  registerPwa();
}

bootstrap();
