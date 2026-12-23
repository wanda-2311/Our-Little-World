/* ============================================================================
 * CILA CAKELAND — PORTAL ADMIN PRO (Ala BakeryFlow Pro • 100% Data Google Sheets)
 * ============================================================================ */

import { icon } from './icons.js';
import {
  esc,
  formatRupiah,
  formatDateIndo,
  formatWaLink,
  statusBadgeClass,
  showToast,
  compressImageFile,
  getPlaceholderImg
} from './utils.js';
import { state, setAdminSession, getStoreInfo } from './store.js';
import { apiCached, apiRequest, invalidateCache, isApiConfigured } from './api.js';
import { openReceiptModal } from './receipt.js';

var adminState = {
  tab: 'dashboard',
  dashboardData: null,
  prodQuery: { search: '', page: 1, limit: 8, includeInactive: true },
  orderQuery: { search: '', status: 'Semua', paymentStatus: 'Semua', page: 1, limit: 8 },
  customQuery: { search: '', status: 'Semua', page: 1, limit: 8 }
};

export function renderAdminPage(container, navigate, onSettingsUpdated) {
  if (!isApiConfigured()) {
    container.innerHTML = '<div class="admin-login-screen"><div class="card" style="max-width:460px;text-align:center;">' + icon('shield', 38) + '<h2 class="card-title" style="margin-top:10px;">Backend Belum Terhubung</h2><p class="form-hint">Isi URL Web App Google Apps Script pada <code>public/config.js</code> terlebih dahulu.</p></div></div>';
    return;
  }

  if (!state.adminToken) {
    renderAdminLogin(container, navigate, onSettingsUpdated);
    return;
  }

  var store = getStoreInfo();
  var uname = state.adminUser || 'admin';
  var greet = getTimeGreeting();

  var html = '<div class="admin-shell">';
  html += '<div class="sidebar-overlay" id="adm-sidebar-overlay"></div>';

  // --- SIDEBAR DEEP COCOA ---
  html += '<aside class="admin-sidebar" id="adm-sidebar">';
  html += '<div class="sidebar-brand">';
  html += '<img src="' + esc(store.logoPath) + '" alt="Logo ' + esc(store.namaToko) + '">';
  html += '<div><div class="sidebar-brand-name">' + esc(store.namaToko) + '</div><div class="sidebar-brand-tag">Admin Portal Pro</div></div>';
  html += '</div>';

  html += '<nav class="sidebar-nav" id="adm-sidebar-nav" aria-label="Navigasi Admin">';
  html += buildSidebarBtn('dashboard', 'dashboard', 'Dashboard', '');
  html += buildSidebarBtn('pesanan', 'bag', 'Pesanan', 'adm-badge-orders');
  html += buildSidebarBtn('produk', 'cake', 'Produk & Stok', '');
  html += buildSidebarBtn('ukuran', 'ruler', 'Ukuran & Tambahan', '');
  html += buildSidebarBtn('zona', 'truck', 'Zona Ongkir', '');
  html += buildSidebarBtn('pengaturan', 'settings', 'Pengaturan & Ulasan', '');
  html += '</nav>';

  // Kartu Sapaan Pink Kiri Bawah
  html += '<div class="sidebar-greeting-card">';
  html += '<div class="sidebar-greet-title">' + esc(greet) + ', ' + esc(uname) + '!</div>';
  html += '<div class="sidebar-greet-sub" id="adm-sidebar-greet-sub">Memuat ringkasan pesanan aktif toko Anda...</div>';
  html += '<div class="sidebar-greet-actions">';
  html += '<a class="sidebar-mini-link" href="/" target="_blank" rel="noopener">' + icon('externalLink', 13) + ' Toko</a>';
  html += '<button type="button" class="sidebar-mini-link ghost" id="adm-btn-logout">' + icon('logout', 13) + ' Keluar</button>';
  html += '</div>';
  html += '</div>';
  html += '</aside>';

  // --- MAIN WORKSPACE COLUMN ---
  html += '<div class="admin-main-col">';

  // TOP BAR PUTIH BERSIH
  html += '<header class="admin-topbar">';
  html += '<div class="topbar-left">';
  html += '<button type="button" class="icon-btn sidebar-toggle-btn" id="adm-btn-drawer" aria-label="Buka Menu">' + icon('menu', 19) + '</button>';
  html += '<form class="topbar-search" id="adm-global-search-form">';
  html += '<span class="search-ico">' + icon('search', 16) + '</span>';
  html += '<input type="search" id="adm-global-search" placeholder="Cari pesanan, pelanggan, atau nama kue...">';
  html += '</form>';
  html += '</div>';

  html += '<div class="topbar-right">';
  html += '<button type="button" class="icon-btn" id="adm-btn-install" title="Install Aplikasi Admin di HP" style="' + (window.__cilaAdminInstallPrompt ? 'display:inline-flex;' : 'display:none;') + '">' + icon('phone', 17) + '</button>';
  html += '<button type="button" class="icon-btn" id="adm-btn-refresh" title="Refresh Data">' + icon('refresh', 17) + '</button>';
  html += '<button type="button" class="icon-btn" id="adm-btn-qris-bell" title="Pesanan Menunggu Verifikasi QRIS">' + icon('bell', 18) + '<span class="cart-badge hidden" id="adm-bell-badge">0</span></button>';
  html += '<button type="button" class="icon-btn" id="adm-btn-quick-settings" title="Pengaturan Toko">' + icon('settings', 18) + '</button>';
  html += '<div class="topbar-profile">';
  html += '<img src="' + esc(store.logoPath) + '" alt="Admin">';
  html += '<div class="topbar-profile-text"><div class="topbar-profile-name">Halo, ' + esc(uname) + '</div><div class="topbar-profile-role">Pemilik Toko</div></div>';
  html += '</div>';
  html += '</div>';
  html += '</header>';

  // MAIN VIEW CONTENT
  html += '<main class="admin-content" id="adm-tab-content"></main>';
  html += '</div>';
  html += '</div>';

  container.innerHTML = html;

  // Bind Sidebar Mobile Drawer
  var sidebar = document.getElementById('adm-sidebar');
  var overlay = document.getElementById('adm-sidebar-overlay');
  function closeDrawer() {
    if (sidebar) sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('open');
  }
  document.getElementById('adm-btn-drawer').addEventListener('click', function () {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('open');
  });
  overlay.addEventListener('click', closeDrawer);

  function switchTab(nextTab, forceRefresh) {
    adminState.tab = nextTab;
    var navBtns = document.querySelectorAll('#adm-sidebar-nav .sidebar-nav-btn');
    for (var k = 0; k < navBtns.length; k++) {
      navBtns[k].classList.toggle('active', navBtns[k].getAttribute('data-tab') === nextTab);
    }
    closeDrawer();
    renderActiveAdminTab(Boolean(forceRefresh), onSettingsUpdated, switchTab);
  }

  var sideBtns = document.querySelectorAll('#adm-sidebar-nav .sidebar-nav-btn');
  for (var i = 0; i < sideBtns.length; i++) {
    sideBtns[i].addEventListener('click', function (ev) {
      switchTab(ev.currentTarget.getAttribute('data-tab'), false);
    });
  }

  // Global Quick Search
  document.getElementById('adm-global-search-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var q = document.getElementById('adm-global-search').value.trim();
    if (!q) return;
    if (q.toUpperCase().indexOf('PRD-') === 0) {
      adminState.prodQuery.search = q;
      adminState.prodQuery.page = 1;
      switchTab('produk', false);
    } else {
      adminState.orderQuery.search = q;
      adminState.orderQuery.page = 1;
      switchTab('pesanan', false);
    }
  });

  document.getElementById('adm-btn-logout').addEventListener('click', function () {
    setAdminSession('', '');
    invalidateCache('admin:');
    showToast('Anda telah keluar dari Portal Admin.', '');
    renderAdminPage(container, navigate, onSettingsUpdated);
  });

  var admInstallBtn = document.getElementById('adm-btn-install');
  if (admInstallBtn) {
    admInstallBtn.addEventListener('click', async function () {
      var promptEv = window.__cilaAdminInstallPrompt;
      if (!promptEv) return;
      promptEv.prompt();
      await promptEv.userChoice;
      window.__cilaAdminInstallPrompt = null;
      admInstallBtn.style.display = 'none';
    });
  }

  document.getElementById('adm-btn-refresh').addEventListener('click', function () {
    invalidateCache('admin:');
    invalidateCache('products:');
    invalidateCache('init');
    syncSidebarCounters(true);
    renderActiveAdminTab(true, onSettingsUpdated, switchTab);
    showToast('Menyegarkan data terbaru dari Google Sheets...', '');
  });

  document.getElementById('adm-btn-qris-bell').addEventListener('click', function () {
    adminState.orderQuery.paymentStatus = 'Menunggu Verifikasi';
    adminState.orderQuery.status = 'Semua';
    adminState.orderQuery.page = 1;
    switchTab('pesanan', false);
  });

  document.getElementById('adm-btn-quick-settings').addEventListener('click', function () {
    switchTab('pengaturan', false);
  });

  syncSidebarCounters(false);
  renderActiveAdminTab(false, onSettingsUpdated, switchTab);
}

function getTimeGreeting() {
  var hr = new Date().getHours();
  if (hr < 11) return 'Selamat Pagi';
  if (hr < 15) return 'Selamat Siang';
  if (hr < 19) return 'Selamat Sore';
  return 'Selamat Malam';
}

function buildSidebarBtn(key, ico, label, badgeId) {
  var active = adminState.tab === key ? ' active' : '';
  var badgeHtml = badgeId ? ('<span class="sidebar-nav-badge hidden" id="' + badgeId + '">0</span>') : '';
  return '<button type="button" class="sidebar-nav-btn' + active + '" data-tab="' + key + '">' +
    icon(ico, 17) +
    '<span class="sidebar-nav-label">' + esc(label) + '</span>' +
    badgeHtml +
    '<span class="sidebar-nav-chev">' + icon('chevronRight', 14) + '</span>' +
    '</button>';
}

function renderAdminLogin(container, navigate, onSettingsUpdated) {
  var store = getStoreInfo();
  var html = '<div class="admin-login-screen">';
  html += '<div class="admin-login-card">';
  html += '<div class="admin-login-banner">';
  html += '<img src="' + esc(store.logoPath) + '" alt="Logo ' + esc(store.namaToko) + '">';
  html += '<h1>' + esc(store.namaToko) + '</h1>';
  html += '<p>Portal Manajemen Admin &bull; Terpisah dari Halaman Toko</p>';
  html += '</div>';
  html += '<div class="admin-login-body">';
  html += '<form id="adm-login-form">';
  html += '<div class="form-group"><label class="form-label" for="adm-user">Username Admin</label><input type="text" id="adm-user" class="form-input" placeholder="admin" required autocomplete="username"></div>';
  html += '<div class="form-group"><label class="form-label" for="adm-pass">Password</label><input type="password" id="adm-pass" class="form-input" placeholder="Masukkan password admin" required autocomplete="current-password"></div>';
  html += '<button type="submit" class="btn btn-cocoa btn-block" id="adm-login-btn">' + icon('shield', 16) + ' Masuk ke Dashboard Admin</button>';
  html += '</form>';
  html += '<a href="/" class="admin-back-store">' + icon('arrowLeft', 15) + ' Kembali ke Halaman Toko Pembeli</a>';
  html += '</div>';
  html += '</div></div>';

  container.innerHTML = html;

  document.getElementById('adm-login-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var btn = document.getElementById('adm-login-btn');
    btn.disabled = true;
    btn.textContent = 'Memverifikasi...';
    try {
      var res = await apiRequest('adminLogin', {
        username: document.getElementById('adm-user').value.trim(),
        password: document.getElementById('adm-pass').value
      });
      setAdminSession(res.token, res.username);
      showToast('Selamat datang kembali, ' + res.username + '!', 'success');
      renderAdminPage(container, navigate, onSettingsUpdated);
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.innerHTML = icon('shield', 16) + ' Masuk ke Dashboard Admin';
    }
  });
}

async function syncSidebarCounters(forceRefresh) {
  try {
    var d = await apiCached('admin:dashboard', 'adminGetDashboard', {}, forceRefresh);
    adminState.dashboardData = d;
    updateChromeCounters(d);
  } catch (err) {
    // Abaikan jika gagal sementara
  }
}

function updateChromeCounters(d) {
  if (!d) return;
  var ordBadge = document.getElementById('adm-badge-orders');
  if (ordBadge) {
    ordBadge.textContent = String(d.pesananAktif || 0);
    ordBadge.classList.toggle('hidden', !d.pesananAktif);
  }
  var bellBadge = document.getElementById('adm-bell-badge');
  if (bellBadge) {
    bellBadge.textContent = String(d.butuhVerifikasiQris || 0);
    bellBadge.classList.toggle('hidden', !d.butuhVerifikasiQris);
  }
  var greetSub = document.getElementById('adm-sidebar-greet-sub');
  if (greetSub) {
    greetSub.textContent = 'Ada ' + (d.pesananAktif || 0) + ' pesanan aktif & ' + (d.butuhVerifikasiQris || 0) + ' bukti QRIS perlu dicek.';
  }
}

function renderActiveAdminTab(forceRefresh, onSettingsUpdated, switchTab) {
  var content = document.getElementById('adm-tab-content');
  if (!content) return;
  if (adminState.tab === 'dashboard') {
    renderAdminDashboardOverview(content, forceRefresh, switchTab);
  } else if (adminState.tab === 'produk') {
    renderAdminProductsTab(content, forceRefresh);
  } else if (adminState.tab === 'pesanan') {
    renderAdminOrdersTab(content, forceRefresh);
  } else if (adminState.tab === 'ukuran') {
    renderAdminSizesTab(content, forceRefresh, onSettingsUpdated);
  } else if (adminState.tab === 'zona') {
    renderAdminZonesTab(content, forceRefresh, onSettingsUpdated);
  } else if (adminState.tab === 'pengaturan') {
    renderAdminSettingsTab(content, forceRefresh, onSettingsUpdated);
  } else {
    adminState.tab = 'dashboard';
    renderAdminDashboardOverview(content, forceRefresh, switchTab);
  }
}

