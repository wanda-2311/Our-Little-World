  var MAX_VIDEO_BYTES = 20 * 1024 * 1024;
  var TOKEN_STORAGE_KEY = 'olw_session_token';
  var memoryTokenFallback = '';

  var appState = {
    token: '',
    user: null,
    filterType: 'ALL',
    filterDate: '',
    filterAlbumId: '',
    query: '',
    shortcutDate: 'AUTO',
    todayStr: '',
    availableDates: [],
    posts: [],
    albums: [],
    activeAlbum: null,
    dailyShortcuts: [],
    featuredPost: null,
    stats: { totalAll: 0, totalPhotos: 0, totalVideos: 0, totalFavorites: 0, todayCount: 0, totalAlbums: 0 },
    offset: 0,
    limit: 12,
    hasMore: false,
    cache: {},
    photoFallbackCache: {},
    photoFallbackPending: {},
    photoFallbackQueue: [],
    photoFallbackActiveCount: 0,
    videoBlobCache: {},
    lightboxLoadSeq: 0,
    pendingUploads: [],
    processingFilesCount: 0,
    isBatchUploading: false,
    pickItemsList: [],
    pickSelectedIds: {},
    preselectedAlbumId: '',
    activeLightboxPost: null,
    deferredInstallPrompt: null,
    isIosPwaMode: false,
    activePage: 'beranda',
    galleryPageCache: {},
    galleryPage: {
      filterType: 'ALL',
      query: '',
      filterDate: '',
      posts: [],
      offset: 0,
      hasMore: false,
      totalFiltered: 0
    },
    albumModal: {
      isOpen: false,
      mode: 'ALBUM',
      albumId: '',
      album: null,
      filterType: 'ALL',
      query: '',
      filterDate: '',
      posts: [],
      offset: 0,
      hasMore: false,
      totalFiltered: 0
    }
  };

  /* =========================================================
     INISIALISASI & PENYIMPANAN TOKEN AMAN
     ========================================================= */
  function getStoredToken() {
    try {
      return window.localStorage.getItem(TOKEN_STORAGE_KEY) || memoryTokenFallback;
    } catch (e) {
      return memoryTokenFallback;
    }
  }

  function setStoredToken(token) {
    memoryTokenFallback = token || '';
    try {
      if (token) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } catch (e) {
      // Abaikan jika localStorage dibatasi sandbox
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindUploadDropZone();
    setupPwaInstallFlow();
    var savedToken = getStoredToken();
    if (!savedToken) {
      showAuthView();
      return;
    }

    appState.token = savedToken;
    google.script.run
      .withSuccessHandler(function (res) {
        if (res && res.ok && res.user) {
          enterAuthenticatedApp(savedToken, res.user);
        } else {
          setStoredToken('');
          showAuthView();
        }
      })
      .withFailureHandler(function () {
        showAuthView();
      })
      .validateSession(savedToken);
  });

  /* Tutup dropdown overflow saat klik di luar */
  document.addEventListener('click', function (ev) {
    var wrap = document.querySelector('.overflow-wrap');
    var menu = document.getElementById('overflowDropdown');
    if (wrap && menu && !menu.classList.contains('hidden')) {
      if (!wrap.contains(ev.target)) {
        menu.classList.add('hidden');
      }
    }
  });

  function showBootScreen(show) {
    var el = document.getElementById('bootScreen');
    if (show) {
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }

  function showAuthView() {
    showBootScreen(false);
    document.body.classList.remove('olw-dock-visible');
    document.getElementById('appView').classList.add('hidden');
    document.getElementById('authView').classList.remove('hidden');
  }

  function enterAuthenticatedApp(token, user) {
    appState.token = token;
    appState.user = user;
    setStoredToken(token);

    document.getElementById('navUserName').textContent = user.namaLengkap || 'Traveler';
    document.getElementById('navUserHandle').textContent = '@' + (user.username || 'user');
    document.getElementById('userAvatarBadge').textContent = String(user.namaLengkap || 'U').charAt(0).toUpperCase();

    showBootScreen(false);
    document.getElementById('authView').classList.add('hidden');
    document.getElementById('appView').classList.remove('hidden');
    document.body.classList.add('olw-dock-visible');
    navigateToPage('beranda', { skipScroll: true });

    fetchDashboardData(false);
  }

  /* =========================================================
     AUTENTIKASI: LOGIN, REGISTER, LOGOUT
     ========================================================= */
  function switchAuthTab(tabName) {
    var loginTab = document.getElementById('tabLoginBtn');
    var regTab = document.getElementById('tabRegisterBtn');
    var loginForm = document.getElementById('loginForm');
    var regForm = document.getElementById('registerForm');
    hideAuthAlert();

    if (tabName === 'register') {
      loginTab.classList.remove('active');
      regTab.classList.add('active');
      loginForm.classList.add('hidden');
      regForm.classList.remove('hidden');
    } else {
      regTab.classList.remove('active');
      loginTab.classList.add('active');
      regForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
    }
  }

  function showAuthAlert(msg) {
    var box = document.getElementById('authAlert');
    box.textContent = msg;
    box.classList.remove('hidden');
  }

  function hideAuthAlert() {
    var box = document.getElementById('authAlert');
    box.textContent = '';
    box.classList.add('hidden');
  }

  function handleLoginSubmit(ev) {
    ev.preventDefault();
    hideAuthAlert();

    var username = document.getElementById('loginUsername').value.trim();
    var password = document.getElementById('loginPassword').value;
    var btn = document.getElementById('loginSubmitBtn');

    btn.disabled = true;
    btn.querySelector('span').textContent = 'Memeriksa akun...';

    google.script.run
      .withSuccessHandler(function (res) {
        btn.disabled = false;
        btn.querySelector('span').textContent = 'Masuk ke Dunia Kita';
        if (res && res.ok) {
          document.getElementById('loginForm').reset();
          enterAuthenticatedApp(res.token, res.user);
        } else {
          showAuthAlert((res && res.message) || 'Gagal masuk. Periksa kembali data Anda.');
        }
      })
      .withFailureHandler(function (err) {
        btn.disabled = false;
        btn.querySelector('span').textContent = 'Masuk ke Dunia Kita';
        showAuthAlert('Terjadi kesalahan koneksi: ' + (err.message || err));
      })
      .loginUser({ username: username, password: password });
  }

  function handleRegisterSubmit(ev) {
    ev.preventDefault();
    hideAuthAlert();

    var namaLengkap = document.getElementById('regNama').value.trim();
    var username = document.getElementById('regUsername').value.trim();
    var password = document.getElementById('regPassword').value;
    var btn = document.getElementById('registerSubmitBtn');

    btn.disabled = true;
    btn.querySelector('span').textContent = 'Mendaftarkan...';

    google.script.run
      .withSuccessHandler(function (res) {
        btn.disabled = false;
        btn.querySelector('span').textContent = 'Buat Akun & Masuk';
        if (res && res.ok) {
          document.getElementById('registerForm').reset();
          enterAuthenticatedApp(res.token, res.user);
          showToast('Akun berhasil dibuat! Selamat datang di Our Little World.');
        } else {
          showAuthAlert((res && res.message) || 'Gagal membuat akun.');
        }
      })
      .withFailureHandler(function (err) {
        btn.disabled = false;
        btn.querySelector('span').textContent = 'Buat Akun & Masuk';
        showAuthAlert('Terjadi kesalahan koneksi: ' + (err.message || err));
      })
      .registerUser({
        namaLengkap: namaLengkap,
        username: username,
        password: password
      });
  }

  function handleLogout() {
    closeOverflowMenu();
    var tok = appState.token;
    appState.token = '';
    appState.user = null;
    appState.cache = {};
    appState.galleryPageCache = {};
    appState.posts = [];
    appState.galleryPage.posts = [];
    appState.galleryPage.offset = 0;

    var cachedVidKeys = Object.keys(appState.videoBlobCache || {});
    for (var v = 0; v < cachedVidKeys.length; v++) {
      try {
        URL.revokeObjectURL(appState.videoBlobCache[cachedVidKeys[v]]);
      } catch (e) { }
    }
    appState.videoBlobCache = {};

    setStoredToken('');
    showAuthView();

    if (tok) {
      google.script.run.logoutUser(tok);
    }
  }

  /* =========================================================
     NAVIGASI & CACHE MEMORI KLIEN
     ========================================================= */
  function toggleOverflowMenu() {
    var menu = document.getElementById('overflowDropdown');
    menu.classList.toggle('hidden');
  }

  function closeOverflowMenu() {
    document.getElementById('overflowDropdown').classList.add('hidden');
  }

  function setDesktopNavActive(pageKey) {
    var btns = document.querySelectorAll('.nav-links-desktop .nav-link-btn[data-nav-page]');
    for (var i = 0; i < btns.length; i++) {
      var key = btns[i].getAttribute('data-nav-page');
      btns[i].classList.toggle('active', key === pageKey);
    }
  }

  function setMobileDockActive(tabKey) {
    var dock = document.getElementById('mobileBottomDock');
    if (!dock) {
      return;
    }
    var items = dock.querySelectorAll('.dock-item[data-dock-tab]');
    for (var i = 0; i < items.length; i++) {
      var key = items[i].getAttribute('data-dock-tab');
      items[i].classList.toggle('active', key === tabKey);
    }
  }

  function navigateToPage(pageKey, opts) {
    var cfg = opts || {};
    if (cfg.ev && cfg.ev.preventDefault) {
      cfg.ev.preventDefault();
    }

    var allowed = { beranda: true, sorotan: true, album: true, galeri: true };
    var targetPage = allowed[pageKey] ? pageKey : 'beranda';
    appState.activePage = targetPage;

    var heroHeader = document.getElementById('sectionBeranda');
    if (heroHeader) {
      heroHeader.classList.toggle('is-subpage', targetPage !== 'beranda');
    }

    var viewEls = document.querySelectorAll('[data-page-view]');
    for (var i = 0; i < viewEls.length; i++) {
      var viewName = viewEls[i].getAttribute('data-page-view');
      viewEls[i].classList.toggle('page-view-hidden', viewName !== targetPage);
    }

    setDesktopNavActive(targetPage);
    setMobileDockActive(targetPage);
    closeOverflowMenu();

    if (appState.albumModal && appState.albumModal.isOpen) {
      closeAlbumGalleryModal();
    }

    if (targetPage === 'galeri') {
      var gp = appState.galleryPage;
      var hasExplicitFilter = (typeof cfg.filterType === 'string') || (typeof cfg.query === 'string') || (typeof cfg.filterDate === 'string');
      if (hasExplicitFilter) {
        if (typeof cfg.filterType === 'string') {
          gp.filterType = cfg.filterType || 'ALL';
        }
        if (typeof cfg.query === 'string') {
          gp.query = cfg.query;
        }
        if (typeof cfg.filterDate === 'string') {
          gp.filterDate = cfg.filterDate;
        }
        gp.offset = 0;
        syncGalleryPageInputsUI();
      }
      if (hasExplicitFilter || cfg.forceFetch || gp.posts.length === 0) {
        fetchGalleryPageData(false);
      }
    }

    if (!cfg.skipScroll) {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e) {
        window.scrollTo(0, 0);
      }
    }
  }

  function scrollToSection(sectionId, ev) {
    var map = {
      sectionBeranda: 'beranda',
      sectionPintasan: 'sorotan',
      sectionAlbum: 'album'
    };
    navigateToPage(map[sectionId] || 'beranda', { ev: ev });
  }

  function focusHeroSearch() {
    if (appState.activePage !== 'beranda') {
      navigateToPage('beranda', { skipScroll: true });
    }
    var input = document.getElementById('heroSearchInput');
    if (input) {
      input.focus();
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function buildCacheKey(offsetVal) {
    return [
      appState.filterType,
      appState.filterDate,
      appState.filterAlbumId,
      appState.query,
      appState.shortcutDate,
      offsetVal
    ].join('||');
  }

  function invalidateAllCaches() {
    appState.cache = {};
    appState.galleryPageCache = {};
  }

  function forceRefreshData() {
    invalidateAllCaches();
    appState.offset = 0;
    fetchDashboardData(false);
    if (appState.activePage === 'galeri') {
      fetchGalleryPageData(false);
    }
    showToast('Menyegarkan momen terbaru...');
  }

  function fetchDashboardData(appendMode) {
    var targetOffset = appendMode ? appState.offset : 0;
    var key = buildCacheKey(targetOffset);

    if (!appendMode && appState.cache[key]) {
      applyDashboardPayload(appState.cache[key], false);
      return;
    }

    var params = {
      query: appState.query,
      filterType: appState.filterType,
      filterDate: appState.filterDate,
      filterAlbumId: appState.filterAlbumId,
      shortcutDate: appState.shortcutDate || 'AUTO',
      limit: appState.limit,
      offset: targetOffset
    };

    google.script.run
      .withSuccessHandler(function (res) {
        if (!res) {
          showToast('Tidak menerima respons dari server.', true);
          return;
        }
        if (res.authError) {
          handleLogout();
          showAuthAlert(res.message || 'Sesi berakhir. Silakan login kembali.');
          return;
        }
        if (!res.ok) {
          showToast(res.message || 'Gagal memuat data.', true);
          return;
        }

        if (!appendMode) {
          appState.cache[key] = res;
        }
        applyDashboardPayload(res, appendMode);
      })
      .withFailureHandler(function (err) {
        showToast('Gagal memuat data: ' + (err.message || err), true);
      })
      .getDashboardData(appState.token, params);
  }

  function applyDashboardPayload(res, appendMode) {
    appState.todayStr = res.todayStr || '';
    appState.shortcutDate = res.shortcutDate || 'AUTO';
    appState.availableDates = res.availableDates || [];
    appState.dailyShortcuts = res.dailyShortcuts || [];
    appState.albums = res.albums || [];
    appState.activeAlbum = res.activeAlbum || null;
    appState.featuredPost = res.featuredPost || null;
    appState.stats = res.stats || { totalAll: 0, totalPhotos: 0, totalVideos: 0, totalFavorites: 0, todayCount: 0, totalAlbums: 0 };
    appState.hasMore = Boolean(res.hasMore);

    if (appendMode) {
      appState.posts = appState.posts.concat(res.posts || []);
    } else {
      appState.posts = res.posts || [];
    }
    appState.offset = appState.posts.length;

    renderBentoStats();
    renderDailyShortcuts();
    renderFeaturedShowcase();
    renderAlbumsSection();
    populateAlbumSelects();
  }

  /* =========================================================
     RENDER KOMPONEN UI (TANPA BACKTICK BERSARANG)
     ========================================================= */
  function buildLoadingStateHtml(subLabel) {
    var dots = '';
    for (var d = 0; d < 12; d++) {
      dots += '<span></span>';
    }
    var segs = '';
    for (var s = 0; s < 14; s++) {
      segs += '<div class="olw-seg-cell"></div>';
    }
    var subHtml = subLabel
      ? '<p class="olw-loader-sub">' + escapeHtml(subLabel) + '</p>'
      : '';

    return (
      '<div class="olw-loader-wrap">' +
      '<div class="olw-dot-ring" aria-hidden="true">' + dots + '</div>' +
      '<div class="olw-seg-bar" aria-hidden="true">' + segs + '</div>' +
      '<div class="olw-loader-title">LOADING...</div>' +
      subHtml +
      '</div>'
    );
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDisplayDate(yyyyMmDd) {
    if (!yyyyMmDd) {
      return '';
    }
    if (yyyyMmDd === appState.todayStr) {
      return 'Hari Ini (' + yyyyMmDd + ')';
    }
    return yyyyMmDd;
  }

  function renderBentoStats() {
    var st = appState.stats;
    document.getElementById('statPhotoCount').textContent = st.totalPhotos + ' Foto';
    document.getElementById('statVideoCount').textContent = st.totalVideos + ' Video';
    document.getElementById('statFavCount').textContent = st.totalFavorites + ' Favorit';

    var activeModalType = (appState.albumModal.isOpen && appState.albumModal.mode !== 'ALBUM') ? appState.albumModal.filterType : '';
    document.getElementById('cardFilterPhoto').classList.toggle('is-selected', activeModalType === 'PHOTO');
    document.getElementById('cardFilterVideo').classList.toggle('is-selected', activeModalType === 'VIDEO');
    document.getElementById('cardFilterFav').classList.toggle('is-selected', activeModalType === 'FAVORITE');
  }

  function renderDailyShortcuts() {
    var pillsWrap = document.getElementById('shortcutDatePills');
    var strip = document.getElementById('dailyShortcutsRow');
    var subLabel = document.getElementById('shortcutSubLabel');

    var isAuto = !appState.shortcutDate || appState.shortcutDate === 'AUTO';
    var pillsHtml = '<button type="button" class="date-pill-btn' + (isAuto ? ' active' : '') + '" onclick="selectShortcutDate(\'AUTO\')">Otomatis Hari Ini</button>';

    for (var d = 0; d < appState.availableDates.length; d++) {
      var dt = appState.availableDates[d];
      var isActive = !isAuto && dt === appState.shortcutDate;
      var label = (dt === appState.todayStr) ? ('Tgl ' + dt + ' (Baru)') : dt;
      pillsHtml += '<button type="button" class="date-pill-btn' + (isActive ? ' active' : '') + '" onclick="selectShortcutDate(\'' + escapeHtml(dt) + '\')">' + escapeHtml(label) + '</button>';
    }
    pillsWrap.innerHTML = pillsHtml;

    var count = appState.dailyShortcuts.length;
    if (isAuto) {
      subLabel.textContent = count + ' momen sorotan pilihan otomatis untuk hari ini (' + (appState.todayStr || 'Terbaru') + ').';
    } else {
      subLabel.textContent = count + ' momen pada tanggal ' + appState.shortcutDate + '.';
    }

    if (count === 0) {
      strip.innerHTML =
        '<div class="shortcuts-empty">' +
        '<span>Belum ada foto atau video yang tersimpan untuk ditampilkan di Sorotan.</span>' +
        '<button type="button" class="cta-pill-btn" onclick="openUploadModal()">+ Posting Momen</button>' +
        '</div>';
      return;
    }

    var html = '';
    for (var i = 0; i < count; i++) {
      var item = appState.dailyShortcuts[i];
      var typeBadge = item.tipeMedia === 'VIDEO' ? 'VIDEO' : 'FOTO';
      var imgSrc = item.tipeMedia === 'VIDEO' ? item.thumbUrl : item.photoUrl;

      html +=
        '<button type="button" class="shortcut-item" onclick="openLightboxById(\'' + escapeHtml(item.idPost) + '\')">' +
        '<div class="shortcut-thumb">' +
        buildMediaImgTag(imgSrc, item.judul, item, true) +
        '<span class="shortcut-type-tag">' + typeBadge + '</span>' +
        '</div>' +
        '<div class="shortcut-name">' + escapeHtml(item.judul) + '</div>' +
        '<div class="shortcut-loc">' + escapeHtml(item.lokasi || 'Dalam Perjalanan') + '</div>' +
        '</button>';
    }

    strip.innerHTML = html;
  }

  function renderFeaturedShowcase() {
    var post = appState.featuredPost;
    var eyebrow = document.getElementById('featuredEyebrow');
    var title = document.getElementById('featuredTitle');
    var desc = document.getElementById('featuredDesc');
    var btnLabel = document.getElementById('featuredBtnLabel');
    var mediaWrap = document.getElementById('featuredMediaWrap');

    if (!post) {
      eyebrow.textContent = 'Sorotan Momen';
      title.textContent = 'Belum Ada Sorotan';
      desc.textContent = 'Posting foto atau video perjalanan pertama Anda untuk tampil di etalase sorotan utama.';
      btnLabel.textContent = 'Posting Momen Pertama';
      mediaWrap.innerHTML = '<div class="showcase-ambient-glow"></div>';
      return;
    }

    eyebrow.textContent = 'Sorotan Pilihan Hari Ini';
    title.textContent = post.judul;
    desc.textContent = (post.lokasi ? post.lokasi + ' — ' : '') + (post.cerita || ('Diunggah oleh ' + post.authorNama + ' pada ' + post.tanggalPosting));
    btnLabel.textContent = 'Lihat Momen';

    var previewUrl = post.tipeMedia === 'VIDEO' ? post.thumbUrl : post.photoUrl;
    mediaWrap.innerHTML = buildMediaImgTag(previewUrl, post.judul, post, false);
  }

  function buildMomentCardHtml(p, showAlbumChip) {
    var isVideo = p.tipeMedia === 'VIDEO';
    var imgUrl = isVideo ? p.thumbUrl : p.photoUrl;
    var favClass = p.isFavorited ? ' favorited' : '';

    var playOverlay = isVideo
      ? '<div class="video-play-overlay"><div class="play-circle-svg"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></div></div>'
      : '';

    var deleteBtnHtml = p.canDelete
      ? '<button type="button" class="card-icon-btn delete-btn" title="Hapus momen" onclick="openLightboxForDelete(\'' + escapeHtml(p.idPost) + '\')">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>' +
      '</button>'
      : '';

    var storyHtml = p.cerita
      ? '<p class="moment-story">' + escapeHtml(p.cerita) + '</p>'
      : '';

    var albumChipHtml = (showAlbumChip && p.idAlbum && p.albumNama)
      ? '<button type="button" class="moment-album-chip" onclick="selectAlbumFilter(\'' + escapeHtml(p.idAlbum) + '\')">' +
      '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>' +
      '<span>' + escapeHtml(p.albumNama) + '</span>' +
      '</button>'
      : '';

    return (
      '<article class="moment-card">' +
      '<div class="moment-media-box" onclick="openLightboxById(\'' + escapeHtml(p.idPost) + '\')">' +
      buildMediaImgTag(imgUrl, p.judul, p, true) +
      playOverlay +
      '<span class="media-type-pill">' + (isVideo ? 'VIDEO' : 'FOTO') + '</span>' +
      '</div>' +
      '<div class="moment-body">' +
      albumChipHtml +
      '<h3 class="moment-title">' + escapeHtml(p.judul) + '</h3>' +
      '<div class="moment-meta">' +
      '<span>' + escapeHtml(p.lokasi || 'Dalam Perjalanan') + '</span>' +
      '<span>•</span>' +
      '<span>' + escapeHtml(p.tanggalPosting) + '</span>' +
      '</div>' +
      storyHtml +
      '<div class="moment-footer">' +
      '<span class="author-chip">' + escapeHtml(p.authorNama) + '</span>' +
      '<div class="moment-actions">' +
      '<button type="button" class="card-icon-btn' + favClass + '" onclick="handleToggleFavorite(\'' + escapeHtml(p.idPost) + '\')">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>' +
      '<span>' + p.favoriteCount + '</span>' +
      '</button>' +
      deleteBtnHtml +
      '</div>' +
      '</div>' +
      '</div>' +
      '</article>'
    );
  }

  function buildMediaImgTag(primaryUrl, altText, item, isLazy) {
    var driveId = (item && item.driveFileId) ? String(item.driveFileId) : '';
    var mediaType = (item && item.tipeMedia) ? String(item.tipeMedia) : 'PHOTO';
    var fallbackUrl = (item && item.lh3Url) ? String(item.lh3Url) : ('https://lh3.googleusercontent.com/d/' + driveId + '=w1000');
    var resolvedSrc = (mediaType !== 'VIDEO' && driveId && appState.photoFallbackCache[driveId])
      ? appState.photoFallbackCache[driveId]
      : primaryUrl;
    var lazyAttr = isLazy ? ' loading="lazy"' : '';

    return '<img src="' + escapeHtml(resolvedSrc) + '" alt="' + escapeHtml(altText || 'Momen') + '"' + lazyAttr + ' referrerpolicy="no-referrer" onerror="handleMediaImgError(this, \'' + escapeHtml(driveId) + '\', \'' + escapeHtml(fallbackUrl) + '\', \'' + escapeHtml(mediaType) + '\')">';
  }

  function showMediaPlaceholder(imgEl, mediaType) {
    if (!imgEl) {
      return;
    }
    var parent = imgEl.parentNode;
    imgEl.style.display = 'none';
    if (parent && !parent.querySelector('.media-thumb-fallback')) {
      var ph = document.createElement('div');
      ph.className = 'media-thumb-fallback';
      if (mediaType === 'VIDEO') {
        ph.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none"/></svg>';
      } else {
        ph.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>';
      }
      parent.insertBefore(ph, imgEl);
    }
  }

  /* Fallback otomatis terdeduplikasi untuk foto & placeholder aman untuk video */
  function handleMediaImgError(imgEl, driveFileId, fallbackUrl, mediaType) {
    if (!imgEl || !driveFileId) {
      return;
    }
    if (mediaType === 'VIDEO') {
      showMediaPlaceholder(imgEl, 'VIDEO');
      return;
    }

    var step = imgEl.getAttribute('data-fb-step') || '0';
    if (step === '0' && fallbackUrl && imgEl.src !== fallbackUrl) {
      imgEl.setAttribute('data-fb-step', '1');
      imgEl.src = fallbackUrl;
      return;
    }
    if (step === '2') {
      showMediaPlaceholder(imgEl, 'PHOTO');
      return;
    }
    imgEl.setAttribute('data-fb-step', '2');

    if (appState.photoFallbackCache[driveFileId]) {
      imgEl.src = appState.photoFallbackCache[driveFileId];
      return;
    }

    if (!appState.photoFallbackPending[driveFileId]) {
      appState.photoFallbackPending[driveFileId] = [imgEl];
      appState.photoFallbackQueue.push(driveFileId);
      drainPhotoFallbackQueue();
    } else {
      appState.photoFallbackPending[driveFileId].push(imgEl);
    }
  }

  function drainPhotoFallbackQueue() {
    while (appState.photoFallbackActiveCount < 3 && appState.photoFallbackQueue.length > 0) {
      var nextId = appState.photoFallbackQueue.shift();
      fetchPhotoFallbackSingle(nextId);
    }
  }

  function fetchPhotoFallbackSingle(driveFileId) {
    appState.photoFallbackActiveCount += 1;

    function resolveTargets(dataUrl) {
      var waiting = appState.photoFallbackPending[driveFileId] || [];
      delete appState.photoFallbackPending[driveFileId];
      for (var i = 0; i < waiting.length; i++) {
        var el = waiting[i];
        if (!el || !el.parentNode) {
          continue;
        }
        if (dataUrl) {
          el.src = dataUrl;
        } else {
          showMediaPlaceholder(el, 'PHOTO');
        }
      }
    }

    google.script.run
      .withSuccessHandler(function (res) {
        appState.photoFallbackActiveCount = Math.max(0, appState.photoFallbackActiveCount - 1);
        if (res && res.ok && res.dataUrl) {
          appState.photoFallbackCache[driveFileId] = res.dataUrl;
          resolveTargets(res.dataUrl);
        } else {
          resolveTargets('');
        }
        drainPhotoFallbackQueue();
      })
      .withFailureHandler(function () {
        appState.photoFallbackActiveCount = Math.max(0, appState.photoFallbackActiveCount - 1);
        resolveTargets('');
        drainPhotoFallbackQueue();
      })
      .getPhotoFallbackDataUrl(appState.token, driveFileId);
  }

  /* =========================================================
     AKSI SEARCH, KATEGORI MODAL & SOROTAN HARIAN
     ========================================================= */
  function handleHeroSearch(ev) {
    ev.preventDefault();
    var val = document.getElementById('heroSearchInput').value.trim();
    document.getElementById('clearSearchBtn').classList.toggle('hidden', !val);
    navigateToPage('galeri', {
      filterType: 'ALL',
      query: val,
      filterDate: '',
      forceFetch: true
    });
  }

  /* =========================================================
     HALAMAN INDIVIDU GALERI (#pageGaleri)
     ========================================================= */
  function syncGalleryPageInputsUI() {
    var gp = appState.galleryPage;
    var sInput = document.getElementById('gpSearchInput');
    var dInput = document.getElementById('gpDateInput');
    var rBtn = document.getElementById('gpResetFilterBtn');
    if (sInput) sInput.value = gp.query || '';
    if (dInput) dInput.value = gp.filterDate || '';
    if (rBtn) rBtn.classList.toggle('hidden', !(gp.query || gp.filterDate));

    var chips = document.querySelectorAll('.gp-filter-chip');
    for (var i = 0; i < chips.length; i++) {
      var val = chips[i].getAttribute('data-gp-filter');
      chips[i].classList.toggle('active', val === gp.filterType);
    }
  }

  function setGalleryPageFilter(filterType) {
    appState.galleryPage.filterType = filterType || 'ALL';
    appState.galleryPage.offset = 0;
    syncGalleryPageInputsUI();
    fetchGalleryPageData(false);
  }

  function applyGalleryPageSearch() {
    var gp = appState.galleryPage;
    var sInput = document.getElementById('gpSearchInput');
    var dInput = document.getElementById('gpDateInput');
    gp.query = sInput ? sInput.value.trim() : '';
    gp.filterDate = dInput ? dInput.value : '';
    gp.offset = 0;
    syncGalleryPageInputsUI();
    fetchGalleryPageData(false);
  }

  function resetGalleryPageSearch() {
    var gp = appState.galleryPage;
    gp.query = '';
    gp.filterDate = '';
    gp.offset = 0;
    syncGalleryPageInputsUI();
    fetchGalleryPageData(false);
  }

  function loadMoreGalleryPagePosts() {
    fetchGalleryPageData(true);
  }

  function buildGalleryPageCacheKey(offsetVal) {
    var gp = appState.galleryPage;
    return [gp.filterType, gp.query, gp.filterDate, offsetVal].join('||');
  }

  function fetchGalleryPageData(appendMode) {
    var gp = appState.galleryPage;
    var targetOffset = appendMode ? gp.offset : 0;
    var key = buildGalleryPageCacheKey(targetOffset);

    if (!appendMode && appState.galleryPageCache[key]) {
      var cached = appState.galleryPageCache[key];
      gp.hasMore = Boolean(cached.hasMore);
      gp.totalFiltered = cached.totalFiltered || 0;
      gp.posts = (cached.posts || []).slice();
      gp.offset = gp.posts.length;
      renderGalleryPage();
      return;
    }

    var grid = document.getElementById('gpGalleryGrid');
    var lmBtn = document.getElementById('gpLoadMoreBtn');
    if (appendMode && lmBtn) {
      lmBtn.disabled = true;
      lmBtn.textContent = 'Memuat...';
    } else if (grid) {
      grid.innerHTML = '<div class="gallery-loading-span">' + buildLoadingStateHtml('Memuat galeri momen...') + '</div>';
      document.getElementById('gpEmptyState').classList.add('hidden');
      document.getElementById('gpLoadMoreWrap').classList.add('hidden');
    }

    google.script.run
      .withSuccessHandler(function (res) {
        if (lmBtn) {
          lmBtn.disabled = false;
          lmBtn.textContent = 'Muat Lebih Banyak';
        }
        if (res && res.authError) {
          handleLogout();
          return;
        }
        if (!res || !res.ok) {
          showToast((res && res.message) || 'Gagal memuat galeri.', true);
          return;
        }

        if (!appendMode) {
          appState.galleryPageCache[key] = res;
          gp.posts = res.posts || [];
        } else {
          gp.posts = gp.posts.concat(res.posts || []);
        }
        gp.hasMore = Boolean(res.hasMore);
        gp.totalFiltered = res.totalFiltered || 0;
        gp.offset = gp.posts.length;
        renderGalleryPage();
      })
      .withFailureHandler(function (err) {
        if (lmBtn) {
          lmBtn.disabled = false;
          lmBtn.textContent = 'Muat Lebih Banyak';
        }
        showToast('Gagal memuat galeri: ' + (err.message || err), true);
      })
      .getDashboardData(appState.token, {
        filterAlbumId: '',
        filterType: gp.filterType,
        query: gp.query,
        filterDate: gp.filterDate,
        limit: 12,
        offset: targetOffset
      });
  }

  function renderGalleryPage() {
    var gp = appState.galleryPage;
    var grid = document.getElementById('gpGalleryGrid');
    var empty = document.getElementById('gpEmptyState');
    var loadWrap = document.getElementById('gpLoadMoreWrap');
    var meta = document.getElementById('gpResultMeta');
    if (!grid) {
      return;
    }

    meta.textContent = 'Menampilkan ' + gp.posts.length + ' dari ' + gp.totalFiltered + ' momen';

    if (gp.posts.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      loadWrap.classList.add('hidden');
      return;
    }

    empty.classList.add('hidden');
    var html = '';
    for (var i = 0; i < gp.posts.length; i++) {
      html += buildMomentCardHtml(gp.posts[i], true);
    }
    grid.innerHTML = html;

    loadWrap.classList.toggle('hidden', !gp.hasMore);
  }

  function clearSearch() {
    document.getElementById('heroSearchInput').value = '';
    document.getElementById('clearSearchBtn').classList.add('hidden');
  }

  function setCategoryFilter(filterName) {
    openCollectionModal({
      mode: 'CATEGORY',
      filterType: filterName || 'ALL'
    });
  }

  function openGalleryModal(filterName, queryStr) {
    openCollectionModal({
      mode: 'GALLERY',
      filterType: filterName || 'ALL',
      query: queryStr || ''
    });
  }

  function selectShortcutDate(dateStr) {
    appState.shortcutDate = dateStr || 'AUTO';
    appState.offset = 0;
    fetchDashboardData(false);
  }

  function openFeaturedOrUpload() {
    if (appState.featuredPost) {
      openLightboxPost(appState.featuredPost);
    } else {
      openUploadModal();
    }
  }

  /* =========================================================
     UPLOAD FOTO / VIDEO (KOMPRESI FOTO OTOMATIS + BATAS 20 MB)
     ========================================================= */
  function openUploadModal(preselectedAlbumId) {
    var fallbackAlb = (appState.albumModal.isOpen && appState.albumModal.mode === 'ALBUM') ? appState.albumModal.albumId : '';
    appState.preselectedAlbumId = (typeof preselectedAlbumId === 'string') ? preselectedAlbumId : fallbackAlb;
    resetUploadModalState();
    populateAlbumSelects();
    var sel = document.getElementById('postAlbumSelect');
    if (sel && appState.preselectedAlbumId) {
      sel.value = appState.preselectedAlbumId;
    }
    document.getElementById('uploadModal').classList.remove('hidden');
  }

  function closeUploadModal() {
    if (appState.isBatchUploading) {
      showToast('Tunggu sebentar, unggahan sedang berjalan...', true);
      return;
    }
    document.getElementById('uploadModal').classList.add('hidden');
    resetUploadModalState();
  }

  function resetUploadModalState() {
    appState.pendingUploads = [];
    appState.processingFilesCount = 0;
    appState.isBatchUploading = false;
    document.getElementById('uploadForm').reset();
    document.getElementById('uploadAlert').classList.add('hidden');
    document.getElementById('uploadAlert').textContent = '';
    document.getElementById('dropZonePrompt').classList.remove('hidden');
    document.getElementById('uploadPreviewBox').classList.add('hidden');
    document.getElementById('uploadPreviewBox').innerHTML = '';
    document.getElementById('batchUploadProgress').classList.add('hidden');
    document.getElementById('batchProgressFill').style.width = '0%';
    document.getElementById('uploadCancelBtn').disabled = false;
    var btn = document.getElementById('uploadSubmitBtn');
    btn.disabled = false;
    btn.textContent = 'Publikasikan Momen';
  }

  function showUploadAlert(msg) {
    var box = document.getElementById('uploadAlert');
    box.textContent = msg;
    box.classList.remove('hidden');
    try {
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) { }
    showToast(msg, true);
  }

  function cleanTitleFromFilename(fname) {
    var base = String(fname || 'Momen Perjalanan').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (base.length < 2) {
      return 'Momen Perjalanan';
    }
    return base.substring(0, 95);
  }

  function bindUploadDropZone() {
    var dz = document.getElementById('dropZoneArea');
    if (!dz) {
      return;
    }
    dz.addEventListener('dragover', function (e) {
      e.preventDefault();
      dz.classList.add('is-dragover');
    });
    dz.addEventListener('dragleave', function () {
      dz.classList.remove('is-dragover');
    });
    dz.addEventListener('drop', function (e) {
      e.preventDefault();
      dz.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        processSelectedFileList(e.dataTransfer.files);
      }
    });
  }

  function detectMediaCategory(file) {
    var mime = String((file && file.type) || '').toLowerCase();
    var name = String((file && file.name) || '').toLowerCase();
    if (mime.indexOf('image/') === 0) {
      return { kind: 'PHOTO', mime: mime };
    }
    if (mime.indexOf('video/') === 0) {
      return { kind: 'VIDEO', mime: mime };
    }
    if (/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(name)) {
      var fallbackImgMime = /\.png$/i.test(name) ? 'image/png' : (/\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg');
      return { kind: 'PHOTO', mime: fallbackImgMime };
    }
    if (/\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(name)) {
      var fallbackVidMime = /\.webm$/i.test(name) ? 'video/webm' : 'video/mp4';
      return { kind: 'VIDEO', mime: fallbackVidMime };
    }
    return { kind: 'UNKNOWN', mime: mime };
  }

  function beginFileProcessing() {
    appState.processingFilesCount += 1;
    var btn = document.getElementById('uploadSubmitBtn');
    if (btn && !appState.isBatchUploading) {
      btn.disabled = true;
      btn.textContent = 'Memproses file...';
    }
  }

  function finishFileProcessing() {
    appState.processingFilesCount = Math.max(0, appState.processingFilesCount - 1);
    if (appState.processingFilesCount === 0 && !appState.isBatchUploading) {
      var btn = document.getElementById('uploadSubmitBtn');
      if (btn) {
        btn.disabled = false;
      }
      renderUploadPreviewGrid();
    }
  }

  function handleFileSelect(ev) {
    var files = ev && ev.target ? ev.target.files : null;
    if (!files || !files.length) {
      return;
    }
    processSelectedFileList(files);
    try { ev.target.value = ''; } catch (e) { }
  }

  function processSelectedFileList(files) {
    document.getElementById('uploadAlert').classList.add('hidden');

    var skippedMessages = [];
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      var detected = detectMediaCategory(file);

      if (detected.kind === 'UNKNOWN') {
        skippedMessages.push(file.name + ' (format tidak didukung)');
        continue;
      }

      if (detected.kind === 'VIDEO') {
        if (file.size > MAX_VIDEO_BYTES) {
          var mb = (file.size / (1024 * 1024)).toFixed(1);
          skippedMessages.push(file.name + ' (' + mb + ' MB > batas 20 MB)');
          continue;
        }
        prepareVideoUpload(file, detected.mime);
      } else {
        prepareCompressedPhotoUpload(file, detected.mime);
      }
    }

    if (skippedMessages.length > 0) {
      showUploadAlert('Beberapa file dilewati: ' + skippedMessages.join(', '));
    }
  }

  function prepareVideoUpload(file, detectedMime) {
    beginFileProcessing();
    var reader = new FileReader();
    reader.onload = function (e) {
      var dataUrl = String(e.target.result || '');
      var commaIdx = dataUrl.indexOf(',');
      var b64 = commaIdx !== -1 ? dataUrl.substring(commaIdx + 1) : '';
      var sizeMb = (file.size / (1024 * 1024)).toFixed(1) + ' MB';

      if (b64) {
        appState.pendingUploads.push({
          base64Data: b64,
          mimeType: file.type || detectedMime || 'video/mp4',
          fileName: file.name || 'video_perjalanan.mp4',
          previewUrl: dataUrl,
          isVideo: true,
          sizeLabel: sizeMb
        });
      }
      finishFileProcessing();
    };
    reader.onerror = function () {
      finishFileProcessing();
      showUploadAlert('Gagal membaca file video: ' + (file.name || 'video'));
    };
    reader.readAsDataURL(file);
  }

  function prepareCompressedPhotoUpload(file, detectedMime) {
    beginFileProcessing();
    var reader = new FileReader();
    reader.onload = function (e) {
      var rawDataUrl = String(e.target.result || '');
      var img = new Image();
      img.onload = function () {
        try {
          var maxSide = 1600;
          var w = img.width;
          var h = img.height;

          if (w > maxSide || h > maxSide) {
            if (w >= h) {
              h = Math.round((h * maxSide) / w);
              w = maxSide;
            } else {
              w = Math.round((w * maxSide) / h);
              h = maxSide;
            }
          }

          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          var outMime = 'image/jpeg';
          var compressedUrl = canvas.toDataURL(outMime, 0.82);
          var commaIdx = compressedUrl.indexOf(',');
          var b64 = commaIdx !== -1 ? compressedUrl.substring(commaIdx + 1) : '';
          var approxKb = Math.round((b64.length * 0.75) / 1024) + ' KB';

          appState.pendingUploads.push({
            base64Data: b64,
            mimeType: outMime,
            fileName: (file.name || 'foto_perjalanan').replace(/\.[^.]+$/, '') + '.jpg',
            previewUrl: compressedUrl,
            isVideo: false,
            sizeLabel: approxKb
          });
        } catch (compErr) {
          pushRawPhotoFallback(file, rawDataUrl, detectedMime);
        }
        finishFileProcessing();
      };
      img.onerror = function () {
        if (file.size <= 10 * 1024 * 1024) {
          pushRawPhotoFallback(file, rawDataUrl, detectedMime);
        } else {
          showUploadAlert('Foto "' + (file.name || '') + '" tidak dapat diproses browser (> 10 MB).');
        }
        finishFileProcessing();
      };
      img.src = rawDataUrl;
    };
    reader.onerror = function () {
      finishFileProcessing();
      showUploadAlert('Gagal membaca file foto: ' + (file.name || 'foto'));
    };
    reader.readAsDataURL(file);
  }

  function pushRawPhotoFallback(file, rawDataUrl, detectedMime) {
    var commaIdx = rawDataUrl.indexOf(',');
    var b64 = commaIdx !== -1 ? rawDataUrl.substring(commaIdx + 1) : '';
    if (!b64) {
      return;
    }
    var approxKb = Math.round((b64.length * 0.75) / 1024) + ' KB';
    appState.pendingUploads.push({
      base64Data: b64,
      mimeType: file.type || detectedMime || 'image/jpeg',
      fileName: file.name || 'foto_perjalanan.jpg',
      previewUrl: rawDataUrl,
      isVideo: false,
      sizeLabel: approxKb
    });
  }

  function renderUploadPreviewGrid() {
    var box = document.getElementById('uploadPreviewBox');
    var items = appState.pendingUploads || [];
    var btn = document.getElementById('uploadSubmitBtn');

    if (items.length === 0) {
      box.classList.add('hidden');
      box.innerHTML = '';
      btn.textContent = 'Publikasikan Momen';
      return;
    }

    box.classList.remove('hidden');
    btn.textContent = items.length === 1 ? 'Publikasikan Momen' : ('Publikasikan ' + items.length + ' Momen');

    var gridHtml = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var mediaTag = it.isVideo
        ? '<video muted playsinline src="' + escapeHtml(it.previewUrl) + '"></video>'
        : '<img src="' + escapeHtml(it.previewUrl) + '" alt="Pratinjau">';
      var badgeTxt = (it.isVideo ? 'VIDEO ' : 'FOTO ') + it.sizeLabel;

      gridHtml +=
        '<div class="upload-multi-item">' +
        mediaTag +
        '<span class="upload-multi-badge">' + escapeHtml(badgeTxt) + '</span>' +
        '<button type="button" class="upload-multi-remove" title="Hapus dari daftar" onclick="removePendingUploadItem(' + i + ')">&times;</button>' +
        '</div>';
    }

    box.innerHTML =
      '<div class="upload-multi-header">' +
      '<span>' + items.length + ' file siap diunggah</span>' +
      '<button type="button" class="btn-ghost-sm" onclick="clearPendingUploads()">Hapus Semua</button>' +
      '</div>' +
      '<div class="upload-multi-grid">' + gridHtml + '</div>';
  }

  function removePendingUploadItem(index) {
    if (appState.isBatchUploading) {
      return;
    }
    appState.pendingUploads.splice(index, 1);
    renderUploadPreviewGrid();
  }

  function clearPendingUploads() {
    if (appState.isBatchUploading) {
      return;
    }
    appState.pendingUploads = [];
    renderUploadPreviewGrid();
  }

  function handleUploadSubmit(ev) {
    ev.preventDefault();
    if (appState.isBatchUploading) {
      return;
    }
    if (appState.processingFilesCount > 0) {
      showUploadAlert('Mohon tunggu, file sedang diproses...');
      return;
    }

    var queue = appState.pendingUploads || [];
    if (queue.length === 0) {
      showUploadAlert('Pilih minimal 1 foto atau video terlebih dahulu.');
      return;
    }

    var baseJudul = document.getElementById('postJudul').value.trim();
    var lokasi = document.getElementById('postLokasi').value.trim();
    var cerita = document.getElementById('postCerita').value.trim();
    var albumId = document.getElementById('postAlbumSelect').value || '';

    if (queue.length === 1 && baseJudul.length > 0 && baseJudul.length < 2) {
      showUploadAlert('Judul momen minimal 2 karakter.');
      return;
    }
    if (queue.length === 1 && !baseJudul) {
      baseJudul = cleanTitleFromFilename(queue[0].fileName);
    }

    appState.isBatchUploading = true;
    var btn = document.getElementById('uploadSubmitBtn');
    var cancelBtn = document.getElementById('uploadCancelBtn');
    btn.disabled = true;
    cancelBtn.disabled = true;
    document.getElementById('uploadAlert').classList.add('hidden');

    var progBox = document.getElementById('batchUploadProgress');
    var progText = document.getElementById('batchProgressText');
    var progPct = document.getElementById('batchProgressPct');
    var progFill = document.getElementById('batchProgressFill');
    progBox.classList.remove('hidden');

    var total = queue.length;
    var successCount = 0;
    var failedItems = [];
    var lastErrorMsg = '';

    function uploadStep(idx) {
      if (idx >= total) {
        appState.isBatchUploading = false;
        btn.disabled = false;
        cancelBtn.disabled = false;
        btn.textContent = 'Publikasikan Momen';

        if (successCount > 0) {
          invalidateAllCaches();
          appState.shortcutDate = 'AUTO';
          appState.offset = 0;
          fetchDashboardData(false);
          if (appState.albumModal.isOpen) {
            fetchAlbumModalData(false);
          }
          if (appState.activePage === 'galeri') {
            fetchGalleryPageData(false);
          }
        }

        if (failedItems.length === 0) {
          closeUploadModal();
          showToast(total === 1 ? 'Momen berhasil dipublikasikan!' : (successCount + ' foto/video berhasil dipublikasikan!'));
        } else {
          appState.pendingUploads = failedItems;
          renderUploadPreviewGrid();
          progBox.classList.add('hidden');
          var errDetail = lastErrorMsg ? (' Detail: ' + lastErrorMsg) : '';
          showUploadAlert(successCount + ' file berhasil, ' + failedItems.length + ' file gagal diunggah.' + errDetail);
        }
        return;
      }

      var item = queue[idx];
      var pct = Math.round((idx / total) * 100);
      progText.textContent = 'Mengunggah ' + (idx + 1) + ' dari ' + total + ' file...';
      progPct.textContent = pct + '%';
      progFill.style.width = pct + '%';
      btn.textContent = 'Mengunggah (' + (idx + 1) + '/' + total + ')...';

      var itemTitle = baseJudul
        ? (total === 1 ? baseJudul : (baseJudul + ' #' + (idx + 1)).substring(0, 100))
        : cleanTitleFromFilename(item.fileName);

      var payload = {
        judul: itemTitle,
        lokasi: lokasi,
        cerita: cerita,
        albumId: albumId,
        base64Data: item.base64Data,
        mimeType: item.mimeType,
        fileName: item.fileName
      };

      google.script.run
        .withSuccessHandler(function (res) {
          if (res && res.authError) {
            appState.isBatchUploading = false;
            closeUploadModal();
            handleLogout();
            return;
          }
          if (res && res.ok) {
            successCount++;
          } else {
            if (res && res.message) {
              lastErrorMsg = res.message;
            }
            failedItems.push(item);
          }
          var donePct = Math.round(((idx + 1) / total) * 100);
          progPct.textContent = donePct + '%';
          progFill.style.width = donePct + '%';
          uploadStep(idx + 1);
        })
        .withFailureHandler(function (err) {
          if (err && err.message) {
            lastErrorMsg = err.message;
          } else if (err) {
            lastErrorMsg = String(err);
          }
          failedItems.push(item);
          uploadStep(idx + 1);
        })
        .createPost(appState.token, payload);
    }

    uploadStep(0);
  }

  /* =========================================================
     LIGHTBOX, FAVORIT & HAPUS MOMEN
     ========================================================= */
  function findPostById(postId) {
    for (var i = 0; i < appState.posts.length; i++) {
      if (appState.posts[i].idPost === postId) {
        return appState.posts[i];
      }
    }
    var agPosts = (appState.albumModal && appState.albumModal.posts) || [];
    for (var k = 0; k < agPosts.length; k++) {
      if (agPosts[k].idPost === postId) {
        return agPosts[k];
      }
    }
    var gpPosts = (appState.galleryPage && appState.galleryPage.posts) || [];
    for (var g = 0; g < gpPosts.length; g++) {
      if (gpPosts[g].idPost === postId) {
        return gpPosts[g];
      }
    }
    for (var j = 0; j < appState.dailyShortcuts.length; j++) {
      if (appState.dailyShortcuts[j].idPost === postId) {
        return appState.dailyShortcuts[j];
      }
    }
    if (appState.featuredPost && appState.featuredPost.idPost === postId) {
      return appState.featuredPost;
    }
    return null;
  }

  function openLightboxById(postId) {
    var post = findPostById(postId);
    if (post) {
      openLightboxPost(post);
    }
  }

  function openLightboxForDelete(postId) {
    var post = findPostById(postId);
    if (post) {
      openLightboxPost(post);
      showDeleteConfirm();
    }
  }

  function openLightboxPost(post) {
    appState.activeLightboxPost = post;
    appState.lightboxLoadSeq += 1;
    var currentSeq = appState.lightboxLoadSeq;
    var pane = document.getElementById('lbMediaPane');

    if (post.tipeMedia === 'VIDEO') {
      startLightboxVideoPlayback(post, pane, currentSeq);
    } else {
      pane.innerHTML = buildMediaImgTag(post.photoUrl, post.judul, post, false);
    }

    document.getElementById('lbTypeBadge').textContent = post.tipeMedia === 'VIDEO' ? 'VIDEO' : 'FOTO';
    document.getElementById('lbDateBadge').textContent = post.tanggalPosting;
    var albBadge = document.getElementById('lbAlbumBadge');
    if (post.idAlbum && post.albumNama) {
      albBadge.textContent = post.albumNama;
      albBadge.classList.remove('hidden');
    } else {
      albBadge.classList.add('hidden');
    }

    document.getElementById('lbTitle').textContent = post.judul;
    document.getElementById('lbLocation').textContent = post.lokasi || 'Dalam Perjalanan';
    document.getElementById('lbAuthor').textContent = 'Oleh ' + post.authorNama;
    document.getElementById('lbStory').textContent = post.cerita || 'Tidak ada catatan cerita tambahan.';
    document.getElementById('lbDownloadLink').href = post.downloadUrl || '#';

    updateLightboxFavUI(post);

    var albAssignZone = document.getElementById('lbAlbumAssignZone');
    var delZone = document.getElementById('lbDeleteSection');
    if (post.canDelete) {
      albAssignZone.classList.remove('hidden');
      populateAlbumSelects();
      document.getElementById('lbAlbumSelect').value = post.idAlbum || '';
      delZone.classList.remove('hidden');
    } else {
      albAssignZone.classList.add('hidden');
      delZone.classList.add('hidden');
    }
    cancelDeleteConfirm();

    document.getElementById('lightboxModal').classList.remove('hidden');
  }

  function closeLightbox() {
    appState.lightboxLoadSeq += 1;
    var vidEl = document.querySelector('#lbMediaPane video');
    if (vidEl) {
      try { vidEl.pause(); } catch (e) { }
    }
    document.getElementById('lightboxModal').classList.add('hidden');
    document.getElementById('lbMediaPane').innerHTML = '';
    appState.activeLightboxPost = null;
  }

  function base64ToUint8Array(b64) {
    var binStr = window.atob(b64);
    var len = binStr.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes;
  }

  function renderHtml5VideoPlayer(pane, post, blobUrl) {
    var viewUrl = post.driveViewUrl || post.downloadUrl || '#';
    pane.innerHTML =
      '<video id="lbNativeVideo" class="lb-video-player" controls playsinline webkit-playsinline preload="auto" src="' + escapeHtml(blobUrl) + '"></video>' +
      '<div class="lb-video-actions-bar">' +
      '<span class="lb-video-hint">Ketuk ikon Play pada video</span>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
      '<button type="button" class="lb-video-fallback-btn" onclick="retryLightboxVideo()">Muat Ulang</button>' +
      '<a href="' + escapeHtml(viewUrl) + '" target="_blank" rel="noopener noreferrer" class="lb-video-fallback-btn">Buka di Drive</a>' +
      '</div>' +
      '</div>';

    var vidEl = document.getElementById('lbNativeVideo');
    if (vidEl) {
      try { vidEl.load(); } catch (e) { }
      vidEl.onerror = function () {
        renderDriveEmbedFallback(pane, post, 'Format video tidak didukung langsung oleh browser ini.');
      };
    }
  }

  function renderDriveEmbedFallback(pane, post, noticeMsg) {
    var viewUrl = post.driveViewUrl || post.downloadUrl || '#';
    pane.innerHTML =
      '<iframe src="' + escapeHtml(post.videoEmbedUrl) + '" allow="autoplay; fullscreen" allowfullscreen></iframe>' +
      '<div class="lb-video-actions-bar">' +
      '<span class="lb-video-hint">' + escapeHtml(noticeMsg || 'Pemutar Google Drive') + '</span>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
      '<button type="button" class="lb-video-fallback-btn" onclick="retryLightboxVideo()">Coba Muat Ulang</button>' +
      '<a href="' + escapeHtml(viewUrl) + '" target="_blank" rel="noopener noreferrer" class="lb-video-fallback-btn">Buka di Tab Baru</a>' +
      '</div>' +
      '</div>';
  }

  function retryLightboxVideo() {
    if (!appState.activeLightboxPost) {
      return;
    }
    var post = appState.activeLightboxPost;
    if (appState.videoBlobCache[post.driveFileId]) {
      try { URL.revokeObjectURL(appState.videoBlobCache[post.driveFileId]); } catch (e) { }
      delete appState.videoBlobCache[post.driveFileId];
    }
    appState.lightboxLoadSeq += 1;
    var pane = document.getElementById('lbMediaPane');
    startLightboxVideoPlayback(post, pane, appState.lightboxLoadSeq);
  }

  function startLightboxVideoPlayback(post, pane, currentSeq) {
    var fileId = post.driveFileId;
    if (appState.videoBlobCache[fileId]) {
      renderHtml5VideoPlayer(pane, post, appState.videoBlobCache[fileId]);
      return;
    }

    var viewUrl = post.driveViewUrl || post.downloadUrl || '#';
    pane.innerHTML =
      '<div class="lb-video-loader">' +
      '<div class="boot-orb"></div>' +
      '<div id="lbVideoLoadText">Menyiapkan video... 0%</div>' +
      '<div class="lb-video-progress-track"><div id="lbVideoProgressFill" class="lb-video-progress-fill"></div></div>' +
      '<a href="' + escapeHtml(viewUrl) + '" target="_blank" rel="noopener noreferrer" class="lb-video-fallback-btn">Atau buka langsung di Drive</a>' +
      '</div>';

    var chunkParts = [];
    var chunkSize = 1536 * 1024;

    function fetchNextChunk(offset) {
      if (currentSeq !== appState.lightboxLoadSeq) {
        return;
      }

      google.script.run
        .withSuccessHandler(function (res) {
          if (currentSeq !== appState.lightboxLoadSeq) {
            return;
          }
          if (res && res.authError) {
            closeLightbox();
            handleLogout();
            return;
          }
          if (!res || !res.ok) {
            var failReason = (res && res.message) ? res.message : 'Gagal memuat aliran video.';
            renderDriveEmbedFallback(pane, post, failReason);
            return;
          }

          chunkParts.push(base64ToUint8Array(res.base64Chunk));

          var pct = res.totalBytes > 0 ? Math.min(100, Math.round((res.nextOffset / res.totalBytes) * 100)) : 100;
          var loadedMb = (res.nextOffset / (1024 * 1024)).toFixed(1);
          var totalMb = (res.totalBytes / (1024 * 1024)).toFixed(1);
          var txtEl = document.getElementById('lbVideoLoadText');
          var fillEl = document.getElementById('lbVideoProgressFill');
          if (txtEl) txtEl.textContent = 'Memuat video... ' + pct + '% (' + loadedMb + ' / ' + totalMb + ' MB)';
          if (fillEl) fillEl.style.width = pct + '%';

          if (!res.done) {
            fetchNextChunk(res.nextOffset);
          } else {
            var blob = new Blob(chunkParts, { type: res.mimeType || post.mimeType || 'video/mp4' });
            var blobUrl = URL.createObjectURL(blob);
            appState.videoBlobCache[fileId] = blobUrl;
            renderHtml5VideoPlayer(pane, post, blobUrl);
          }
        })
        .withFailureHandler(function (err) {
          if (currentSeq !== appState.lightboxLoadSeq) {
            return;
          }
          var errMsg = (err && err.message) ? err.message : 'Koneksi RPC terputus.';
          renderDriveEmbedFallback(pane, post, 'Gagal stream (' + errMsg + '). Gunakan Buka di Tab Baru:');
        })
        .getVideoStreamChunk(appState.token, fileId, offset, chunkSize);
    }

    fetchNextChunk(0);
  }

  function updateLightboxFavUI(post) {
    var favBtn = document.getElementById('lbFavBtn');
    var favText = document.getElementById('lbFavText');
    favBtn.classList.toggle('favorited', Boolean(post.isFavorited));
    favText.textContent = (post.isFavorited ? 'Difavoritkan' : 'Favorit') + ' (' + post.favoriteCount + ')';
  }

  function toggleFavoriteFromLightbox() {
    if (!appState.activeLightboxPost) {
      return;
    }
    handleToggleFavorite(appState.activeLightboxPost.idPost);
  }

  function handleToggleFavorite(postId) {
    google.script.run
      .withSuccessHandler(function (res) {
        if (res && res.authError) {
          handleLogout();
          return;
        }
        if (!res || !res.ok) {
          showToast((res && res.message) || 'Gagal memperbarui favorit.', true);
          return;
        }

        // Sinkronkan ke seluruh state lokal & bersihkan cache agar akurat
        invalidateAllCaches();
        var agPosts = (appState.albumModal && appState.albumModal.posts) || [];
        var gpPosts = (appState.galleryPage && appState.galleryPage.posts) || [];
        var lists = [appState.posts, agPosts, gpPosts, appState.dailyShortcuts];
        for (var l = 0; l < lists.length; l++) {
          for (var i = 0; i < lists[l].length; i++) {
            if (lists[l][i].idPost === postId) {
              lists[l][i].isFavorited = res.isFavorited;
              lists[l][i].favoriteCount = res.favoriteCount;
            }
          }
        }
        if (appState.featuredPost && appState.featuredPost.idPost === postId) {
          appState.featuredPost.isFavorited = res.isFavorited;
          appState.featuredPost.favoriteCount = res.favoriteCount;
        }
        if (appState.activeLightboxPost && appState.activeLightboxPost.idPost === postId) {
          appState.activeLightboxPost.isFavorited = res.isFavorited;
          appState.activeLightboxPost.favoriteCount = res.favoriteCount;
          updateLightboxFavUI(appState.activeLightboxPost);
        }

        appState.offset = 0;
        fetchDashboardData(false);
        if (appState.albumModal.isOpen) {
          fetchAlbumModalData(false);
        }
        if (appState.activePage === 'galeri') {
          fetchGalleryPageData(false);
        }
      })
      .withFailureHandler(function (err) {
        showToast('Gagal menyimpan favorit: ' + (err.message || err), true);
      })
      .toggleFavorite(appState.token, postId);
  }

  function showDeleteConfirm() {
    document.getElementById('lbAskDeleteBtn').classList.add('hidden');
    document.getElementById('lbConfirmDeleteBox').classList.remove('hidden');
  }

  function cancelDeleteConfirm() {
    document.getElementById('lbAskDeleteBtn').classList.remove('hidden');
    document.getElementById('lbConfirmDeleteBox').classList.add('hidden');
    var delBtn = document.getElementById('lbConfirmDeleteBtn');
    delBtn.disabled = false;
    delBtn.textContent = 'Ya, Hapus';
  }

  function confirmDeletePost() {
    if (!appState.activeLightboxPost) {
      return;
    }
    var postId = appState.activeLightboxPost.idPost;
    var delBtn = document.getElementById('lbConfirmDeleteBtn');
    delBtn.disabled = true;
    delBtn.textContent = 'Menghapus...';

    google.script.run
      .withSuccessHandler(function (res) {
        if (res && res.authError) {
          closeLightbox();
          handleLogout();
          return;
        }
        if (res && res.ok) {
          closeLightbox();
          invalidateAllCaches();
          appState.offset = 0;
          fetchDashboardData(false);
          if (appState.albumModal.isOpen) {
            fetchAlbumModalData(false);
          }
          if (appState.activePage === 'galeri') {
            fetchGalleryPageData(false);
          }
          showToast('Momen berhasil dihapus.');
        } else {
          cancelDeleteConfirm();
          showToast((res && res.message) || 'Gagal menghapus momen.', true);
        }
      })
      .withFailureHandler(function (err) {
        cancelDeleteConfirm();
        showToast('Kesalahan saat menghapus: ' + (err.message || err), true);
      })
      .deletePost(appState.token, postId);
  }

  /* =========================================================
     FITUR ALBUM PERJALANAN
     ========================================================= */
  function renderAlbumsSection() {
    var grid = document.getElementById('albumsGrid');
    var meta = document.getElementById('albumSectionMeta');
    var list = appState.albums || [];

    meta.textContent = list.length + ' album perjalanan tersedia. Klik album untuk melihat isi foto & video.';

    if (list.length === 0) {
      grid.innerHTML =
        '<div class="albums-empty-box">' +
        '<p>Belum ada album perjalanan. Klik <strong>Buat Album</strong> untuk mulai mengelompokkan foto & video.</p>' +
        '</div>';
      return;
    }

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var alb = list[i];
      var isActive = appState.albumModal.isOpen && appState.albumModal.albumId === alb.idAlbum;
      var coverHtml = '';

      if (alb.coverPost) {
        var cUrl = alb.coverPost.tipeMedia === 'VIDEO' ? alb.coverPost.thumbUrl : alb.coverPost.photoUrl;
        coverHtml = buildMediaImgTag(cUrl, alb.namaAlbum, alb.coverPost, true);
      } else {
        coverHtml =
          '<div class="album-empty-cover">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>' +
          '<span>Album Kosong</span>' +
          '</div>';
      }

      var descHtml = alb.deskripsi
        ? '<p class="album-card-desc">' + escapeHtml(alb.deskripsi) + '</p>'
        : '';

      html +=
        '<button type="button" class="album-card' + (isActive ? ' is-active' : '') + '" onclick="selectAlbumFilter(\'' + escapeHtml(alb.idAlbum) + '\')">' +
        '<div class="album-cover-box">' +
        coverHtml +
        '<span class="album-count-pill">' + alb.photoCount + ' Foto • ' + alb.videoCount + ' Video</span>' +
        '</div>' +
        '<div class="album-card-body">' +
        '<h3 class="album-card-title">' + escapeHtml(alb.namaAlbum) + '</h3>' +
        descHtml +
        '<span class="album-card-author">Oleh ' + escapeHtml(alb.authorNama) + '</span>' +
        '</div>' +
        '</button>';
    }

    grid.innerHTML = html;
  }

  function populateAlbumSelects() {
    var targets = [
      { id: 'postAlbumSelect', emptyLabel: 'Tanpa Album (Galeri Umum)' },
      { id: 'lbAlbumSelect', emptyLabel: 'Tanpa Album' }
    ];
    var list = appState.albums || [];

    for (var t = 0; t < targets.length; t++) {
      var sel = document.getElementById(targets[t].id);
      if (!sel) {
        continue;
      }
      var currentVal = sel.value;
      sel.innerHTML = '';

      var defOpt = document.createElement('option');
      defOpt.value = '';
      defOpt.textContent = targets[t].emptyLabel;
      sel.appendChild(defOpt);

      for (var i = 0; i < list.length; i++) {
        var opt = document.createElement('option');
        opt.value = list[i].idAlbum;
        opt.textContent = list[i].namaAlbum + ' (' + list[i].itemCount + ')';
        sel.appendChild(opt);
      }
      sel.value = currentVal;
    }
  }

  function selectAlbumFilter(albumId) {
    openAlbumGalleryModal(albumId);
  }

  function openAlbumGalleryModal(albumId) {
    openCollectionModal({
      mode: 'ALBUM',
      albumId: albumId
    });
  }

  function openCollectionModal(opts) {
    var cfg = opts || {};
    var mode = cfg.mode || 'GALLERY';
    var st = appState.albumModal;

    if (mode === 'ALBUM' && !cfg.albumId) {
      return;
    }

    st.isOpen = true;
    st.mode = mode;
    st.albumId = (mode === 'ALBUM') ? cfg.albumId : '';
    st.filterType = cfg.filterType || 'ALL';
    st.query = cfg.query || '';
    st.filterDate = cfg.filterDate || '';
    st.posts = [];
    st.offset = 0;
    st.hasMore = false;
    st.totalFiltered = 0;

    if (mode === 'ALBUM') {
      var initialAlb = null;
      for (var i = 0; i < appState.albums.length; i++) {
        if (appState.albums[i].idAlbum === st.albumId) {
          initialAlb = appState.albums[i];
          break;
        }
      }
      st.album = initialAlb;
    } else {
      st.album = null;
    }

    document.getElementById('agSearchInput').value = st.query;
    document.getElementById('agDateInput').value = st.filterDate;
    document.getElementById('agResetFilterBtn').classList.toggle('hidden', !(st.query || st.filterDate));

    updateAlbumModalHeaderUI();
    updateAlbumModalFilterChips();
    cancelDeleteActiveAlbum();

    document.getElementById('agGalleryGrid').innerHTML =
      '<div class="gallery-loading-span">' + buildLoadingStateHtml('Memuat momen...') + '</div>';
    document.getElementById('agEmptyState').classList.add('hidden');
    document.getElementById('agLoadMoreWrap').classList.add('hidden');
    document.getElementById('agResultMeta').textContent = 'Memuat foto & video...';

    document.getElementById('albumGalleryModal').classList.remove('hidden');
    renderBentoStats();
    renderAlbumsSection();
    fetchAlbumModalData(false);
  }

  function closeAlbumGalleryModal() {
    appState.albumModal.isOpen = false;
    appState.albumModal.albumId = '';
    appState.albumModal.posts = [];
    document.getElementById('albumGalleryModal').classList.add('hidden');
    renderBentoStats();
    renderAlbumsSection();
  }

  function updateAlbumModalHeaderUI() {
    var st = appState.albumModal;
    var pickBtn = document.getElementById('agPickBtn');
    var emptyPickBtn = document.getElementById('agEmptyPickBtn');
    var delBtn = document.getElementById('agDeleteBtn');
    var searchRow = document.getElementById('agSearchRow');
    var uploadLabel = document.getElementById('agUploadBtnLabel');

    if (st.mode === 'ALBUM') {
      pickBtn.classList.remove('hidden');
      emptyPickBtn.classList.remove('hidden');
      searchRow.classList.add('hidden');
      uploadLabel.textContent = 'Upload ke Album';

      var alb = st.album;
      if (!alb) {
        document.getElementById('agModalMeta').textContent = 'Album Perjalanan';
        document.getElementById('agModalTitle').textContent = 'Memuat Album...';
        document.getElementById('agModalDesc').textContent = '';
        delBtn.classList.add('hidden');
        return;
      }

      document.getElementById('agModalMeta').textContent =
        'Album oleh ' + alb.authorNama + ' • ' + alb.photoCount + ' Foto, ' + alb.videoCount + ' Video';
      document.getElementById('agModalTitle').textContent = alb.namaAlbum;
      document.getElementById('agModalDesc').textContent = alb.deskripsi || 'Menampilkan seluruh foto dan video di dalam album ini.';
      if (alb.canDelete) {
        delBtn.classList.remove('hidden');
      } else {
        delBtn.classList.add('hidden');
      }
      return;
    }

    pickBtn.classList.add('hidden');
    emptyPickBtn.classList.add('hidden');
    delBtn.classList.add('hidden');
    searchRow.classList.remove('hidden');
    uploadLabel.textContent = 'Posting Momen';

    var metaTxt = 'Galeri Momen';
    var titleTxt = 'Semua Momen Perjalanan';
    var descTxt = 'Jelajahi, cari, dan filter seluruh foto maupun video perjalanan.';

    if (st.filterType === 'PHOTO') {
      metaTxt = 'Kategori Foto';
      titleTxt = 'Foto Perjalanan';
      descTxt = 'Seluruh koleksi foto momen perjalanan yang sudah diunggah.';
    } else if (st.filterType === 'VIDEO') {
      metaTxt = 'Kategori Video';
      titleTxt = 'Video Momen';
      descTxt = 'Seluruh koleksi video perjalanan yang siap diputar.';
    } else if (st.filterType === 'FAVORITE') {
      metaTxt = 'Koleksi Favorit';
      titleTxt = 'Favorit / Sorotan';
      descTxt = 'Kumpulan foto dan video yang Anda tandai sebagai favorit.';
    }
    if (st.query) {
      descTxt = 'Menampilkan hasil pencarian untuk "' + st.query + '".';
    }

    document.getElementById('agModalMeta').textContent = metaTxt;
    document.getElementById('agModalTitle').textContent = titleTxt;
    document.getElementById('agModalDesc').textContent = descTxt;
  }

  function applyModalSearch() {
    var st = appState.albumModal;
    st.query = document.getElementById('agSearchInput').value.trim();
    st.filterDate = document.getElementById('agDateInput').value;
    st.offset = 0;
    document.getElementById('agResetFilterBtn').classList.toggle('hidden', !(st.query || st.filterDate));
    updateAlbumModalHeaderUI();
    fetchAlbumModalData(false);
  }

  function resetModalSearch() {
    var st = appState.albumModal;
    st.query = '';
    st.filterDate = '';
    st.offset = 0;
    document.getElementById('agSearchInput').value = '';
    document.getElementById('agDateInput').value = '';
    document.getElementById('agResetFilterBtn').classList.add('hidden');
    updateAlbumModalHeaderUI();
    fetchAlbumModalData(false);
  }

  function updateAlbumModalFilterChips() {
    var chips = document.querySelectorAll('.ag-filter-chip');
    for (var i = 0; i < chips.length; i++) {
      var val = chips[i].getAttribute('data-ag-filter');
      if (val === appState.albumModal.filterType) {
        chips[i].classList.add('active');
      } else {
        chips[i].classList.remove('active');
      }
    }
  }

  function setAlbumModalFilter(filterName) {
    appState.albumModal.filterType = filterName;
    appState.albumModal.offset = 0;
    updateAlbumModalFilterChips();
    if (appState.albumModal.mode !== 'ALBUM') {
      updateAlbumModalHeaderUI();
      renderBentoStats();
    }
    fetchAlbumModalData(false);
  }

  function loadMoreAlbumModalPosts() {
    if (!appState.albumModal.hasMore) {
      return;
    }
    fetchAlbumModalData(true);
  }

  function fetchAlbumModalData(appendMode) {
    var st = appState.albumModal;
    if (!st.isOpen) {
      return;
    }
    if (st.mode === 'ALBUM' && !st.albumId) {
      return;
    }
    var targetOffset = appendMode ? st.offset : 0;
    var lmBtn = document.getElementById('agLoadMoreBtn');
    if (appendMode && lmBtn) {
      lmBtn.disabled = true;
      lmBtn.textContent = 'Memuat...';
    } else {
      document.getElementById('agResultMeta').textContent = 'Memuat momen...';
      document.getElementById('agEmptyState').classList.add('hidden');
      document.getElementById('agLoadMoreWrap').classList.add('hidden');
      document.getElementById('agGalleryGrid').innerHTML =
        '<div class="gallery-loading-span">' + buildLoadingStateHtml(st.mode === 'ALBUM' ? 'Memuat isi album...' : 'Memuat momen...') + '</div>';
    }

    google.script.run
      .withSuccessHandler(function (res) {
        if (lmBtn) {
          lmBtn.disabled = false;
          lmBtn.textContent = 'Muat Lebih Banyak';
        }
        if (!st.isOpen) {
          return;
        }
        if (res && res.authError) {
          closeAlbumGalleryModal();
          handleLogout();
          return;
        }
        if (!res || !res.ok) {
          showToast((res && res.message) || 'Gagal memuat momen.', true);
          return;
        }

        if (st.mode === 'ALBUM' && res.activeAlbum) {
          st.album = res.activeAlbum;
          updateAlbumModalHeaderUI();
        }
        st.hasMore = Boolean(res.hasMore);
        st.totalFiltered = res.totalFiltered || 0;
        if (appendMode) {
          st.posts = st.posts.concat(res.posts || []);
        } else {
          st.posts = res.posts || [];
        }
        st.offset = st.posts.length;
        renderAlbumModalGallery();
      })
      .withFailureHandler(function (err) {
        if (lmBtn) {
          lmBtn.disabled = false;
          lmBtn.textContent = 'Muat Lebih Banyak';
        }
        showToast('Gagal memuat momen: ' + (err.message || err), true);
      })
      .getDashboardData(appState.token, {
        filterAlbumId: st.mode === 'ALBUM' ? st.albumId : '',
        filterType: st.filterType,
        query: st.query,
        filterDate: st.filterDate,
        limit: 12,
        offset: targetOffset
      });
  }

  function renderAlbumModalGallery() {
    var st = appState.albumModal;
    var grid = document.getElementById('agGalleryGrid');
    var empty = document.getElementById('agEmptyState');
    var loadWrap = document.getElementById('agLoadMoreWrap');
    var meta = document.getElementById('agResultMeta');

    meta.textContent = 'Menampilkan ' + st.posts.length + ' dari ' + st.totalFiltered + ' momen';

    if (st.posts.length === 0) {
      grid.innerHTML = '';
      if (st.mode === 'ALBUM') {
        document.getElementById('agEmptyTitle').textContent = 'Album ini belum memiliki momen';
        document.getElementById('agEmptyDesc').textContent = 'Unggah banyak foto/video baru atau pilih dari momen yang sudah ada.';
      } else {
        document.getElementById('agEmptyTitle').textContent = 'Belum ada momen ditemukan';
        document.getElementById('agEmptyDesc').textContent = 'Coba ubah filter atau mulai posting foto/video baru.';
      }
      empty.classList.remove('hidden');
      loadWrap.classList.add('hidden');
      return;
    }

    empty.classList.add('hidden');
    var showChip = (st.mode !== 'ALBUM');
    var html = '';
    for (var i = 0; i < st.posts.length; i++) {
      html += buildMomentCardHtml(st.posts[i], showChip);
    }
    grid.innerHTML = html;

    if (st.hasMore) {
      loadWrap.classList.remove('hidden');
    } else {
      loadWrap.classList.add('hidden');
    }
  }

  function openUploadForActiveAlbum() {
    var targetId = (appState.albumModal.isOpen && appState.albumModal.mode === 'ALBUM') ? appState.albumModal.albumId : '';
    openUploadModal(targetId);
  }

  function openAlbumModal() {
    document.getElementById('albumForm').reset();
    document.getElementById('albumAlert').classList.add('hidden');
    document.getElementById('albumAlert').textContent = '';
    var btn = document.getElementById('albumSubmitBtn');
    btn.disabled = false;
    btn.textContent = 'Buat Album';
    document.getElementById('albumModal').classList.remove('hidden');
  }

  function closeAlbumModal() {
    document.getElementById('albumModal').classList.add('hidden');
  }

  function handleCreateAlbumSubmit(ev) {
    ev.preventDefault();
    var alertBox = document.getElementById('albumAlert');
    alertBox.classList.add('hidden');

    var namaAlbum = document.getElementById('albumNamaInput').value.trim();
    var deskripsi = document.getElementById('albumDescInput').value.trim();
    if (namaAlbum.length < 2) {
      alertBox.textContent = 'Nama album minimal 2 karakter.';
      alertBox.classList.remove('hidden');
      return;
    }

    var btn = document.getElementById('albumSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    google.script.run
      .withSuccessHandler(function (res) {
        btn.disabled = false;
        btn.textContent = 'Buat Album';
        if (res && res.authError) {
          closeAlbumModal();
          handleLogout();
          return;
        }
        if (res && res.ok) {
          closeAlbumModal();
          invalidateAllCaches();
          appState.offset = 0;
          fetchDashboardData(false);
          showToast(res.message || 'Album berhasil dibuat!');
          if (res.album && res.album.idAlbum) {
            appState.albums.unshift(res.album);
            openAlbumGalleryModal(res.album.idAlbum);
          }
        } else {
          alertBox.textContent = (res && res.message) || 'Gagal membuat album.';
          alertBox.classList.remove('hidden');
        }
      })
      .withFailureHandler(function (err) {
        btn.disabled = false;
        btn.textContent = 'Buat Album';
        alertBox.textContent = 'Kesalahan koneksi: ' + (err.message || err);
        alertBox.classList.remove('hidden');
      })
      .createAlbum(appState.token, { namaAlbum: namaAlbum, deskripsi: deskripsi });
  }

  function handleLightboxAlbumSave() {
    if (!appState.activeLightboxPost) {
      return;
    }
    var postId = appState.activeLightboxPost.idPost;
    var selectedAlb = document.getElementById('lbAlbumSelect').value || '';
    var btn = document.getElementById('lbSaveAlbumBtn');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    google.script.run
      .withSuccessHandler(function (res) {
        btn.disabled = false;
        btn.textContent = 'Simpan';
        if (res && res.authError) {
          closeLightbox();
          handleLogout();
          return;
        }
        if (res && res.ok) {
          appState.activeLightboxPost.idAlbum = res.idAlbum;
          appState.activeLightboxPost.albumNama = res.albumNama;
          var albBadge = document.getElementById('lbAlbumBadge');
          if (res.idAlbum && res.albumNama) {
            albBadge.textContent = res.albumNama;
            albBadge.classList.remove('hidden');
          } else {
            albBadge.classList.add('hidden');
          }
          invalidateAllCaches();
          appState.offset = 0;
          fetchDashboardData(false);
          if (appState.albumModal.isOpen) {
            fetchAlbumModalData(false);
          }
          if (appState.activePage === 'galeri') {
            fetchGalleryPageData(false);
          }
          showToast(res.message || 'Album diperbarui.');
        } else {
          showToast((res && res.message) || 'Gagal memperbarui album.', true);
        }
      })
      .withFailureHandler(function (err) {
        btn.disabled = false;
        btn.textContent = 'Simpan';
        showToast('Gagal menyimpan album: ' + (err.message || err), true);
      })
      .assignPostToAlbum(appState.token, postId, selectedAlb);
  }

  function openPickMediaModal() {
    var targetAlbumId = appState.albumModal.isOpen ? appState.albumModal.albumId : '';
    if (!targetAlbumId) {
      return;
    }
    appState.pickItemsList = [];
    appState.pickSelectedIds = {};

    var body = document.getElementById('pickMediaBody');
    var toolbar = document.getElementById('pickMediaToolbar');
    var footer = document.getElementById('pickMediaFooter');
    toolbar.classList.add('hidden');
    footer.classList.add('hidden');

    var albTitle = (appState.albumModal.album && appState.albumModal.album.namaAlbum) || 'Album';
    document.getElementById('pickMediaSub').textContent = 'Centang beberapa foto/video sekaligus untuk dimasukkan ke "' + albTitle + '"';
    body.innerHTML = buildLoadingStateHtml('Memuat daftar foto & video Anda...');
    document.getElementById('pickMediaModal').classList.remove('hidden');

    google.script.run
      .withSuccessHandler(function (res) {
        if (res && res.authError) {
          closePickMediaModal();
          handleLogout();
          return;
        }
        if (!res || !res.ok) {
          body.innerHTML = '<div class="albums-empty-box">Gagal memuat daftar momen Anda.</div>';
          return;
        }
        var items = res.items || [];
        appState.pickItemsList = items;
        if (items.length === 0) {
          body.innerHTML =
            '<div class="albums-empty-box">' +
            '<p>Semua foto & video Anda sudah berada di album ini, atau Anda belum mengunggah momen baru.</p>' +
            '<button type="button" class="cta-pill-btn" style="margin-top:10px;" onclick="closePickMediaModal(); openUploadForActiveAlbum();">+ Upload Banyak Foto/Video Baru</button>' +
            '</div>';
          return;
        }

        toolbar.classList.remove('hidden');
        footer.classList.remove('hidden');
        renderPickMediaRows();
      })
      .withFailureHandler(function (err) {
        body.innerHTML = '<div class="albums-empty-box">Gagal memuat: ' + escapeHtml(err.message || err) + '</div>';
      })
      .getMyMomentsForAlbumPicker(appState.token, targetAlbumId);
  }

  function renderPickMediaRows() {
    var body = document.getElementById('pickMediaBody');
    var items = appState.pickItemsList || [];
    var html = '';

    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var thumb = it.tipeMedia === 'VIDEO' ? it.thumbUrl : it.photoUrl;
      var curAlbInfo = it.albumNama ? ('Saat ini di: ' + it.albumNama) : 'Belum masuk album';
      var isChecked = Boolean(appState.pickSelectedIds[it.idPost]);

      html +=
        '<label class="pick-media-row' + (isChecked ? ' is-checked' : '') + '">' +
        '<input type="checkbox" class="pick-checkbox"' + (isChecked ? ' checked' : '') + ' onchange="togglePickMediaItem(\'' + escapeHtml(it.idPost) + '\', this.checked)">' +
        '<div class="pick-media-thumb">' +
        buildMediaImgTag(thumb, it.judul, it, true) +
        '</div>' +
        '<div class="pick-media-info">' +
        '<strong>' + escapeHtml(it.judul) + '</strong>' +
        '<span>' + escapeHtml(it.tipeMedia) + ' • ' + escapeHtml(it.tanggalPosting) + ' • ' + escapeHtml(curAlbInfo) + '</span>' +
        '</div>' +
        '</label>';
    }
    body.innerHTML = html;
    updatePickMediaCounter();
  }

  function togglePickMediaItem(postId, checked) {
    if (checked) {
      appState.pickSelectedIds[postId] = true;
    } else {
      delete appState.pickSelectedIds[postId];
    }
    renderPickMediaRows();
  }

  function toggleSelectAllPickMedia() {
    var items = appState.pickItemsList || [];
    var selectedCount = Object.keys(appState.pickSelectedIds).length;
    if (selectedCount === items.length) {
      appState.pickSelectedIds = {};
    } else {
      for (var i = 0; i < items.length; i++) {
        appState.pickSelectedIds[items[i].idPost] = true;
      }
    }
    renderPickMediaRows();
  }

  function updatePickMediaCounter() {
    var selectedCount = Object.keys(appState.pickSelectedIds).length;
    var total = (appState.pickItemsList || []).length;
    document.getElementById('pickSelectedCount').textContent = selectedCount + ' dari ' + total + ' momen dipilih';
    document.getElementById('pickSelectAllBtn').textContent = (selectedCount === total && total > 0) ? 'Batal Pilih Semua' : 'Pilih Semua';

    var subBtn = document.getElementById('pickBatchSubmitBtn');
    subBtn.disabled = selectedCount === 0;
    subBtn.textContent = selectedCount > 0 ? ('Masukkan ' + selectedCount + ' Momen ke Album') : 'Masukkan ke Album';
  }

  function closePickMediaModal() {
    document.getElementById('pickMediaModal').classList.add('hidden');
  }

  function submitPickMediaBatch() {
    var selectedIds = Object.keys(appState.pickSelectedIds || {});
    var targetAlbumId = appState.albumModal.isOpen ? appState.albumModal.albumId : '';
    if (!targetAlbumId || selectedIds.length === 0) {
      return;
    }
    var subBtn = document.getElementById('pickBatchSubmitBtn');
    subBtn.disabled = true;
    subBtn.textContent = 'Menyimpan ' + selectedIds.length + ' momen...';

    google.script.run
      .withSuccessHandler(function (res) {
        if (res && res.authError) {
          closePickMediaModal();
          handleLogout();
          return;
        }
        if (res && res.ok) {
          closePickMediaModal();
          invalidateAllCaches();
          appState.offset = 0;
          fetchDashboardData(false);
          if (appState.albumModal.isOpen) {
            fetchAlbumModalData(false);
          }
          if (appState.activePage === 'galeri') {
            fetchGalleryPageData(false);
          }
          showToast(res.message || 'Momen berhasil ditambahkan ke album.');
        } else {
          updatePickMediaCounter();
          showToast((res && res.message) || 'Gagal memasukkan momen ke album.', true);
        }
      })
      .withFailureHandler(function (err) {
        updatePickMediaCounter();
        showToast('Kesalahan: ' + (err.message || err), true);
      })
      .assignPostsToAlbumBatch(appState.token, selectedIds, targetAlbumId);
  }

  function askDeleteActiveAlbum() {
    document.getElementById('agDeleteBtn').classList.add('hidden');
    document.getElementById('agConfirmDeleteBox').classList.remove('hidden');
  }

  function cancelDeleteActiveAlbum() {
    var delBtn = document.getElementById('agDeleteBtn');
    var box = document.getElementById('agConfirmDeleteBox');
    if (delBtn && appState.albumModal.album && appState.albumModal.album.canDelete) {
      delBtn.classList.remove('hidden');
    }
    if (box) {
      box.classList.add('hidden');
    }
    var cBtn = document.getElementById('agConfirmDeleteBtn');
    if (cBtn) {
      cBtn.disabled = false;
      cBtn.textContent = 'Ya, Hapus Album';
    }
  }

  function confirmDeleteActiveAlbum() {
    var targetAlbumId = appState.albumModal.albumId;
    if (!targetAlbumId) {
      return;
    }
    var btn = document.getElementById('agConfirmDeleteBtn');
    btn.disabled = true;
    btn.textContent = 'Menghapus...';

    google.script.run
      .withSuccessHandler(function (res) {
        if (res && res.authError) {
          closeAlbumGalleryModal();
          handleLogout();
          return;
        }
        if (res && res.ok) {
          closeAlbumGalleryModal();
          invalidateAllCaches();
          appState.offset = 0;
          fetchDashboardData(false);
          if (appState.activePage === 'galeri') {
            fetchGalleryPageData(false);
          }
          showToast(res.message || 'Album dihapus.');
        } else {
          cancelDeleteActiveAlbum();
          showToast((res && res.message) || 'Gagal menghapus album.', true);
        }
      })
      .withFailureHandler(function (err) {
        cancelDeleteActiveAlbum();
        showToast('Gagal menghapus album: ' + (err.message || err), true);
      })
      .deleteAlbum(appState.token, targetAlbumId);
  }

  /* =========================================================
     PWA SERVICE WORKER & AUTO-FIT INSTALL BANNER
     ========================================================= */
  var PWA_DISMISS_STORAGE_KEY = 'olw_pwa_banner_dismissed_at';
  var PWA_DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

  function isStandalonePwaRunning() {
    var displayStandalone = false;
    try {
      displayStandalone = Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    } catch (e) {}
    return displayStandalone || window.navigator.standalone === true;
  }

  function isVercelPwaSupportedOrigin() {
    var hasGas = Boolean(window.google && window.google.script && window.google.script.run);
    var isHttp = String(window.location.protocol || '').indexOf('http') === 0;
    return isHttp && (Boolean(window.OLW_IS_VERCEL_BRIDGE) || !hasGas);
  }

  function isIosMobileBrowser() {
    var ua = String(window.navigator.userAgent || '').toLowerCase();
    return /iphone|ipad|ipod/.test(ua);
  }

  function isPwaBannerDismissedRecently() {
    try {
      var raw = window.localStorage.getItem(PWA_DISMISS_STORAGE_KEY);
      if (!raw) {
        return false;
      }
      var ts = Number(raw);
      return isFinite(ts) && (Date.now() - ts) < PWA_DISMISS_TTL_MS;
    } catch (e) {
      return false;
    }
  }

  function hidePwaInstallBanner() {
    var banner = document.getElementById('pwaInstallBanner');
    if (banner) {
      banner.classList.add('hidden');
    }
  }

  function showPwaInstallBanner(iosGuideMode) {
    if (isStandalonePwaRunning() || isPwaBannerDismissedRecently()) {
      return;
    }
    var banner = document.getElementById('pwaInstallBanner');
    var titleEl = document.getElementById('pwaBannerTitle');
    var descEl = document.getElementById('pwaBannerDesc');
    var actionBtn = document.getElementById('pwaInstallActionBtn');
    if (!banner) {
      return;
    }

    if (iosGuideMode) {
      if (titleEl) {
        titleEl.textContent = 'Pasang di Layar Utama';
      }
      if (descEl) {
        descEl.textContent = 'Ketuk Bagikan lalu pilih Tambah ke Layar Utama.';
      }
      if (actionBtn) {
        actionBtn.textContent = 'Panduan';
      }
    } else {
      if (titleEl) {
        titleEl.textContent = 'Pasang Our Little World';
      }
      if (descEl) {
        descEl.textContent = 'Akses cepat seperti aplikasi dari layar utama HP.';
      }
      if (actionBtn) {
        actionBtn.textContent = 'Pasang';
      }
    }
    banner.classList.remove('hidden');
  }

  function setupPwaInstallFlow() {
    if (!isVercelPwaSupportedOrigin()) {
      return;
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(function () {
        // Abaikan jika SW gagal registrasi di environment preview
      });
    }

    if (isStandalonePwaRunning()) {
      hidePwaInstallBanner();
      return;
    }

    var menuBtn = document.getElementById('pwaInstallMenuBtn');

    window.addEventListener('beforeinstallprompt', function (ev) {
      ev.preventDefault();
      appState.deferredInstallPrompt = ev;
      appState.isIosPwaMode = false;
      if (menuBtn) {
        menuBtn.classList.remove('hidden');
      }
      showPwaInstallBanner(false);
    });

    window.addEventListener('appinstalled', function () {
      appState.deferredInstallPrompt = null;
      hidePwaInstallBanner();
      if (menuBtn) {
        menuBtn.classList.add('hidden');
      }
      showToast('Our Little World berhasil dipasang di perangkat Anda!');
    });

    if (isIosMobileBrowser()) {
      setTimeout(function () {
        if (!appState.deferredInstallPrompt && !isStandalonePwaRunning()) {
          appState.isIosPwaMode = true;
          if (menuBtn) {
            menuBtn.classList.remove('hidden');
          }
          showPwaInstallBanner(true);
        }
      }, 1100);
    }
  }

  function promptPwaInstall() {
    if (appState.deferredInstallPrompt) {
      var deferred = appState.deferredInstallPrompt;
      appState.deferredInstallPrompt = null;
      deferred.prompt();
      if (deferred.userChoice && typeof deferred.userChoice.then === 'function') {
        deferred.userChoice.then(function (choiceResult) {
          if (choiceResult && choiceResult.outcome === 'accepted') {
            hidePwaInstallBanner();
            var menuBtn = document.getElementById('pwaInstallMenuBtn');
            if (menuBtn) {
              menuBtn.classList.add('hidden');
            }
          }
        }).catch(function () {});
      }
      return;
    }

    if (appState.isIosPwaMode || isIosMobileBrowser()) {
      showToast('Di Safari: ketuk ikon Bagikan (kotak + panah atas), lalu pilih "Tambah ke Layar Utama".');
      return;
    }

    showToast('Gunakan menu browser lalu pilih "Instal aplikasi" atau "Tambahkan ke layar utama".');
  }

  function dismissPwaInstallBanner() {
    hidePwaInstallBanner();
    try {
      window.localStorage.setItem(PWA_DISMISS_STORAGE_KEY, String(Date.now()));
    } catch (e) {}
  }

  /* =========================================================
     TOAST NOTIFICATION
     ========================================================= */
  function showToast(message, isError) {
    var container = document.getElementById('toastContainer');
    var toast = document.createElement('div');
    toast.className = 'toast-item' + (isError ? ' error' : '');
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(function () {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 3400);
  }