/* ============================================================================
 * MENU 1: DASHBOARD OVERVIEW (Ala BakeryFlow Pro — 100% Data Riil Google Sheets)
 * ============================================================================ */
async function renderAdminDashboardOverview(content, forceRefresh, switchTab) {
  content.innerHTML = '<div class="card" style="text-align:center;padding:42px;">Memuat ringkasan Dashboard dari Google Sheets...</div>';

  try {
    var d = await apiCached('admin:dashboard', 'adminGetDashboard', {}, forceRefresh);
    adminState.dashboardData = d;
    updateChromeCounters(d);

    var revSeries = Array.isArray(d.revenueSeries) ? d.revenueSeries : [];
    var recentOrders = Array.isArray(d.recentOrders) ? d.recentOrders : [];
    var schedule = Array.isArray(d.upcomingSchedule) ? d.upcomingSchedule : [];
    var topProds = Array.isArray(d.topProducts) ? d.topProducts : [];
    var lowStock = Array.isArray(d.lowStockProducts) ? d.lowStockProducts : [];
    var ch = d.channelBreakdown || { pickup: 0, delivery: 0, custom: 0 };
    var today = d.todaySummary || {
      inProgress: d.pesananAktif || 0,
      customPending: d.customBaru || 0,
      pendingQris: d.butuhVerifikasiQris || 0,
      todayRevenue: 0,
      completedTotal: 0
    };

    var h = '';

    // ROW 1: 4 KPI CARDS (Grid 2 col di HP, 4 col di PC)
    h += '<div class="metrics-grid">';
    h += buildKpiCard('Total Pendapatan', formatRupiah(d.totalOmzetLunas), 'Transaksi lunas tercatat', 'cash', 'pink', false);
    h += buildKpiCard('Total Pesanan', String(d.totalPesananReguler || 0), (d.pesananAktif || 0) + ' pesanan aktif', 'bag', 'rose', false);
    h += buildKpiCard('Sedang Diproses', String(d.sedangDiproses !== undefined ? d.sedangDiproses : (d.pesananAktif || 0)), (d.butuhVerifikasiQris || 0) + ' menunggu cek QRIS', 'cake', 'gold', true);
    h += buildKpiCard('Rating & Ulasan', String((d.avgRating || 5) + ' / 5.0'), (d.totalReviews || 0) + ' ulasan aktif', 'star', 'cocoa', false);
    h += '</div>';

    // ROW 2: REVENUE CHART + RECENT ORDERS + PRODUCTION SCHEDULE
    h += '<div class="dash-bento-mid">';

    // 2A. Grafik Pendapatan (7 Hari Terakhir)
    h += '<div class="dash-card">';
    h += '<div class="dash-card-head"><span class="dash-card-title">Ringkasan Pendapatan</span><span class="badge badge-pink">7 Hari Terakhir</span></div>';
    h += '<div class="chart-wrap">' + buildRevenueChartSvg(revSeries) + '</div>';
    h += '</div>';

    // 2B. Pesanan Terbaru
    h += '<div class="dash-card">';
    h += '<div class="dash-card-head"><span class="dash-card-title">Pesanan Terbaru</span><button type="button" class="dash-link-btn" id="dash-view-all-orders">Lihat Semua</button></div>';
    h += '<div class="dash-list">';
    if (recentOrders.length === 0) {
      h += '<div class="form-hint" style="padding:18px 0;text-align:center;">Belum ada pesanan reguler masuk.</div>';
    } else {
      for (var r = 0; r < Math.min(4, recentOrders.length); r++) {
        var ro = recentOrders[r];
        var firstItem = (ro.items && ro.items.length > 0) ? ro.items[0].nama : 'Pesanan Kue';
        h += '<div class="dash-list-row clickable" data-dash-order="' + r + '">';
        h += '<div class="author-avatar" style="width:36px;height:36px;font-size:12px;">' + icon('cake', 16) + '</div>';
        h += '<div class="dash-row-main">';
        h += '<div class="dash-row-title cell-mono" style="font-size:12px;">' + esc(ro.orderId) + '</div>';
        h += '<div class="dash-row-sub">' + esc(ro.namaPelanggan) + ' &bull; ' + esc(firstItem) + '</div>';
        h += '</div>';
        h += '<span class="badge ' + statusBadgeClass(ro.statusPesanan) + '">' + esc(ro.statusPesanan) + '</span>';
        h += '</div>';
      }
    }
    h += '</div></div>';

    // 2C. Jadwal Produksi & Pengiriman
    h += '<div class="dash-card">';
    h += '<div class="dash-card-head"><span class="dash-card-title">Jadwal Produksi &amp; Kirim</span><button type="button" class="dash-link-btn" id="dash-view-schedule">Kelola</button></div>';
    if (schedule.length === 0) {
      h += '<div class="form-hint" style="padding:18px 0;text-align:center;">Tidak ada antrean jadwal produksi aktif.</div>';
    } else {
      h += '<div class="schedule-list">';
      for (var sc = 0; sc < Math.min(4, schedule.length); sc++) {
        var si = schedule[sc];
        h += '<div class="schedule-item">';
        h += '<div style="min-width:0;flex:1;">';
        h += '<div class="cell-mono" style="font-size:11px;color:var(--pink-600);">' + esc(si.jadwal || '-') + '</div>';
        h += '<div class="dash-row-title">' + esc(si.title) + '</div>';
        h += '<div class="dash-row-sub">' + esc(si.subtitle) + '</div>';
        h += '</div>';
        h += '<span class="badge ' + statusBadgeClass(si.status) + '">' + esc(si.status) + '</span>';
        h += '</div>';
      }
      h += '</div>';
    }
    h += '</div>';
    h += '</div>';

    // ROW 3: TOP PRODUCTS + LOW STOCK + PICKUP/DELIVERY DONUT + TODAY'S HIGHLIGHTS
    h += '<div class="dash-bento-bottom">';

    // 3A. Produk Terlaris
    h += '<div class="dash-card">';
    h += '<div class="dash-card-head"><span class="dash-card-title">Produk Terlaris</span><button type="button" class="dash-link-btn" id="dash-view-prods">Semua</button></div>';
    h += '<div class="dash-list">';
    if (topProds.length === 0) {
      h += '<div class="form-hint" style="padding:14px 0;text-align:center;">Belum ada produk aktif.</div>';
    } else {
      for (var tp = 0; tp < topProds.length; tp++) {
        var pr = topProds[tp];
        h += '<div class="dash-list-row">';
        h += '<img src="' + esc(pr.fotoUrl || getPlaceholderImg()) + '" alt="' + esc(pr.nama) + '" class="thumb-sm" style="width:36px;height:36px;" onerror="this.src=\'' + esc(getPlaceholderImg()) + '\'">';
        h += '<div class="dash-row-main"><div class="dash-row-title">' + esc(pr.nama) + '</div><div class="dash-row-sub">' + (pr.soldQty > 0 ? (pr.soldQty + ' terjual') : ('Stok ' + pr.stok)) + '</div></div>';
        h += '<div style="font-weight:800;font-size:12.5px;white-space:nowrap;">' + esc(formatRupiah(pr.harga)) + '</div>';
        h += '</div>';
      }
    }
    h += '</div></div>';

    // 3B. Pantauan Stok Produk
    h += '<div class="dash-card">';
    h += '<div class="dash-card-head"><span class="dash-card-title">Pantauan Stok</span><span class="badge badge-warning">Stok Terendah</span></div>';
    h += '<div class="dash-list">';
    if (lowStock.length === 0) {
      h += '<div class="form-hint" style="padding:14px 0;text-align:center;">Belum ada data produk.</div>';
    } else {
      for (var ls = 0; ls < lowStock.length; ls++) {
        var lp = lowStock[ls];
        var stLbl = lp.stok <= 0 ? 'Habis' : (lp.stok <= 5 ? 'Menipis' : 'Aman');
        var stCls = lp.stok <= 0 ? 'badge-danger' : (lp.stok <= 5 ? 'badge-warning' : 'badge-success');
        h += '<div class="dash-list-row clickable" data-dash-stock="1">';
        h += '<div class="dash-row-main"><div class="dash-row-title">' + esc(lp.nama) + '</div><div class="dash-row-sub">Sisa ' + lp.stok + ' pcs &bull; ' + esc(lp.kategori) + '</div></div>';
        h += '<span class="badge ' + stCls + '">' + stLbl + '</span>';
        h += '</div>';
      }
    }
    h += '</div></div>';

    // 3C. Donut Chart Pick Up vs Delivery vs Custom
    h += '<div class="dash-card">';
    h += '<div class="dash-card-head"><span class="dash-card-title">Pick Up &amp; Delivery</span></div>';
    h += buildChannelDonutHtml(ch);
    h += '</div>';

    // 3D. Kartu Pink Ringkasan Hari Ini (Today's Highlights)
    h += '<div class="highlights-card">';
    h += '<div>';
    h += '<div class="highlights-title"><span>Ringkasan Hari Ini</span>' + icon('cake', 20) + '</div>';
    h += '<div class="highlights-list">';
    h += buildHighlightRow((today.inProgress || 0) + ' pesanan aktif diproses');
    h += buildHighlightRow((today.pendingQris || 0) + ' bukti QRIS perlu dicek');
    h += buildHighlightRow('Rating toko: ' + (d.avgRating || 5) + ' / 5.0 (' + (d.totalReviews || 0) + ' ulasan)');
    h += buildHighlightRow('Omzet hari ini: ' + formatRupiah(today.todayRevenue || 0));
    h += '</div>';
    h += '</div>';
    h += '<button type="button" class="btn btn-white btn-block btn-sm" id="dash-btn-manage-orders">Kelola Pesanan ' + icon('arrowRight', 15) + '</button>';
    h += '</div>';

    h += '</div>';
    content.innerHTML = h;

    // Bind Dashboard Shortcuts
    document.getElementById('dash-view-all-orders').addEventListener('click', function () { switchTab('pesanan', false); });
    document.getElementById('dash-view-schedule').addEventListener('click', function () { switchTab('pesanan', false); });
    document.getElementById('dash-view-prods').addEventListener('click', function () { switchTab('produk', false); });
    document.getElementById('dash-btn-manage-orders').addEventListener('click', function () { switchTab('pesanan', false); });

    var stockRows = content.querySelectorAll('[data-dash-stock]');
    for (var sr = 0; sr < stockRows.length; sr++) {
      stockRows[sr].addEventListener('click', function () { switchTab('produk', false); });
    }

    var recRows = content.querySelectorAll('[data-dash-order]');
    for (var rr = 0; rr < recRows.length; rr++) {
      recRows[rr].addEventListener('click', function (ev) {
        var idx = parseInt(ev.currentTarget.getAttribute('data-dash-order'), 10);
        if (recentOrders[idx]) {
          openOrderUpdateModal(recentOrders[idx], function () {
            invalidateCache('admin:');
            renderAdminDashboardOverview(content, true, switchTab);
          });
        }
      });
    }
  } catch (err) {
    content.innerHTML = '<div class="notice-box">Gagal memuat Dashboard: ' + esc(err.message) + '</div>';
  }
}

function buildKpiCard(label, value, sub, ico, colorCls, mutedSub) {
  var h = '<div class="metric-card">';
  h += '<div class="metric-info">';
  h += '<div class="metric-label">' + esc(label) + '</div>';
  h += '<div class="metric-value">' + esc(value) + '</div>';
  h += '<div class="metric-sub' + (mutedSub ? ' muted' : '') + '">' + esc(sub) + '</div>';
  h += '</div>';
  h += '<div class="metric-circle ' + colorCls + '">' + icon(ico, 22) + '</div>';
  h += '</div>';
  return h;
}

function buildHighlightRow(text) {
  return '<div class="highlight-line"><span class="highlight-check">' + icon('check', 12) + '</span><span>' + esc(text) + '</span></div>';
}

function buildRevenueChartSvg(series) {
  if (!series || series.length === 0) {
    return '<div class="form-hint" style="text-align:center;padding:28px 0;">Data grafik 7 hari akan tampil setelah <code>code.gs</code> diperbarui &amp; transaksi lunas tercatat.</div>';
  }
  var w = 360;
  var h = 165;
  var padL = 12;
  var padR = 12;
  var padT = 18;
  var padB = 28;
  var innerW = w - padL - padR;
  var innerH = h - padT - padB;

  var maxVal = 0;
  for (var i = 0; i < series.length; i++) {
    if ((Number(series[i].total) || 0) > maxVal) maxVal = Number(series[i].total) || 0;
  }
  var scaleMax = maxVal > 0 ? maxVal * 1.15 : 100000;

  var pts = [];
  for (var j = 0; j < series.length; j++) {
    var x = padL + (series.length === 1 ? innerW / 2 : (j * innerW) / (series.length - 1));
    var val = Number(series[j].total) || 0;
    var y = padT + innerH - (val / scaleMax) * innerH;
    pts.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, label: series[j].label, val: val });
  }

  var linePath = 'M ' + pts[0].x + ' ' + pts[0].y;
  for (var k = 1; k < pts.length; k++) {
    linePath += ' L ' + pts[k].x + ' ' + pts[k].y;
  }
  var areaPath = linePath + ' L ' + pts[pts.length - 1].x + ' ' + (padT + innerH) + ' L ' + pts[0].x + ' ' + (padT + innerH) + ' Z';

  var svg = '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg">';
  svg += '<defs><linearGradient id="cilaRevGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E05280" stop-opacity="0.32"/><stop offset="100%" stop-color="#E05280" stop-opacity="0.02"/></linearGradient></defs>';
  svg += '<line x1="' + padL + '" y1="' + (padT + innerH) + '" x2="' + (w - padR) + '" y2="' + (padT + innerH) + '" stroke="#FADCE6" stroke-width="1"/>';
  svg += '<line x1="' + padL + '" y1="' + (padT + innerH / 2) + '" x2="' + (w - padR) + '" y2="' + (padT + innerH / 2) + '" stroke="#FCEAF0" stroke-dasharray="3 3" stroke-width="1"/>';
  svg += '<path d="' + areaPath + '" fill="url(#cilaRevGrad)"/>';
  svg += '<path d="' + linePath + '" fill="none" stroke="#E05280" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';

  for (var m = 0; m < pts.length; m++) {
    svg += '<circle cx="' + pts[m].x + '" cy="' + pts[m].y + '" r="4" fill="#FFFFFF" stroke="#E05280" stroke-width="2.2"><title>' + esc(pts[m].label + ': ' + formatRupiah(pts[m].val)) + '</title></circle>';
    svg += '<text x="' + pts[m].x + '" y="' + (h - 8) + '" text-anchor="middle" fill="#7A4E52" font-size="9.5" font-weight="600">' + esc(pts[m].label) + '</text>';
  }
  svg += '</svg>';
  return svg;
}

function buildChannelDonutHtml(ch) {
  var p = Number(ch.pickup) || 0;
  var d = Number(ch.delivery) || 0;
  var total = p + d;
  var r = 40;
  var circ = 2 * Math.PI * r;

  var pLen = total > 0 ? (p / total) * circ : 0;
  var dLen = total > 0 ? (d / total) * circ : 0;

  var svg = '<svg width="110" height="110" viewBox="0 0 110 110">';
  svg += '<circle cx="55" cy="55" r="' + r + '" fill="none" stroke="#FCE7EE" stroke-width="15"/>';
  if (total > 0) {
    svg += '<circle cx="55" cy="55" r="' + r + '" fill="none" stroke="#E05280" stroke-width="15" stroke-dasharray="' + pLen + ' ' + circ + '" transform="rotate(-90 55 55)"/>';
    svg += '<circle cx="55" cy="55" r="' + r + '" fill="none" stroke="#EAB354" stroke-width="15" stroke-dasharray="' + dLen + ' ' + circ + '" stroke-dashoffset="' + (-pLen) + '" transform="rotate(-90 55 55)"/>';
  }
  svg += '<text x="55" y="52" text-anchor="middle" fill="#4A1C24" font-size="16" font-weight="800">' + total + '</text>';
  svg += '<text x="55" y="66" text-anchor="middle" fill="#7A4E52" font-size="9.5" font-weight="600">Total</text>';
  svg += '</svg>';

  var h = '<div class="donut-wrap">' + svg;
  h += '<div class="donut-legend">';
  h += '<div class="legend-item"><span class="legend-dot" style="background:#E05280;"></span><div><strong>Pick Up</strong><div class="dash-row-sub">' + p + ' pesanan</div></div></div>';
  h += '<div class="legend-item"><span class="legend-dot" style="background:#EAB354;"></span><div><strong>Delivery</strong><div class="dash-row-sub">' + d + ' pesanan</div></div></div>';
  h += '</div></div>';
  return h;
}

/* ============================================================================
 * MENU 2: CRUD PRODUK & STOK (Search & Pagination Backend + Foto Drive + Varian)
 * ============================================================================ */
async function renderAdminProductsTab(content, forceRefresh) {
  var html = '<div class="admin-page-head"><div><h1 class="admin-page-title">Produk &amp; Stok</h1><p class="admin-page-sub">Tambah, edit harga/ukuran, atur stok, dan unggah foto kue ke Google Drive.</p></div>';
  html += '<button type="button" class="btn btn-pink btn-sm" id="adm-btn-add-prod">' + icon('plus', 16) + ' Tambah Produk Baru</button></div>';
  html += '<div class="toolbar"><div class="search-box"><span class="search-ico">' + icon('search', 16) + '</span><input type="search" id="adm-prod-search" value="' + esc(adminState.prodQuery.search) + '" placeholder="Cari ID atau nama produk..."></div></div>';
  html += '<div id="adm-prod-table-slot"><div class="card" style="text-align:center;padding:28px;">Memuat produk...</div></div>';
  content.innerHTML = html;

  document.getElementById('adm-btn-add-prod').addEventListener('click', function () {
    openProductModal(null, function () {
      invalidateCache('admin:');
      invalidateCache('products:');
      invalidateCache('init');
      syncSidebarCounters(true);
      loadAdminProductsList(true);
    });
  });

  var timer = null;
  document.getElementById('adm-prod-search').addEventListener('input', function (ev) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      adminState.prodQuery.search = ev.target.value.trim();
      adminState.prodQuery.page = 1;
      loadAdminProductsList(false);
    }, 340);
  });

  loadAdminProductsList(forceRefresh);
}

async function loadAdminProductsList(forceRefresh) {
  var slot = document.getElementById('adm-prod-table-slot');
  if (!slot) return;
  try {
    var payload = Object.assign({}, adminState.prodQuery, { token: state.adminToken });
    var cacheKey = 'admin:products:' + JSON.stringify(adminState.prodQuery);
    var data = await apiCached(cacheKey, 'getProducts', payload, forceRefresh);
    var items = data.items || [];

    if (items.length === 0) {
      slot.innerHTML = '<div class="empty-state"><h3>Belum Ada Produk</h3><p>Klik "Tambah Produk Baru" untuk mulai mengisi katalog Cila Cakeland.</p></div>';
      return;
    }

    var h = '<div class="table-wrap"><table class="data-table"><thead><tr>';
    h += '<th>Foto</th><th>Produk</th><th>Kategori &amp; Tipe</th><th>Harga &amp; Stok</th><th>Status</th><th>Aksi</th>';
    h += '</tr></thead><tbody>';

    for (var i = 0; i < items.length; i++) {
      var p = items[i];
      var vars = Array.isArray(p.varianUkuran) ? p.varianUkuran : [];
      var priceDisplay = vars.length > 0 ? ('Mulai ' + formatRupiah(p.harga)) : formatRupiah(p.harga);
      var varInfo = vars.length > 0 ? (' &bull; ' + vars.length + ' ukuran') : '';
      h += '<tr>';
      h += '<td><img src="' + esc(p.fotoUrl || getPlaceholderImg()) + '" alt="' + esc(p.nama) + '" class="thumb-sm" onerror="this.src=\'' + esc(getPlaceholderImg()) + '\'"></td>';
      h += '<td><div style="font-weight:700;">' + esc(p.nama) + '</div><span class="cell-mono cell-sub">' + esc(p.id) + (p.unggulan ? ' &bull; Unggulan' : '') + '</span></td>';
      h += '<td><div>' + esc(p.kategori) + '</div><span class="cell-sub">' + esc(p.tipe) + '</span></td>';
      h += '<td><div style="font-weight:700;">' + esc(priceDisplay) + '</div><span class="cell-sub">Stok: ' + p.stok + varInfo + '</span></td>';
      h += '<td><span class="badge ' + statusBadgeClass(p.status) + '">' + esc(p.status) + '</span></td>';
      h += '<td><div class="action-btns">';
      h += '<button type="button" class="mini-btn" data-edit-prod="' + i + '">' + icon('edit', 14) + ' Edit</button>';
      h += '<button type="button" class="mini-btn danger" data-del-prod="' + esc(p.id) + '" data-del-name="' + esc(p.nama) + '">' + icon('trash', 14) + '</button>';
      h += '</div></td>';
      h += '</tr>';
    }
    h += '</tbody></table></div>';
    h += buildPaginationHtml(data.page, data.totalPages, data.total, 'adm-prod');
    slot.innerHTML = h;

    bindPagination('adm-prod', data.page, data.totalPages, function (nextPage) {
      adminState.prodQuery.page = nextPage;
      loadAdminProductsList(false);
    });

    var editBtns = slot.querySelectorAll('[data-edit-prod]');
    for (var e = 0; e < editBtns.length; e++) {
      editBtns[e].addEventListener('click', function (ev) {
        var idx = parseInt(ev.currentTarget.getAttribute('data-edit-prod'), 10);
        openProductModal(items[idx], function () {
          invalidateCache('admin:');
          invalidateCache('products:');
          invalidateCache('init');
          syncSidebarCounters(true);
          loadAdminProductsList(true);
        });
      });
    }

    var delBtns = slot.querySelectorAll('[data-del-prod]');
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener('click', async function (ev) {
        var pid = ev.currentTarget.getAttribute('data-del-prod');
        var pname = ev.currentTarget.getAttribute('data-del-name');
        if (!confirm('Hapus produk "' + pname + '" (' + pid + ') secara permanen?')) return;
        try {
          await apiRequest('adminDeleteProduct', { id: pid });
          invalidateCache('admin:');
          invalidateCache('products:');
          invalidateCache('init');
          showToast('Produk berhasil dihapus.', 'success');
          syncSidebarCounters(true);
          loadAdminProductsList(true);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  } catch (err) {
    slot.innerHTML = '<div class="notice-box">Gagal memuat produk: ' + esc(err.message) + '</div>';
  }
}

function openProductModal(product, onSaved) {
  var root = document.getElementById('dialog-modal-root');
  var isEdit = Boolean(product && product.id);
  var p = product || { id: '', nama: '', kategori: 'Birthday Cake', deskripsi: '', harga: '', stok: 10, tipe: 'Ready Stock', fotoUrl: '', unggulan: false, status: 'Aktif', varianUkuran: [] };
  var fotoBase64 = '';
  var variants = Array.isArray(p.varianUkuran) ? p.varianUkuran.map(function (v) { return { ukuran: v.ukuran || '', harga: v.harga || '' }; }) : [];

  var html = '<div class="modal-backdrop" id="prod-modal-bg"><div class="dialog-modal">';
  html += '<div class="receipt-modal-head"><span class="receipt-modal-title">' + (isEdit ? ('Edit Produk (' + esc(p.id) + ')') : 'Tambah Produk Baru') + '</span><button type="button" class="modal-close-btn" id="btn-close-pmod">' + icon('close', 20) + '</button></div>';
  html += '<form id="prod-modal-form"><div class="dialog-body">';
  html += '<div class="form-grid">';
  html += '<div class="form-group full"><label class="form-label">Nama Produk *</label><input type="text" id="pm-nama" class="form-input" value="' + esc(p.nama) + '" required></div>';
  html += '<div class="form-group"><label class="form-label">Kategori *</label><input type="text" id="pm-kat" class="form-input" value="' + esc(p.kategori) + '" placeholder="Birthday Cake, Cupcake, Bento Cake..." required></div>';
  html += '<div class="form-group"><label class="form-label">Tipe Ketersediaan</label><select id="pm-tipe" class="form-select"><option value="Ready Stock"' + (p.tipe === 'Ready Stock' ? ' selected' : '') + '>Ready Stock</option><option value="Pre-Order"' + (p.tipe === 'Pre-Order' ? ' selected' : '') + '>Pre-Order</option></select></div>';
  html += '<div class="form-group"><label class="form-label">Harga Dasar (Rp) *</label><input type="number" id="pm-harga" class="form-input" value="' + esc(p.harga) + '" min="0" required><span class="form-hint">Otomatis mengikuti harga terendah jika pakai ukuran khusus</span></div>';
  html += '<div class="form-group"><label class="form-label">Stok *</label><input type="number" id="pm-stok" class="form-input" value="' + esc(p.stok) + '" min="0" required></div>';
  html += '<div class="form-group full"><div class="admin-variant-box">';
  html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">';
  html += '<div><div class="form-label" style="margin:0;">Pilihan Ukuran Khusus Produk (Opsional)</div><span class="form-hint">Kosongkan bila produk memakai Master Ukuran di Tab Ukuran &amp; Harga.</span></div>';
  html += '<button type="button" class="mini-btn primary" id="pm-add-variant">' + icon('plus', 13) + ' Tambah Ukuran</button>';
  html += '</div>';
  html += '<div id="pm-variants-list"></div>';
  html += '</div></div>';
  html += '<div class="form-group"><label class="form-label">Status</label><select id="pm-status" class="form-select"><option value="Aktif"' + (p.status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option value="Nonaktif"' + (p.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>';
  html += '<div class="form-group" style="justify-content:center;"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:700;cursor:pointer;margin-top:20px;"><input type="checkbox" id="pm-unggulan"' + (p.unggulan ? ' checked' : '') + '> Tampilkan di Home Page</label></div>';
  html += '<div class="form-group full"><label class="form-label">Deskripsi Singkat</label><textarea id="pm-desc" class="form-textarea">' + esc(p.deskripsi) + '</textarea></div>';
  html += '<div class="form-group full">';
  html += '<label class="form-label" for="pm-file">Foto Produk (Otomatis Disimpan ke Google Drive)</label>';
  html += '<label class="upload-drop" for="pm-file">' + icon('upload', 20) + '<span style="font-size:13px;font-weight:700;color:var(--cocoa-900);">' + (p.fotoUrl ? 'Klik untuk Ganti Foto Produk' : 'Klik untuk Pilih Foto Produk') + '</span><span class="form-hint" id="pm-file-status">Format JPG/PNG/WebP — otomatis dikompres &amp; disimpan ke folder Google Drive</span></label>';
  html += '<input type="file" id="pm-file" accept="image/*" class="sr-only">';
  html += '<img id="pm-preview" class="upload-preview' + (p.fotoUrl ? '' : ' hidden') + '" src="' + esc(p.fotoUrl || '') + '" alt="Preview Foto">';
  html += '</div>';
  html += '</div></div>';
  html += '<div class="dialog-foot"><button type="button" class="btn btn-outline btn-sm" id="btn-cancel-pmod">Batal</button><button type="submit" class="btn btn-cocoa btn-sm" id="btn-save-pmod">' + icon('check', 15) + ' Simpan Produk</button></div>';
  html += '</form></div></div>';

  root.innerHTML = html;

  function renderVariantRows() {
    var slot = document.getElementById('pm-variants-list');
    if (!slot) return;
    if (variants.length === 0) {
      slot.innerHTML = '<div class="form-hint" style="padding:4px 0;">Belum ada varian ukuran khusus pada produk ini.</div>';
      return;
    }
    var vh = '';
    for (var i = 0; i < variants.length; i++) {
      vh += '<div class="admin-variant-row">';
      vh += '<input type="text" class="form-input pm-var-uk" data-vidx="' + i + '" value="' + esc(variants[i].ukuran) + '" placeholder="Ukuran (mis. 14 cm / 2 Tingkat)" required>';
      vh += '<input type="number" class="form-input pm-var-hg" data-vidx="' + i + '" value="' + esc(variants[i].harga) + '" placeholder="Harga (Rp)" min="0" required>';
      vh += '<button type="button" class="mini-btn danger pm-var-del" data-vidx="' + i + '" title="Hapus ukuran">' + icon('trash', 13) + '</button>';
      vh += '</div>';
    }
    slot.innerHTML = vh;

    var ukInputs = slot.querySelectorAll('.pm-var-uk');
    for (var u = 0; u < ukInputs.length; u++) {
      ukInputs[u].addEventListener('input', function (ev) {
        variants[parseInt(ev.currentTarget.getAttribute('data-vidx'), 10)].ukuran = ev.currentTarget.value;
      });
    }
    var hgInputs = slot.querySelectorAll('.pm-var-hg');
    for (var g = 0; g < hgInputs.length; g++) {
      hgInputs[g].addEventListener('input', function (ev) {
        variants[parseInt(ev.currentTarget.getAttribute('data-vidx'), 10)].harga = ev.currentTarget.value;
        syncLowestPrice();
      });
    }
    var delBtns = slot.querySelectorAll('.pm-var-del');
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener('click', function (ev) {
        variants.splice(parseInt(ev.currentTarget.getAttribute('data-vidx'), 10), 1);
        renderVariantRows();
        syncLowestPrice();
      });
    }
  }

  function syncLowestPrice() {
    var nums = [];
    for (var i = 0; i < variants.length; i++) {
      var n = Number(variants[i].harga);
      if (variants[i].harga !== '' && !isNaN(n) && n >= 0) nums.push(n);
    }
    if (nums.length > 0) {
      document.getElementById('pm-harga').value = String(Math.min.apply(null, nums));
    }
  }

  renderVariantRows();

  document.getElementById('pm-add-variant').addEventListener('click', function () {
    variants.push({ ukuran: '', harga: document.getElementById('pm-harga').value || '' });
    renderVariantRows();
  });

  var closeFn = function () { root.innerHTML = ''; };
  document.getElementById('btn-close-pmod').addEventListener('click', closeFn);
  document.getElementById('btn-cancel-pmod').addEventListener('click', closeFn);
  document.getElementById('prod-modal-bg').addEventListener('click', function (ev) {
    if (ev.target.id === 'prod-modal-bg') closeFn();
  });

  document.getElementById('pm-file').addEventListener('change', async function (ev) {
    var f = ev.target.files[0];
    if (!f) return;
    var statusEl = document.getElementById('pm-file-status');
    if (statusEl) statusEl.textContent = 'Mengompres foto sebelum unggah ke Google Drive...';
    try {
      fotoBase64 = await compressImageFile(f, 900, 0.8);
      var prev = document.getElementById('pm-preview');
      prev.src = fotoBase64;
      prev.classList.remove('hidden');
      if (statusEl) statusEl.textContent = 'Foto baru siap disimpan ke Google Drive (' + f.name + ').';
      showToast('Foto produk siap disimpan ke Google Drive.', 'success');
    } catch (err) {
      if (statusEl) statusEl.textContent = 'Gagal memproses foto: ' + err.message;
      showToast(err.message, 'error');
    }
  });

  document.getElementById('prod-modal-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var cleanVariants = [];
    for (var v = 0; v < variants.length; v++) {
      var uk = String(variants[v].ukuran || '').trim();
      var hg = Number(variants[v].harga);
      if (uk && !isNaN(hg) && hg >= 0) {
        cleanVariants.push({ ukuran: uk, harga: hg });
      }
    }

    var btn = document.getElementById('btn-save-pmod');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    try {
      await apiRequest('adminSaveProduct', {
        id: p.id,
        nama: document.getElementById('pm-nama').value.trim(),
        kategori: document.getElementById('pm-kat').value.trim(),
        tipe: document.getElementById('pm-tipe').value,
        harga: Number(document.getElementById('pm-harga').value),
        stok: parseInt(document.getElementById('pm-stok').value, 10) || 0,
        status: document.getElementById('pm-status').value,
        unggulan: document.getElementById('pm-unggulan').checked,
        deskripsi: document.getElementById('pm-desc').value.trim(),
        fotoUrl: p.fotoUrl,
        fotoBase64: fotoBase64,
        varianUkuran: cleanVariants
      });
      showToast('Produk berhasil disimpan!', 'success');
      closeFn();
      onSaved();
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.innerHTML = icon('check', 15) + ' Simpan Produk';
    }
  });
}

/* ============================================================================
 * MENU 3: PESANAN REGULER (Verifikasi QRIS, Ubah Status, Struk, Chat WA)
 * ============================================================================ */
async function renderAdminOrdersTab(content, forceRefresh) {
  var q = adminState.orderQuery;
  var html = '<div class="admin-page-head"><div><h1 class="admin-page-title">Pesanan Masuk</h1><p class="admin-page-sub">Kelola pesanan produk &amp; rincian custom per kue, verifikasi bukti QRIS, dan cetak struk pelanggan.</p></div></div>';
  html += '<div class="toolbar">';
  html += '<div class="search-box"><span class="search-ico">' + icon('search', 16) + '</span><input type="search" id="adm-ord-search" value="' + esc(q.search) + '" placeholder="Cari No. Order, Struk, Nama, WA..."></div>';
  html += '<div style="display:flex;gap:8px;flex-wrap:wrap;">';
  html += '<select id="adm-ord-status" class="form-select" style="width:auto;padding:8px 12px;font-size:13px;">';
  ['Semua', 'Menunggu Konfirmasi', 'Diproses', 'Siap Diambil', 'Dikirim', 'Selesai', 'Dibatalkan'].forEach(function (st) {
    html += '<option value="' + st + '"' + (q.status === st ? ' selected' : '') + '>Status: ' + st + '</option>';
  });
  html += '</select>';
  html += '<select id="adm-ord-pay" class="form-select" style="width:auto;padding:8px 12px;font-size:13px;">';
  ['Semua', 'Menunggu Verifikasi', 'Belum Bayar', 'Lunas'].forEach(function (ps) {
    html += '<option value="' + ps + '"' + (q.paymentStatus === ps ? ' selected' : '') + '>Bayar: ' + ps + '</option>';
  });
  html += '</select>';
  html += '</div></div>';
  html += '<div id="adm-ord-table-slot"><div class="card" style="text-align:center;padding:28px;">Memuat pesanan...</div></div>';
  content.innerHTML = html;

  var timer = null;
  document.getElementById('adm-ord-search').addEventListener('input', function (ev) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      q.search = ev.target.value.trim();
      q.page = 1;
      loadAdminOrdersList(false);
    }, 340);
  });
  document.getElementById('adm-ord-status').addEventListener('change', function (ev) {
    q.status = ev.target.value;
    q.page = 1;
    loadAdminOrdersList(false);
  });
  document.getElementById('adm-ord-pay').addEventListener('change', function (ev) {
    q.paymentStatus = ev.target.value;
    q.page = 1;
    loadAdminOrdersList(false);
  });

  loadAdminOrdersList(forceRefresh);
}

async function loadAdminOrdersList(forceRefresh) {
  var slot = document.getElementById('adm-ord-table-slot');
  if (!slot) return;
  try {
    var cacheKey = 'admin:orders:' + JSON.stringify(adminState.orderQuery);
    var data = await apiCached(cacheKey, 'adminGetOrders', adminState.orderQuery, forceRefresh);
    var items = data.items || [];

    if (items.length === 0) {
      slot.innerHTML = '<div class="empty-state"><h3>Belum Ada Pesanan Reguler</h3><p>Pesanan baru dari pelanggan akan muncul otomatis di tabel ini.</p></div>';
      return;
    }

    var h = '<div class="table-wrap"><table class="data-table"><thead><tr>';
    h += '<th>Order &amp; Waktu</th><th>Pelanggan</th><th>Pengiriman</th><th>Total &amp; Pembayaran</th><th>Status</th><th>Aksi</th>';
    h += '</tr></thead><tbody>';

    for (var i = 0; i < items.length; i++) {
      var o = items[i];
      var customPreview = '';
      var hasRefPhoto = false;
      if (Array.isArray(o.items)) {
        for (var k = 0; k < o.items.length; k++) {
          if (o.items[k].fotoReferensiUrl) hasRefPhoto = true;
        }
        var firstIt = o.items[0];
        if (firstIt) {
          customPreview = firstIt.qty + 'x ' + firstIt.nama + (o.items.length > 1 ? (' +' + (o.items.length - 1) + ' item') : '');
        }
      }
      h += '<tr>';
      h += '<td><div class="cell-mono">' + esc(o.orderId) + '</div><span class="cell-mono cell-sub">' + esc(o.noStruk) + '</span><span class="cell-sub">' + esc(formatDateIndo(o.tanggalWaktu)) + '</span></td>';
      h += '<td><div style="font-weight:700;">' + esc(o.namaPelanggan) + '</div><span class="cell-sub">' + esc(o.noWA) + '</span>' + (customPreview ? ('<span class="cell-sub" style="color:var(--cocoa-700);">' + esc(customPreview) + '</span>') : '') + (hasRefPhoto ? '<span class="badge badge-pink" style="margin-top:3px;">Ada Foto Custom</span>' : '') + '</td>';
      h += '<td><div><strong>' + esc(o.metodePengiriman) + '</strong>' + (o.metodePengiriman === 'Delivery' ? (' • ' + esc(o.namaZona)) : '') + '</div><span class="cell-sub">Jadwal: ' + esc(o.jadwalAmbilKirim) + '</span></td>';
      h += '<td><div style="font-weight:800;">' + esc(formatRupiah(o.totalBayar)) + '</div><span class="badge ' + statusBadgeClass(o.statusBayar) + '" style="margin-top:4px;">' + esc(o.metodeBayar) + ': ' + esc(o.statusBayar) + '</span>';
      if (o.buktiBayarUrl) {
        h += '<div style="margin-top:4px;"><a href="' + esc(o.buktiBayarUrl) + '" target="_blank" rel="noopener" style="color:var(--pink-600);font-weight:700;font-size:12px;">Lihat Bukti QRIS</a></div>';
      }
      h += '</td>';
      h += '<td><span class="badge ' + statusBadgeClass(o.statusPesanan) + '">' + esc(o.statusPesanan) + '</span></td>';
      h += '<td><div class="action-btns">';
      h += '<button type="button" class="mini-btn primary" data-edit-ord="' + i + '">' + icon('edit', 13) + ' Proses</button>';
      h += '<button type="button" class="mini-btn" data-struk-ord="' + i + '">' + icon('receipt', 13) + ' Struk</button>';
      h += '<a class="mini-btn success" target="_blank" rel="noopener" href="' + esc(formatWaLink(o.noWA, 'Halo Kak ' + o.namaPelanggan + ', update pesanan ' + o.orderId + ' di Cila Cakeland: Status saat ini *' + o.statusPesanan + '*.')) + '">' + icon('whatsapp', 13) + ' WA</a>';
      h += '</div></td>';
      h += '</tr>';
    }
    h += '</tbody></table></div>';
    h += buildPaginationHtml(data.page, data.totalPages, data.total, 'adm-ord');
    slot.innerHTML = h;

    bindPagination('adm-ord', data.page, data.totalPages, function (nextPage) {
      adminState.orderQuery.page = nextPage;
      loadAdminOrdersList(false);
    });

    var editBtns = slot.querySelectorAll('[data-edit-ord]');
    for (var e = 0; e < editBtns.length; e++) {
      editBtns[e].addEventListener('click', function (ev) {
        var idx = parseInt(ev.currentTarget.getAttribute('data-edit-ord'), 10);
        openOrderUpdateModal(items[idx], function () {
          invalidateCache('admin:');
          invalidateCache('products:');
          syncSidebarCounters(true);
          loadAdminOrdersList(true);
        });
      });
    }

    var strukBtns = slot.querySelectorAll('[data-struk-ord]');
    for (var s = 0; s < strukBtns.length; s++) {
      strukBtns[s].addEventListener('click', function (ev) {
        var idx = parseInt(ev.currentTarget.getAttribute('data-struk-ord'), 10);
        openReceiptModal(items[idx], { sendToCustomer: true });
      });
    }
  } catch (err) {
    slot.innerHTML = '<div class="notice-box">Gagal memuat pesanan: ' + esc(err.message) + '</div>';
  }
}

function openOrderUpdateModal(order, onSaved) {
  var root = document.getElementById('dialog-modal-root');
  var itemsList = '';
  var refPhotosHtml = '';
  for (var i = 0; i < order.items.length; i++) {
    var it = order.items[i];
    itemsList += '<div style="margin-top:4px;"><strong>' + it.qty + 'x ' + esc(it.nama) + '</strong> (' + esc(formatRupiah(it.harga)) + ')';
    if (it.subdetail) {
      itemsList += '<div style="font-size:12px;color:var(--cocoa-600);padding-left:10px;">&bull; ' + esc(it.subdetail) + '</div>';
    }
    itemsList += '</div>';
    if (it.fotoReferensiUrl) {
      refPhotosHtml += '<div style="margin-bottom:10px;"><div class="form-label" style="margin-bottom:4px;">Foto Referensi Custom — ' + esc(it.nama) + '</div>';
      refPhotosHtml += '<a href="' + esc(it.fotoReferensiUrl) + '" target="_blank" rel="noopener"><img src="' + esc(it.fotoReferensiUrl) + '" class="upload-preview" alt="Foto Referensi Custom"></a></div>';
    }
  }

  var html = '<div class="modal-backdrop" id="ord-mod-bg"><div class="dialog-modal">';
  html += '<div class="receipt-modal-head"><span class="receipt-modal-title">Proses Pesanan ' + esc(order.orderId) + '</span><button type="button" class="modal-close-btn" id="btn-close-omod">' + icon('close', 20) + '</button></div>';
  html += '<form id="ord-mod-form"><div class="dialog-body">';
  html += '<div class="notice-box" style="margin-bottom:14px;">';
  html += '<strong>' + esc(order.namaPelanggan) + '</strong> (' + esc(order.noWA) + ')<br>';
  html += '<strong>Pengiriman:</strong> ' + esc(order.metodePengiriman) + ' — ' + esc(order.alamatPengiriman) + '<br>';
  html += '<strong>Item &amp; Rincian Custom:</strong>' + itemsList;
  html += '<div style="margin-top:6px;"><strong>Total:</strong> ' + esc(formatRupiah(order.totalBayar)) + ' (' + esc(order.metodeBayar) + ')</div>';
  if (order.catatan) html += '<div><strong>Catatan:</strong> ' + esc(order.catatan) + '</div>';
  html += '</div>';

  if (refPhotosHtml) {
    html += '<div style="margin-bottom:14px;">' + refPhotosHtml + '</div>';
  }

  if (order.buktiBayarUrl) {
    html += '<div style="margin-bottom:14px;"><label class="form-label">Bukti Transfer QRIS</label><a href="' + esc(order.buktiBayarUrl) + '" target="_blank" rel="noopener"><img src="' + esc(order.buktiBayarUrl) + '" class="upload-preview" alt="Bukti Bayar QRIS"></a></div>';
  }

  html += '<div class="form-grid">';
  html += '<div class="form-group"><label class="form-label">Status Pesanan</label><select id="om-status" class="form-select">';
  ['Menunggu Konfirmasi', 'Diproses', 'Siap Diambil', 'Dikirim', 'Selesai', 'Dibatalkan'].forEach(function (st) {
    html += '<option value="' + st + '"' + (order.statusPesanan === st ? ' selected' : '') + '>' + st + '</option>';
  });
  html += '</select></div>';
  html += '<div class="form-group"><label class="form-label">Status Pembayaran</label><select id="om-pay" class="form-select">';
  ['Belum Bayar', 'Menunggu Verifikasi', 'Lunas'].forEach(function (ps) {
    html += '<option value="' + ps + '"' + (order.statusBayar === ps ? ' selected' : '') + '>' + ps + '</option>';
  });
  html += '</select></div>';
  html += '<div class="form-group"><label class="form-label">Nominal Dibayar (Rp)</label><input type="number" id="om-paid" class="form-input" value="' + esc(order.jumlahBayar || order.totalBayar) + '" min="0"><span class="form-hint">Untuk hitung kembalian COD di struk</span></div>';
  html += '<div class="form-group"><label class="form-label">Dilayani Oleh (Struk)</label><input type="text" id="om-staff" class="form-input" value="' + esc(order.dilayaniOleh) + '"></div>';
  html += '</div></div>';
  html += '<div class="dialog-foot"><button type="button" class="btn btn-outline btn-sm" id="btn-cancel-omod">Tutup</button><button type="submit" class="btn btn-cocoa btn-sm" id="btn-save-omod">' + icon('check', 15) + ' Simpan Perubahan</button></div>';
  html += '</form></div></div>';

  root.innerHTML = html;
  var closeFn = function () { root.innerHTML = ''; };
  document.getElementById('btn-close-omod').addEventListener('click', closeFn);
  document.getElementById('btn-cancel-omod').addEventListener('click', closeFn);

  document.getElementById('ord-mod-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var btn = document.getElementById('btn-save-omod');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    try {
      await apiRequest('adminUpdateOrder', {
        orderId: order.orderId,
        statusPesanan: document.getElementById('om-status').value,
        statusBayar: document.getElementById('om-pay').value,
        jumlahBayar: Number(document.getElementById('om-paid').value) || 0,
        dilayaniOleh: document.getElementById('om-staff').value.trim()
      });
      showToast('Status pesanan berhasil diperbarui!', 'success');
      closeFn();
      onSaved();
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.innerHTML = icon('check', 15) + ' Simpan Perubahan';
    }
  });
}

/* ============================================================================
 * MENU 4: CUSTOM CAKE (Tetapkan Harga Final Admin, Status, Struk, WA Penawaran)
 * ============================================================================ */
async function renderAdminCustomTab(content, forceRefresh) {
  var q = adminState.customQuery;
  var html = '<div class="admin-page-head"><div><h1 class="admin-page-title">Request Custom Cake</h1><p class="admin-page-sub">Tinjau foto referensi desain, tentukan harga final, terbitkan struk, dan kirim penawaran via WA.</p></div></div>';
  html += '<div class="toolbar">';
  html += '<div class="search-box"><span class="search-ico">' + icon('search', 16) + '</span><input type="search" id="adm-cst-search" value="' + esc(q.search) + '" placeholder="Cari ID Custom, Nama, WA, Tema..."></div>';
  html += '<select id="adm-cst-status" class="form-select" style="width:auto;padding:8px 12px;font-size:13px;">';
  ['Semua', 'Menunggu Penawaran', 'Menunggu Pembayaran', 'Diproses', 'Siap Diambil', 'Dikirim', 'Selesai', 'Dibatalkan'].forEach(function (st) {
    html += '<option value="' + st + '"' + (q.status === st ? ' selected' : '') + '>Status: ' + st + '</option>';
  });
  html += '</select></div>';
  html += '<div id="adm-cst-table-slot"><div class="card" style="text-align:center;padding:28px;">Memuat request custom cake...</div></div>';
  content.innerHTML = html;

  var timer = null;
  document.getElementById('adm-cst-search').addEventListener('input', function (ev) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      q.search = ev.target.value.trim();
      q.page = 1;
      loadAdminCustomList(false);
    }, 340);
  });
  document.getElementById('adm-cst-status').addEventListener('change', function (ev) {
    q.status = ev.target.value;
    q.page = 1;
    loadAdminCustomList(false);
  });

  loadAdminCustomList(forceRefresh);
}

async function loadAdminCustomList(forceRefresh) {
  var slot = document.getElementById('adm-cst-table-slot');
  if (!slot) return;
  try {
    var cacheKey = 'admin:custom:' + JSON.stringify(adminState.customQuery);
    var data = await apiCached(cacheKey, 'adminGetCustomOrders', adminState.customQuery, forceRefresh);
    var items = data.items || [];

    if (items.length === 0) {
      slot.innerHTML = '<div class="empty-state"><h3>Belum Ada Request Custom Cake</h3><p>Permintaan kue custom dari pelanggan akan masuk ke sini.</p></div>';
      return;
    }

    var h = '<div class="table-wrap"><table class="data-table"><thead><tr>';
    h += '<th>ID &amp; Jadwal</th><th>Pelanggan</th><th>Detail Custom Cake</th><th>Estimasi / Final</th><th>Status</th><th>Aksi</th>';
    h += '</tr></thead><tbody>';

    for (var i = 0; i < items.length; i++) {
      var c = items[i];
      var finalVal = Number(c.hargaFinalAdmin) > 0 ? formatRupiah(c.hargaFinalAdmin) : 'Belum ditetapkan';
      var isianText = (c.isianKrim && c.isianKrim !== '-') ? (', ' + c.isianKrim) : '';
      var isianRowHtml = (c.isianKrim && c.isianKrim !== '-') ? ('<span class="cell-sub">' + esc(c.isianKrim) + '</span>') : '';
      var waMsg = 'Halo Kak ' + c.namaPelanggan + ', terkait *Request Custom Cake* ' + c.customId + ' di Cila Cakeland:\n' +
        '• Spesifikasi: ' + c.ukuranKue + ', ' + c.rasaBase + isianText + '\n' +
        '• Harga Final: *' + (Number(c.hargaFinalAdmin) > 0 ? formatRupiah(c.hargaFinalAdmin) : formatRupiah(c.estimasiHargaDasar)) + '*\n' +
        (c.catatanAdmin ? ('• Catatan: ' + c.catatanAdmin + '\n') : '') +
        'Silakan konfirmasi jika setuju agar segera kami proses ya Kak!';

      h += '<tr>';
      h += '<td><div class="cell-mono">' + esc(c.customId) + '</div>' + (c.noStruk ? ('<span class="cell-mono cell-sub">' + esc(c.noStruk) + '</span>') : '') + '<span class="cell-sub">Tgl butuh: ' + esc(c.jadwalDibutuhkan) + '</span></td>';
      h += '<td><div style="font-weight:700;">' + esc(c.namaPelanggan) + '</div><span class="cell-sub">' + esc(c.noWA) + ' &bull; ' + esc(c.metodePengiriman) + '</span></td>';
      h += '<td><div><strong>' + esc(c.ukuranKue) + '</strong> &bull; ' + esc(c.rasaBase) + '</div>' + isianRowHtml + '<span class="cell-sub">Tema: ' + esc(c.temaTulisan) + '</span>';
      if (c.fotoReferensiUrl) {
        h += '<div style="margin-top:4px;"><a href="' + esc(c.fotoReferensiUrl) + '" target="_blank" rel="noopener" style="color:var(--pink-600);font-weight:700;font-size:12px;">Lihat Foto Referensi</a></div>';
      }
      h += '</td>';
      h += '<td><span class="cell-sub">Est: ' + esc(formatRupiah(c.estimasiHargaDasar)) + '</span><div style="font-weight:800;color:var(--cocoa-900);">Final: ' + esc(finalVal) + '</div>';
      h += '<span class="badge ' + statusBadgeClass(c.statusBayar) + '" style="margin-top:4px;">' + esc(c.statusBayar) + '</span></td>';
      h += '<td><span class="badge ' + statusBadgeClass(c.statusCustom) + '">' + esc(c.statusCustom) + '</span></td>';
      h += '<td><div class="action-btns">';
      h += '<button type="button" class="mini-btn primary" data-edit-cst="' + i + '">' + icon('edit', 13) + ' Atur Harga</button>';
      h += '<button type="button" class="mini-btn" data-struk-cst="' + i + '">' + icon('receipt', 13) + ' Struk</button>';
      h += '<a class="mini-btn success" target="_blank" rel="noopener" href="' + esc(formatWaLink(c.noWA, waMsg)) + '">' + icon('whatsapp', 13) + ' WA</a>';
      h += '</div></td>';
      h += '</tr>';
    }
    h += '</tbody></table></div>';
    h += buildPaginationHtml(data.page, data.totalPages, data.total, 'adm-cst');
    slot.innerHTML = h;

    bindPagination('adm-cst', data.page, data.totalPages, function (nextPage) {
      adminState.customQuery.page = nextPage;
      loadAdminCustomList(false);
    });

    var editBtns = slot.querySelectorAll('[data-edit-cst]');
    for (var e = 0; e < editBtns.length; e++) {
      editBtns[e].addEventListener('click', function (ev) {
        var idx = parseInt(ev.currentTarget.getAttribute('data-edit-cst'), 10);
        openCustomUpdateModal(items[idx], function () {
          invalidateCache('admin:');
          syncSidebarCounters(true);
          loadAdminCustomList(true);
        });
      });
    }

    var strukBtns = slot.querySelectorAll('[data-struk-cst]');
    for (var s = 0; s < strukBtns.length; s++) {
      strukBtns[s].addEventListener('click', function (ev) {
        var idx = parseInt(ev.currentTarget.getAttribute('data-struk-cst'), 10);
        openReceiptModal(items[idx], { sendToCustomer: true });
      });
    }
  } catch (err) {
    slot.innerHTML = '<div class="notice-box">Gagal memuat data custom cake: ' + esc(err.message) + '</div>';
  }
}

function openCustomUpdateModal(c, onSaved) {
  var root = document.getElementById('dialog-modal-root');
  var modalIsian = (c.isianKrim && c.isianKrim !== '-') ? (' • ' + esc(c.isianKrim)) : '';
  var html = '<div class="modal-backdrop" id="cst-mod-bg"><div class="dialog-modal">';
  html += '<div class="receipt-modal-head"><span class="receipt-modal-title">Atur Harga &amp; Status ' + esc(c.customId) + '</span><button type="button" class="modal-close-btn" id="btn-close-cmod">' + icon('close', 20) + '</button></div>';
  html += '<form id="cst-mod-form"><div class="dialog-body">';
  html += '<div class="notice-box" style="margin-bottom:14px;">';
  html += '<strong>' + esc(c.namaPelanggan) + '</strong> (' + esc(c.noWA) + ')<br>';
  html += '<strong>Spesifikasi:</strong> ' + esc(c.ukuranKue) + ' • ' + esc(c.rasaBase) + modalIsian + '<br>';
  html += '<strong>Tema/Tulisan:</strong> ' + esc(c.temaTulisan) + '<br>';
  html += '<strong>Estimasi Harga Dasar (termasuk ongkir ' + esc(formatRupiah(c.ongkir)) + '):</strong> ' + esc(formatRupiah(c.estimasiHargaDasar));
  html += '</div>';

  if (c.fotoReferensiUrl) {
    html += '<div style="margin-bottom:12px;"><label class="form-label">Foto Referensi Desain</label><a href="' + esc(c.fotoReferensiUrl) + '" target="_blank" rel="noopener"><img src="' + esc(c.fotoReferensiUrl) + '" class="upload-preview" alt="Referensi Desain"></a></div>';
  }
  if (c.buktiBayarUrl) {
    html += '<div style="margin-bottom:12px;"><label class="form-label">Bukti Transfer QRIS Pembeli</label><a href="' + esc(c.buktiBayarUrl) + '" target="_blank" rel="noopener"><img src="' + esc(c.buktiBayarUrl) + '" class="upload-preview" alt="Bukti QRIS"></a></div>';
  }

  html += '<div class="form-grid">';
  html += '<div class="form-group"><label class="form-label">Harga Final Admin (Rp) *</label><input type="number" id="cm-harga" class="form-input" value="' + esc(c.hargaFinalAdmin || c.estimasiHargaDasar) + '" min="0" required><span class="form-hint">Sudah termasuk ongkir ' + esc(formatRupiah(c.ongkir)) + '</span></div>';
  html += '<div class="form-group"><label class="form-label">Metode Bayar</label><select id="cm-metode" class="form-select"><option value="QRIS"' + (c.metodeBayar === 'QRIS' ? ' selected' : '') + '>QRIS</option><option value="COD"' + (c.metodeBayar === 'COD' ? ' selected' : '') + '>COD</option></select></div>';
  html += '<div class="form-group"><label class="form-label">Status Custom Cake</label><select id="cm-status" class="form-select">';
  ['Menunggu Penawaran', 'Menunggu Pembayaran', 'Diproses', 'Siap Diambil', 'Dikirim', 'Selesai', 'Dibatalkan'].forEach(function (st) {
    html += '<option value="' + st + '"' + (c.statusCustom === st ? ' selected' : '') + '>' + st + '</option>';
  });
  html += '</select></div>';
  html += '<div class="form-group"><label class="form-label">Status Pembayaran</label><select id="cm-pay" class="form-select">';
  ['Menunggu Penawaran', 'Belum Bayar', 'Menunggu Verifikasi', 'Lunas'].forEach(function (ps) {
    html += '<option value="' + ps + '"' + (c.statusBayar === ps ? ' selected' : '') + '>' + ps + '</option>';
  });
  html += '</select></div>';
  html += '<div class="form-group full"><label class="form-label">Catatan / Rincian Penyesuaian Harga</label><textarea id="cm-catatan" class="form-textarea" placeholder="Contoh: Tambahan pita & topper nama +Rp 25.000">' + esc(c.catatanAdmin) + '</textarea></div>';
  html += '</div></div>';
  html += '<div class="dialog-foot"><button type="button" class="btn btn-outline btn-sm" id="btn-cancel-cmod">Tutup</button><button type="submit" class="btn btn-pink btn-sm" id="btn-save-cmod">' + icon('check', 15) + ' Simpan &amp; Terbitkan No. Struk</button></div>';
  html += '</form></div></div>';

  root.innerHTML = html;
  var closeFn = function () { root.innerHTML = ''; };
  document.getElementById('btn-close-cmod').addEventListener('click', closeFn);
  document.getElementById('btn-cancel-cmod').addEventListener('click', closeFn);

  document.getElementById('cst-mod-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var btn = document.getElementById('btn-save-cmod');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    try {
      await apiRequest('adminUpdateCustomOrder', {
        customId: c.customId,
        hargaFinalAdmin: Number(document.getElementById('cm-harga').value) || 0,
        metodeBayar: document.getElementById('cm-metode').value,
        statusCustom: document.getElementById('cm-status').value,
        statusBayar: document.getElementById('cm-pay').value,
        catatanAdmin: document.getElementById('cm-catatan').value.trim(),
        generateInvoice: true
      });
      showToast('Harga & status Custom Cake diperbarui!', 'success');
      closeFn();
      onSaved();
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.innerHTML = icon('check', 15) + ' Simpan &amp; Terbitkan No. Struk';
    }
  });
}

/* ============================================================================
 * MENU 4: MASTER UKURAN, RASA BASE & TAMBAHAN OPSIONAL CHECKOUT
 * ============================================================================ */
async function renderAdminSizesTab(content, forceRefresh, onSettingsUpdated) {
  content.innerHTML = '<div class="card" style="text-align:center;padding:28px;">Memuat daftar ukuran, rasa &amp; tambahan opsional...</div>';
  try {
    var master = await apiCached('admin:master', 'adminGetMasterData', {}, forceRefresh);
    var allRefs = master.customRefs || [];
    var regularSizes = [];
    var rasaList = [];
    var addonList = [];
    var activeRegular = [];
    var activeCustom = [];
    var activeRasa = [];
    var activeAddons = [];

    for (var i = 0; i < allRefs.length; i++) {
      var refItem = allRefs[i];
      var tipeStr = String(refItem.tipe || '').trim();
      var isAct = String(refItem.status || '') === 'Aktif';
      if (tipeStr === 'UkuranProduk') {
        regularSizes.push(refItem);
        if (isAct) activeRegular.push(refItem);
      } else if (tipeStr === 'Rasa') {
        rasaList.push(refItem);
        if (isAct) activeRasa.push(refItem);
      } else if (tipeStr === 'TambahanOpsional') {
        addonList.push(refItem);
        if (isAct) activeAddons.push(refItem);
      } else if (tipeStr === 'Ukuran' && isAct) {
        activeCustom.push(refItem);
      }
    }
    state.customRefs = {
      Ukuran: activeCustom,
      Rasa: activeRasa,
      UkuranProduk: activeRegular,
      TambahanOpsional: activeAddons
    };

    function buildRefCard(title, desc, btnId, btnLabel, colNama, colHarga, list, prefix) {
      var c = '<div class="card" style="margin-bottom:20px;">';
      c += '<div class="toolbar" style="margin-bottom:14px;">';
      c += '<div><h2 class="card-title" style="margin:0;">' + esc(title) + '</h2><p class="form-hint" style="margin-top:2px;">' + desc + '</p></div>';
      c += '<button type="button" class="btn btn-pink btn-sm" id="' + btnId + '">' + icon('plus', 15) + ' ' + esc(btnLabel) + '</button>';
      c += '</div>';
      if (list.length === 0) {
        c += '<div class="empty-state" style="padding:24px 16px;"><h3>Belum Ada Data</h3><p>Klik "' + esc(btnLabel) + '" untuk menambahkan pilihan ke halaman Checkout.</p></div>';
      } else {
        c += '<div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>' + esc(colNama) + '</th><th>' + esc(colHarga) + '</th><th>Status</th><th>Aksi</th></tr></thead><tbody>';
        for (var s = 0; s < list.length; s++) {
          var sz = list[s];
          c += '<tr>';
          c += '<td class="cell-mono">' + esc(sz.id) + '</td>';
          c += '<td style="font-weight:700;">' + esc(sz.nama) + '</td>';
          c += '<td style="font-weight:800;color:var(--cocoa-900);">' + esc(formatRupiah(sz.harga)) + '</td>';
          c += '<td><span class="badge ' + statusBadgeClass(sz.status) + '">' + esc(sz.status) + '</span></td>';
          c += '<td><div class="action-btns">';
          c += '<button type="button" class="mini-btn" data-edit-' + prefix + '="' + s + '">' + icon('edit', 13) + ' Edit</button>';
          c += '<button type="button" class="mini-btn danger" data-del-size="' + esc(sz.id) + '">' + icon('trash', 13) + '</button>';
          c += '</div></td></tr>';
        }
        c += '</tbody></table></div>';
      }
      c += '</div>';
      return c;
    }

    var h = '<div class="admin-page-head"><div><h1 class="admin-page-title">Ukuran, Rasa &amp; Tambahan Opsional</h1><p class="admin-page-sub">Kelola pilihan custom per produk dan aksesoris tambahan (lilin custom, cokelat, kartu ucapan, dll.) yang tampil otomatis di Checkout.</p></div></div>';
    h += buildRefCard('1. Ukuran & Harga Kue (Checkout)', 'Tampil pada pilihan <strong>Ukuran / Diameter Kue</strong> saat pembeli meng-custom produk di Checkout.', 'adm-add-reg-size', 'Tambah Ukuran', 'Nama Ukuran / Diameter', 'Harga', regularSizes, 'regsize');
    h += buildRefCard('2. Pilihan Rasa Base Cake (Checkout)', 'Tampil pada pilihan <strong>Rasa Base Cake</strong> per item di Checkout (isi harga Rp 0 jika sudah termasuk).', 'adm-add-rasa', 'Tambah Rasa', 'Nama Rasa Base Cake', 'Biaya Tambahan', rasaList, 'rasa');
    h += buildRefCard('3. Tambahan Opsional Checkout (Lilin, Cokelat, Kartu Ucapan, dll.)', 'Tampil sebagai kotak centang <strong>Tambahan Opsional</strong> di Checkout dan langsung masuk ke perhitungan Total &amp; Struk.', 'adm-add-addon', 'Tambah Opsional', 'Nama Tambahan Opsional', 'Harga', addonList, 'addon');
    content.innerHTML = h;

    var reloadSizes = function () {
      invalidateCache('admin:master');
      invalidateCache('init');
      if (onSettingsUpdated) onSettingsUpdated();
      renderAdminSizesTab(content, true, onSettingsUpdated);
    };

    document.getElementById('adm-add-reg-size').addEventListener('click', function () {
      openCustomRefModal({ id: '', tipe: 'UkuranProduk', nama: '', harga: '', status: 'Aktif' }, reloadSizes, true);
    });
    document.getElementById('adm-add-rasa').addEventListener('click', function () {
      openCustomRefModal({ id: '', tipe: 'Rasa', nama: '', harga: 0, status: 'Aktif' }, reloadSizes, true);
    });
    document.getElementById('adm-add-addon').addEventListener('click', function () {
      openCustomRefModal({ id: '', tipe: 'TambahanOpsional', nama: '', harga: '', status: 'Aktif' }, reloadSizes, true);
    });

    var eRegBtns = content.querySelectorAll('[data-edit-regsize]');
    for (var er = 0; er < eRegBtns.length; er++) {
      eRegBtns[er].addEventListener('click', function (ev) {
        openCustomRefModal(regularSizes[parseInt(ev.currentTarget.getAttribute('data-edit-regsize'), 10)], reloadSizes, true);
      });
    }
    var eRasaBtns = content.querySelectorAll('[data-edit-rasa]');
    for (var rs = 0; rs < eRasaBtns.length; rs++) {
      eRasaBtns[rs].addEventListener('click', function (ev) {
        openCustomRefModal(rasaList[parseInt(ev.currentTarget.getAttribute('data-edit-rasa'), 10)], reloadSizes, true);
      });
    }
    var eAddonBtns = content.querySelectorAll('[data-edit-addon]');
    for (var ad = 0; ad < eAddonBtns.length; ad++) {
      eAddonBtns[ad].addEventListener('click', function (ev) {
        openCustomRefModal(addonList[parseInt(ev.currentTarget.getAttribute('data-edit-addon'), 10)], reloadSizes, true);
      });
    }
    var dBtns = content.querySelectorAll('[data-del-size]');
    for (var d = 0; d < dBtns.length; d++) {
      dBtns[d].addEventListener('click', async function (ev) {
        var sid = ev.currentTarget.getAttribute('data-del-size');
        if (!confirm('Hapus item pilihan ' + sid + '?')) return;
        try {
          await apiRequest('adminDeleteCustomRef', { id: sid });
          showToast('Pilihan berhasil dihapus.', 'success');
          reloadSizes();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  } catch (err) {
    content.innerHTML = '<div class="notice-box">Gagal memuat data ukuran &amp; tambahan: ' + esc(err.message) + '</div>';
  }
}

/* ============================================================================
 * MENU 6: ZONA ONGKIR (CRUD)
 * ============================================================================ */
async function renderAdminZonesTab(content, forceRefresh, onSettingsUpdated) {
  content.innerHTML = '<div class="card" style="text-align:center;padding:28px;">Memuat zona ongkir...</div>';
  try {
    var master = await apiCached('admin:master', 'adminGetMasterData', {}, forceRefresh);
    var zones = master.zones || [];

    var h = '<div class="admin-page-head"><div><h1 class="admin-page-title">Zona Ongkir Delivery</h1><p class="admin-page-sub">Atur wilayah pengiriman dan tarif ongkir otomatis untuk pelanggan.</p></div>';
    h += '<button type="button" class="btn btn-pink btn-sm" id="adm-add-zone">' + icon('plus', 15) + ' Tambah Zona</button></div>';
    h += '<div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Nama Zona / Wilayah</th><th>Tarif Ongkir</th><th>Estimasi</th><th>Status</th><th>Aksi</th></tr></thead><tbody>';
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      h += '<tr>';
      h += '<td class="cell-mono">' + esc(z.id) + '</td>';
      h += '<td style="font-weight:700;">' + esc(z.nama) + '</td>';
      h += '<td style="font-weight:700;">' + esc(formatRupiah(z.tarif)) + '</td>';
      h += '<td>' + esc(z.estimasi) + '</td>';
      h += '<td><span class="badge ' + statusBadgeClass(z.status) + '">' + esc(z.status) + '</span></td>';
      h += '<td><div class="action-btns">';
      h += '<button type="button" class="mini-btn" data-edit-zone="' + i + '">' + icon('edit', 13) + ' Edit</button>';
      h += '<button type="button" class="mini-btn danger" data-del-zone="' + esc(z.id) + '">' + icon('trash', 13) + '</button>';
      h += '</div></td></tr>';
    }
    h += '</tbody></table></div>';
    content.innerHTML = h;

    var reloadZones = function () {
      invalidateCache('admin:master');
      invalidateCache('init');
      if (onSettingsUpdated) onSettingsUpdated();
      renderAdminZonesTab(content, true, onSettingsUpdated);
    };

    document.getElementById('adm-add-zone').addEventListener('click', function () {
      openZoneModal(null, reloadZones);
    });
    var eBtns = content.querySelectorAll('[data-edit-zone]');
    for (var e = 0; e < eBtns.length; e++) {
      eBtns[e].addEventListener('click', function (ev) {
        openZoneModal(zones[parseInt(ev.currentTarget.getAttribute('data-edit-zone'), 10)], reloadZones);
      });
    }
    var dBtns = content.querySelectorAll('[data-del-zone]');
    for (var d = 0; d < dBtns.length; d++) {
      dBtns[d].addEventListener('click', async function (ev) {
        var zid = ev.currentTarget.getAttribute('data-del-zone');
        if (!confirm('Hapus zona ongkir ' + zid + '?')) return;
        try {
          await apiRequest('adminDeleteZone', { id: zid });
          showToast('Zona ongkir dihapus.', 'success');
          reloadZones();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  } catch (err) {
    content.innerHTML = '<div class="notice-box">Gagal memuat zona ongkir: ' + esc(err.message) + '</div>';
  }
}

function openZoneModal(zone, onSaved) {
  var root = document.getElementById('dialog-modal-root');
  var z = zone || { id: '', nama: '', tarif: 15000, estimasi: '30 - 45 menit', status: 'Aktif' };

  var html = '<div class="modal-backdrop"><div class="dialog-modal">';
  html += '<div class="receipt-modal-head"><span class="receipt-modal-title">' + (z.id ? 'Edit Zona Ongkir' : 'Tambah Zona Ongkir') + '</span><button type="button" class="modal-close-btn" id="btn-close-zm">' + icon('close', 20) + '</button></div>';
  html += '<form id="zm-form"><div class="dialog-body">';
  html += '<div class="form-group"><label class="form-label">Nama Zona / Wilayah *</label><input type="text" id="zm-nama" class="form-input" value="' + esc(z.nama) + '" required></div>';
  html += '<div class="form-grid">';
  html += '<div class="form-group"><label class="form-label">Tarif Ongkir (Rp) *</label><input type="number" id="zm-tarif" class="form-input" value="' + esc(z.tarif) + '" min="0" required></div>';
  html += '<div class="form-group"><label class="form-label">Estimasi Waktu</label><input type="text" id="zm-est" class="form-input" value="' + esc(z.estimasi) + '" placeholder="30 - 45 menit"></div>';
  html += '</div>';
  html += '<div class="form-group"><label class="form-label">Status</label><select id="zm-status" class="form-select"><option value="Aktif"' + (z.status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option value="Nonaktif"' + (z.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>';
  html += '</div><div class="dialog-foot"><button type="button" class="btn btn-outline btn-sm" id="btn-cancel-zm">Batal</button><button type="submit" class="btn btn-cocoa btn-sm">Simpan</button></div></form></div></div>';

  root.innerHTML = html;
  var closeFn = function () { root.innerHTML = ''; };
  document.getElementById('btn-close-zm').addEventListener('click', closeFn);
  document.getElementById('btn-cancel-zm').addEventListener('click', closeFn);

  document.getElementById('zm-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    try {
      await apiRequest('adminSaveZone', {
        id: z.id,
        nama: document.getElementById('zm-nama').value.trim(),
        tarif: Number(document.getElementById('zm-tarif').value),
        estimasi: document.getElementById('zm-est').value.trim(),
        status: document.getElementById('zm-status').value
      });
      showToast('Zona ongkir disimpan!', 'success');
      closeFn();
      onSaved();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

/* ============================================================================
 * MENU 7: PENGATURAN TOKO, QRIS, TESTIMONI, RASA CUSTOM & PASSWORD
 * ============================================================================ */
async function renderAdminSettingsTab(content, forceRefresh, onSettingsUpdated) {
  content.innerHTML = '<div class="card" style="text-align:center;padding:28px;">Memuat pengaturan toko...</div>';
  try {
    var master = await apiCached('admin:master', 'adminGetMasterData', {}, forceRefresh);
    var s = master.settings || {};
    var testies = master.testimonials || [];
    var refs = master.customRefs || [];
    var qrisBase64 = '';
    var heroBase64 = '';
    var aboutBase64 = '';
    var resetHero = false;
    var resetAbout = false;
    var defaultHeroSrc = (window.CILA_CONFIG && window.CILA_CONFIG.HERO_IMAGE) || '/assets/hero-cake.svg';
    var defaultAboutSrc = (window.CILA_CONFIG && window.CILA_CONFIG.ABOUT_IMAGE) || '/assets/about-cake.svg';

    var h = '<div class="admin-page-head"><div><h1 class="admin-page-title">Pengaturan &amp; Ulasan</h1><p class="admin-page-sub">Kelola profil toko, foto Home Page, gambar QRIS, moderasi ulasan pelanggan, dan keamanan akun.</p></div></div>';
    h += '<div style="display:flex;flex-direction:column;gap:20px;">';

    h += '<form class="card" id="adm-settings-form">';
    h += '<h2 class="card-title">Profil Toko, Foto Home Page &amp; QRIS</h2>';
    h += '<div class="form-grid">';
    h += '<div class="form-group"><label class="form-label">Nama Toko</label><input type="text" id="set-nama" class="form-input" value="' + esc(s.NamaToko || 'Cila Cakeland') + '"></div>';
    h += '<div class="form-group"><label class="form-label">Tagline</label><input type="text" id="set-tag" class="form-input" value="' + esc(s.Tagline || 'Delicious homemade cake') + '"></div>';
    h += '<div class="form-group"><label class="form-label">No. WhatsApp Resmi</label><input type="text" id="set-wa" class="form-input" value="' + esc(s.NoWA || '089607172329') + '"></div>';
    h += '<div class="form-group"><label class="form-label">Instagram</label><input type="text" id="set-ig" class="form-input" value="' + esc(s.Instagram || '@Cila_Cakeland') + '"></div>';
    h += '<div class="form-group"><label class="form-label">Nama Kasir Default (di Struk)</label><input type="text" id="set-kasir" class="form-input" value="' + esc(s.NamaKasirDefault || 'Admin Cila Cakeland') + '"></div>';
    h += '<div class="form-group"><label class="form-label">Jam Operasional</label><input type="text" id="set-jam" class="form-input" value="' + esc(s.JamOperasional || '') + '"></div>';
    h += '<div class="form-group full"><label class="form-label">Alamat Pick Up Toko</label><input type="text" id="set-alamat" class="form-input" value="' + esc(s.AlamatToko || '') + '"></div>';
    h += '<div class="form-group full"><label class="form-label">Catatan Kaki Struk Transaksi</label><textarea id="set-struk" class="form-textarea">' + esc(s.CatatanStruk || '') + '</textarea></div>';

    // Foto Banner Utama (Hero Home Page) — Auto-Upload 1 Langkah
    h += '<div class="form-group">';
    h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><span class="form-label" style="margin:0;">Foto Banner Utama (Hero Home Page)</span><button type="button" class="mini-btn" id="btn-reset-hero">Gunakan Bawaan</button></div>';
    h += '<label class="upload-drop" style="position:relative;">' + icon('upload', 18) + '<span style="font-size:12.5px;font-weight:700;">Klik untuk Pilih &amp; Simpan Foto Hero</span><span class="form-hint" id="set-hero-status">' + (s.HeroImageURL ? 'Foto kustom aktif di Google Drive' : 'Langsung tersimpan otomatis ke Google Drive') + '</span><input type="file" id="set-hero-file" accept="image/*" style="position:absolute;inset:0;opacity:0;cursor:pointer;"></label>';
    h += '<img id="set-hero-prev" class="upload-preview" src="' + esc(s.HeroImageURL || defaultHeroSrc) + '" alt="Preview Hero Home Page" style="max-height:170px;object-fit:cover;">';
    h += '</div>';

    // Foto Lingkaran Tentang Kami (Home Page) — Auto-Upload 1 Langkah
    h += '<div class="form-group">';
    h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><span class="form-label" style="margin:0;">Foto Tentang Kami (Lingkaran Home Page)</span><button type="button" class="mini-btn" id="btn-reset-about">Gunakan Bawaan</button></div>';
    h += '<label class="upload-drop" style="position:relative;">' + icon('upload', 18) + '<span style="font-size:12.5px;font-weight:700;">Klik untuk Pilih &amp; Simpan Foto Lingkaran</span><span class="form-hint" id="set-about-status">' + (s.AboutImageURL ? 'Foto kustom aktif di Google Drive' : 'Langsung tersimpan otomatis ke Google Drive') + '</span><input type="file" id="set-about-file" accept="image/*" style="position:absolute;inset:0;opacity:0;cursor:pointer;"></label>';
    h += '<div style="display:flex;justify-content:center;margin-top:8px;"><img id="set-about-prev" src="' + esc(s.AboutImageURL || defaultAboutSrc) + '" alt="Preview Foto Tentang Kami" style="width:155px;height:155px;border-radius:50%;object-fit:cover;border:4px solid var(--pink-200);background:var(--pink-50);"></div>';
    h += '</div>';

    h += '<div class="form-group full"><label class="form-label">Upload Gambar QRIS Statis Toko (tersimpan ke Google Drive)</label><input type="file" id="set-qris-file" accept="image/*" class="form-input">';
    h += '<img id="set-qris-prev" class="upload-preview' + (s.QrisImageURL ? '' : ' hidden') + '" src="' + esc(s.QrisImageURL || '') + '" alt="Preview QRIS Toko"></div>';
    h += '</div>';
    h += '<button type="submit" class="btn btn-cocoa btn-sm" id="btn-save-settings">' + icon('check', 15) + ' Simpan Pengaturan Toko</button>';
    h += '</form>';

    h += '<div class="card">';
    h += '<div class="toolbar" style="margin-bottom:14px;"><h2 class="card-title" style="margin:0;">Moderasi Ulasan &amp; Testimoni Pelanggan</h2>';
    h += '<button type="button" class="btn btn-pink btn-sm" id="adm-add-testi">' + icon('plus', 15) + ' Tambah Ulasan</button></div>';
    h += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Foto</th><th>Pelanggan</th><th>Rating</th><th>Ulasan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>';
    for (var t = 0; t < testies.length; t++) {
      var ti = testies[t];
      var photoCell = ti.fotoUrl
        ? ('<a href="' + esc(ti.fotoUrl) + '" target="_blank" rel="noopener"><img src="' + esc(ti.fotoUrl) + '" alt="Foto Review" class="thumb-sm"></a>')
        : '<span class="cell-sub">-</span>';
      h += '<tr><td>' + photoCell + '</td>';
      h += '<td><strong>' + esc(ti.nama) + '</strong><span class="cell-sub">' + esc(ti.label) + '</span>' + (ti.tanggal ? ('<span class="cell-sub">' + esc(formatDateIndo(ti.tanggal)) + '</span>') : '') + '</td>';
      h += '<td style="white-space:nowrap;font-weight:700;">' + ti.rating + ' / 5</td><td>' + esc(ti.ulasan) + '</td>';
      h += '<td><span class="badge ' + statusBadgeClass(ti.status) + '">' + esc(ti.status) + '</span></td>';
      h += '<td><div class="action-btns"><button type="button" class="mini-btn" data-edit-testi="' + t + '">Edit</button><button type="button" class="mini-btn danger" data-del-testi="' + esc(ti.id) + '">Hapus</button></div></td></tr>';
    }
    h += '</tbody></table></div></div>';

    h += '<form class="card" id="adm-pass-form">';
    h += '<h2 class="card-title">Keamanan Akun Admin</h2>';
    h += '<div class="form-grid">';
    h += '<div class="form-group"><label class="form-label">Username Baru (Opsional)</label><input type="text" id="pw-user" class="form-input" value="' + esc(state.adminUser || 'admin') + '"></div>';
    h += '<div class="form-group"><label class="form-label">Password Lama *</label><input type="password" id="pw-old" class="form-input" required></div>';
    h += '<div class="form-group full"><label class="form-label">Password Baru (min. 4 karakter) *</label><input type="password" id="pw-new" class="form-input" minlength="4" required></div>';
    h += '</div>';
    h += '<button type="submit" class="btn btn-outline btn-sm">' + icon('shield', 15) + ' Perbarui Password Admin</button>';
    h += '</form>';

    h += '</div>';
    content.innerHTML = h;

    var reloadAll = function () {
      invalidateCache('admin:master');
      invalidateCache('init');
      if (onSettingsUpdated) onSettingsUpdated();
      renderAdminSettingsTab(content, true, onSettingsUpdated);
    };

    document.getElementById('set-hero-file').addEventListener('change', async function (ev) {
      var f = ev.target.files[0];
      if (!f) return;
      var st = document.getElementById('set-hero-status');
      if (st) st.textContent = 'Mengompres & mengunggah ke Google Drive...';
      try {
        var b64 = await compressImageFile(f, 1200, 0.84);
        document.getElementById('set-hero-prev').src = b64;
        var saved = await apiRequest('adminSaveSettings', { heroBase64: b64, settings: {} });
        if (!saved || !saved.HeroImageURL) {
          throw new Error('Server Apps Script belum menyimpan HeroImageURL. Pastikan code.gs sudah di-deploy ke New version.');
        }
        heroBase64 = '';
        resetHero = false;
        state.settings = saved;
        invalidateCache('admin:master');
        invalidateCache('init');
        if (onSettingsUpdated) onSettingsUpdated();
        document.getElementById('set-hero-prev').src = saved.HeroImageURL;
        if (st) st.textContent = 'Tersimpan di Google Drive (' + f.name + ')';
        showToast('Foto Banner Utama (Hero) berhasil diganti!', 'success');
      } catch (err) {
        if (st) st.textContent = 'Gagal: ' + err.message;
        showToast(err.message, 'error');
      } finally {
        ev.target.value = '';
      }
    });

    document.getElementById('btn-reset-hero').addEventListener('click', async function () {
      var st = document.getElementById('set-hero-status');
      if (st) st.textContent = 'Mengembalikan foto bawaan...';
      try {
        var saved = await apiRequest('adminSaveSettings', { settings: { HeroImageURL: '' } });
        heroBase64 = '';
        resetHero = false;
        state.settings = saved || state.settings;
        invalidateCache('admin:master');
        invalidateCache('init');
        if (onSettingsUpdated) onSettingsUpdated();
        document.getElementById('set-hero-prev').src = defaultHeroSrc;
        if (st) st.textContent = 'Menggunakan ilustrasi bawaan.';
        showToast('Foto Hero dikembalikan ke bawaan.', 'success');
      } catch (err) {
        if (st) st.textContent = 'Gagal: ' + err.message;
        showToast(err.message, 'error');
      }
    });

    document.getElementById('set-about-file').addEventListener('change', async function (ev) {
      var f = ev.target.files[0];
      if (!f) return;
      var st = document.getElementById('set-about-status');
      if (st) st.textContent = 'Mengompres & mengunggah ke Google Drive...';
      try {
        var b64 = await compressImageFile(f, 1000, 0.84);
        document.getElementById('set-about-prev').src = b64;
        var saved = await apiRequest('adminSaveSettings', { aboutBase64: b64, settings: {} });
        if (!saved || !saved.AboutImageURL) {
          throw new Error('Server Apps Script belum menyimpan AboutImageURL. Pastikan code.gs sudah di-deploy ke New version.');
        }
        aboutBase64 = '';
        resetAbout = false;
        state.settings = saved;
        invalidateCache('admin:master');
        invalidateCache('init');
        if (onSettingsUpdated) onSettingsUpdated();
        document.getElementById('set-about-prev').src = saved.AboutImageURL;
        if (st) st.textContent = 'Tersimpan di Google Drive (' + f.name + ')';
        showToast('Foto Tentang Kami (Lingkaran) berhasil diganti!', 'success');
      } catch (err) {
        if (st) st.textContent = 'Gagal: ' + err.message;
        showToast(err.message, 'error');
      } finally {
        ev.target.value = '';
      }
    });

    document.getElementById('btn-reset-about').addEventListener('click', async function () {
      var st = document.getElementById('set-about-status');
      if (st) st.textContent = 'Mengembalikan foto bawaan...';
      try {
        var saved = await apiRequest('adminSaveSettings', { settings: { AboutImageURL: '' } });
        aboutBase64 = '';
        resetAbout = false;
        state.settings = saved || state.settings;
        invalidateCache('admin:master');
        invalidateCache('init');
        if (onSettingsUpdated) onSettingsUpdated();
        document.getElementById('set-about-prev').src = defaultAboutSrc;
        if (st) st.textContent = 'Menggunakan ilustrasi bawaan.';
        showToast('Foto Tentang Kami dikembalikan ke bawaan.', 'success');
      } catch (err) {
        if (st) st.textContent = 'Gagal: ' + err.message;
        showToast(err.message, 'error');
      }
    });

    document.getElementById('set-qris-file').addEventListener('change', async function (ev) {
      var f = ev.target.files[0];
      if (!f) return;
      try {
        qrisBase64 = await compressImageFile(f, 1000, 0.85);
        var prev = document.getElementById('set-qris-prev');
        prev.src = qrisBase64;
        prev.classList.remove('hidden');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('adm-settings-form').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var btn = document.getElementById('btn-save-settings');
      btn.disabled = true;
      btn.textContent = 'Menyimpan & mengunggah foto...';
      try {
        var settingsPayload = {
          NamaToko: document.getElementById('set-nama').value.trim(),
          Tagline: document.getElementById('set-tag').value.trim(),
          NoWA: document.getElementById('set-wa').value.trim(),
          Instagram: document.getElementById('set-ig').value.trim(),
          NamaKasirDefault: document.getElementById('set-kasir').value.trim(),
          JamOperasional: document.getElementById('set-jam').value.trim(),
          AlamatToko: document.getElementById('set-alamat').value.trim(),
          CatatanStruk: document.getElementById('set-struk').value.trim()
        };
        if (resetHero && !heroBase64) settingsPayload.HeroImageURL = '';
        if (resetAbout && !aboutBase64) settingsPayload.AboutImageURL = '';

        await apiRequest('adminSaveSettings', {
          qrisBase64: qrisBase64,
          heroBase64: heroBase64,
          aboutBase64: aboutBase64,
          settings: settingsPayload
        });
        showToast('Pengaturan & foto Home Page berhasil disimpan!', 'success');
        reloadAll();
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.innerHTML = icon('check', 15) + ' Simpan Pengaturan Toko';
      }
    });

    document.getElementById('adm-add-testi').addEventListener('click', function () {
      openTestiModal(null, reloadAll);
    });
    var eTesti = content.querySelectorAll('[data-edit-testi]');
    for (var et = 0; et < eTesti.length; et++) {
      eTesti[et].addEventListener('click', function (ev) {
        openTestiModal(testies[parseInt(ev.currentTarget.getAttribute('data-edit-testi'), 10)], reloadAll);
      });
    }
    var dTesti = content.querySelectorAll('[data-del-testi]');
    for (var dt = 0; dt < dTesti.length; dt++) {
      dTesti[dt].addEventListener('click', async function (ev) {
        var tid = ev.currentTarget.getAttribute('data-del-testi');
        if (!confirm('Hapus ulasan ini?')) return;
        try {
          await apiRequest('adminDeleteTestimonial', { id: tid });
          invalidateCache('reviews:');
          showToast('Ulasan dihapus.', 'success');
          reloadAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    document.getElementById('adm-pass-form').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        await apiRequest('adminChangePassword', {
          newUsername: document.getElementById('pw-user').value.trim(),
          oldPassword: document.getElementById('pw-old').value,
          newPassword: document.getElementById('pw-new').value
        });
        showToast('Password admin diperbarui! Gunakan kredensial baru pada login berikutnya.', 'success');
        document.getElementById('pw-old').value = '';
        document.getElementById('pw-new').value = '';
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  } catch (err) {
    content.innerHTML = '<div class="notice-box">Gagal memuat pengaturan: ' + esc(err.message) + '</div>';
  }
}

function openTestiModal(item, onSaved) {
  var root = document.getElementById('dialog-modal-root');
  var t = item || { id: '', nama: '', label: 'Pelanggan Setia', rating: 5, ulasan: '', status: 'Aktif', fotoUrl: '' };
  var h = '<div class="modal-backdrop"><div class="dialog-modal">';
  h += '<div class="receipt-modal-head"><span class="receipt-modal-title">' + (t.id ? 'Edit &amp; Moderasi Ulasan' : 'Tambah Ulasan') + '</span><button type="button" class="modal-close-btn" id="btn-close-tm">' + icon('close', 20) + '</button></div>';
  h += '<form id="tm-form"><div class="dialog-body">';
  if (t.fotoUrl) {
    h += '<div style="margin-bottom:14px;"><label class="form-label">Foto Ulasan Pelanggan</label><a href="' + esc(t.fotoUrl) + '" target="_blank" rel="noopener"><img src="' + esc(t.fotoUrl) + '" class="upload-preview" alt="Foto Ulasan"></a></div>';
  }
  h += '<div class="form-grid">';
  h += '<div class="form-group"><label class="form-label">Nama Pelanggan *</label><input type="text" id="tm-nama" class="form-input" value="' + esc(t.nama) + '" required></div>';
  h += '<div class="form-group"><label class="form-label">Label / Produk</label><input type="text" id="tm-label" class="form-input" value="' + esc(t.label) + '"></div>';
  h += '<div class="form-group"><label class="form-label">Rating (1-5)</label><input type="number" id="tm-rating" class="form-input" min="1" max="5" value="' + esc(t.rating) + '"></div>';
  h += '<div class="form-group"><label class="form-label">Status</label><select id="tm-status" class="form-select"><option value="Aktif"' + (t.status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option value="Nonaktif"' + (t.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>';
  h += '<div class="form-group full"><label class="form-label">Isi Ulasan *</label><textarea id="tm-ulasan" class="form-textarea" required>' + esc(t.ulasan) + '</textarea></div>';
  h += '</div></div><div class="dialog-foot"><button type="button" class="btn btn-outline btn-sm" id="btn-cancel-tm">Batal</button><button type="submit" class="btn btn-cocoa btn-sm">Simpan</button></div></form></div></div>';
  root.innerHTML = h;
  var closeFn = function () { root.innerHTML = ''; };
  document.getElementById('btn-close-tm').addEventListener('click', closeFn);
  document.getElementById('btn-cancel-tm').addEventListener('click', closeFn);
  document.getElementById('tm-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    try {
      await apiRequest('adminSaveTestimonial', {
        id: t.id,
        nama: document.getElementById('tm-nama').value.trim(),
        label: document.getElementById('tm-label').value.trim(),
        rating: parseInt(document.getElementById('tm-rating').value, 10) || 5,
        ulasan: document.getElementById('tm-ulasan').value.trim(),
        status: document.getElementById('tm-status').value,
        fotoUrl: t.fotoUrl || ''
      });
      invalidateCache('reviews:');
      showToast('Ulasan berhasil disimpan!', 'success');
      closeFn();
      onSaved();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function openCustomRefModal(item, onSaved, lockTipe) {
  var root = document.getElementById('dialog-modal-root');
  var r = item || { id: '', tipe: 'UkuranProduk', nama: '', harga: 0, status: 'Aktif' };
  var titleLabel = r.tipe === 'UkuranProduk'
    ? (r.id ? 'Edit Ukuran Produk' : 'Tambah Ukuran Produk')
    : (r.tipe === 'TambahanOpsional'
      ? (r.id ? 'Edit Tambahan Opsional' : 'Tambah Tambahan Opsional')
      : (r.id ? 'Edit Rasa Base Cake' : 'Tambah Rasa Base Cake'));

  var placeholderName = r.tipe === 'UkuranProduk'
    ? 'Contoh: Diameter 16 cm (2 Layer)'
    : (r.tipe === 'TambahanOpsional'
      ? 'Contoh: Lilin Custom / Topping Cokelat / Kartu Ucapan'
      : 'Contoh: Chocolate Fudge / Red Velvet');

  var h = '<div class="modal-backdrop"><div class="dialog-modal">';
  h += '<div class="receipt-modal-head"><span class="receipt-modal-title">' + esc(titleLabel) + '</span><button type="button" class="modal-close-btn" id="btn-close-rm">' + icon('close', 20) + '</button></div>';
  h += '<form id="rm-form"><div class="dialog-body">';
  h += '<div class="form-grid">';
  h += '<div class="form-group"><label class="form-label">Kategori Pilihan</label><select id="rm-tipe" class="form-select"' + (lockTipe ? ' disabled' : '') + '>';
  h += '<option value="UkuranProduk"' + (r.tipe === 'UkuranProduk' ? ' selected' : '') + '>Ukuran Produk (Checkout)</option>';
  h += '<option value="Rasa"' + (r.tipe === 'Rasa' ? ' selected' : '') + '>Rasa Base Cake (Checkout)</option>';
  h += '<option value="TambahanOpsional"' + (r.tipe === 'TambahanOpsional' ? ' selected' : '') + '>Tambahan Opsional (Checkout)</option>';
  h += '</select></div>';
  h += '<div class="form-group"><label class="form-label">Harga (Rp) *</label><input type="number" id="rm-harga" class="form-input" value="' + esc(r.harga) + '" min="0" required></div>';
  h += '<div class="form-group full"><label class="form-label">Nama Pilihan *</label><input type="text" id="rm-nama" class="form-input" value="' + esc(r.nama) + '" placeholder="' + esc(placeholderName) + '" required></div>';
  h += '<div class="form-group full"><label class="form-label">Status</label><select id="rm-status" class="form-select"><option value="Aktif"' + (r.status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option value="Nonaktif"' + (r.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>';
  h += '</div></div><div class="dialog-foot"><button type="button" class="btn btn-outline btn-sm" id="btn-cancel-rm">Batal</button><button type="submit" class="btn btn-cocoa btn-sm">Simpan</button></div></form></div></div>';
  root.innerHTML = h;
  var closeFn = function () { root.innerHTML = ''; };
  document.getElementById('btn-close-rm').addEventListener('click', closeFn);
  document.getElementById('btn-cancel-rm').addEventListener('click', closeFn);
  document.getElementById('rm-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    try {
      await apiRequest('adminSaveCustomRef', {
        id: r.id,
        tipe: lockTipe ? r.tipe : document.getElementById('rm-tipe').value,
        nama: document.getElementById('rm-nama').value.trim(),
        harga: Number(document.getElementById('rm-harga').value) || 0,
        status: document.getElementById('rm-status').value
      });
      showToast('Data berhasil disimpan!', 'success');
      closeFn();
      onSaved();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

/* ============================================================================
 * SHARED PAGINATION HELPERS
 * ============================================================================ */
function buildPaginationHtml(page, totalPages, total, prefix) {
  var h = '<div class="pagination">';
  h += '<button type="button" class="btn btn-outline btn-sm" id="' + prefix + '-prev"' + (page <= 1 ? ' disabled' : '') + '>' + icon('arrowLeft', 14) + ' Prev</button>';
  h += '<span class="page-info">Hal ' + page + ' / ' + totalPages + ' (' + total + ' data)</span>';
  h += '<button type="button" class="btn btn-outline btn-sm" id="' + prefix + '-next"' + (page >= totalPages ? ' disabled' : '') + '>Next ' + icon('arrowRight', 14) + '</button>';
  h += '</div>';
  return h;
}

function bindPagination(prefix, page, totalPages, onPage) {
  var prev = document.getElementById(prefix + '-prev');
  var next = document.getElementById(prefix + '-next');
  if (prev) prev.addEventListener('click', function () { if (page > 1) onPage(page - 1); });
  if (next) next.addEventListener('click', function () { if (page < totalPages) onPage(page + 1); });
}
