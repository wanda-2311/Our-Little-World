/**
 * code.gs — Backend Controller Our Little World (Google Apps Script)
 * Standar ZettBOT:
 * - Pembacaan kolom berbasis konstanta indeks (Index-Based Mapping)
 * - Penomoran ID sekuensial MAX + 1 dilindungi LockService
 * - Search, Filter, Pagination & Pintasan Harian dieksekusi di backend
 */

var COL_USERS = {
  ID: 0,
  USERNAME: 1,
  NAMA_LENGKAP: 2,
  PASSWORD_HASH: 3,
  SALT: 4,
  ROLE: 5,
  DIBUAT_PADA: 6
};

var COL_SESSIONS = {
  TOKEN: 0,
  ID_USER: 1,
  EXPIRED_AT: 2,
  DIBUAT_PADA: 3
};

var COL_POSTS = {
  ID: 0,
  ID_USER: 1,
  AUTHOR_NAMA: 2,
  TIPE_MEDIA: 3,
  JUDUL: 4,
  LOKASI: 5,
  CERITA: 6,
  DRIVE_FILE_ID: 7,
  MIME_TYPE: 8,
  UKURAN_BYTES: 9,
  TANGGAL_POSTING: 10,
  DIBUAT_PADA: 11,
  FAVORIT_OLEH: 12,
  ID_ALBUM: 13
};

var COL_ALBUMS = {
  ID: 0,
  ID_USER: 1,
  AUTHOR_NAMA: 2,
  NAMA_ALBUM: 3,
  DESKRIPSI: 4,
  DIBUAT_PADA: 5
};

var MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // Batas aman 20 MB untuk payload google.script.run
var SESSION_TTL_DAYS = 7;

/**
 * Entry point Web App Google Apps Script.
 */
function doGet() {
  ensureInitializedQuick_();
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('Our Little World')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Helper respons JSON untuk endpoint API Vercel / eksternal.
 */
function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Entry point JSON API (untuk frontend yang di-deploy di Vercel).
 * Menerima body text/plain JSON { action: 'namaFungsi', args: [...] } agar lolos CORS.
 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = String((body && body.action) || '').trim();
    var args = (body && Array.isArray(body.args)) ? body.args : [];

    var API_DISPATCH = {
      registerUser: registerUser,
      loginUser: loginUser,
      validateSession: validateSession,
      logoutUser: logoutUser,
      getDashboardData: getDashboardData,
      createPost: createPost,
      toggleFavorite: toggleFavorite,
      deletePost: deletePost,
      getPhotoFallbackDataUrl: getPhotoFallbackDataUrl,
      getVideoStreamChunk: getVideoStreamChunk,
      createAlbum: createAlbum,
      assignPostToAlbum: assignPostToAlbum,
      getMyMomentsForAlbumPicker: getMyMomentsForAlbumPicker,
      assignPostsToAlbumBatch: assignPostsToAlbumBatch,
      deleteAlbum: deleteAlbum
    };

    var handler = API_DISPATCH[action];
    if (typeof handler !== 'function') {
      return jsonResponse_({ ok: false, message: 'Aksi API tidak dikenal: ' + action });
    }

    var result = handler.apply(null, args);
    return jsonResponse_(result);
  } catch (err) {
    return jsonResponse_({
      ok: false,
      message: 'Kesalahan server API: ' + (err && err.message ? err.message : String(err))
    });
  }
}

/**
 * Menyisipkan file HTML parsial (css.html, js.html) ke dalam index.html.
 * @param {string} filename
 * @return {string}
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Memastikan sheet minimal tersedia sebelum request diproses.
 */
function ensureInitializedQuick_() {
  var ss = getAppSpreadsheet_();
  var postSheet = ss.getSheetByName('Posts');
  if (!ss.getSheetByName('Users') || !ss.getSheetByName('Sessions') || !postSheet || !ss.getSheetByName('Albums') || postSheet.getLastColumn() < 14) {
    setupDatabase();
  }
}

/**
 * Helper format tanggal YYYYMM dan YYYYMMDD sesuai zona waktu Script.
 */
function getYearMonthStr_(dateObj) {
  return Utilities.formatDate(dateObj || new Date(), Session.getScriptTimeZone(), 'yyyyMM');
}

function getDateStr_(dateObj) {
  return Utilities.formatDate(dateObj || new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function getCompactDateStr_(dateObj) {
  return Utilities.formatDate(dateObj || new Date(), Session.getScriptTimeZone(), 'yyyyMMdd');
}

/**
 * Hash password SHA-256 + salt.
 */
function hashPasswordWithSalt_(password, salt) {
  var raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt) + ':' + String(password),
    Utilities.Charset.UTF_8
  );
  var hex = [];
  for (var i = 0; i < raw.length; i++) {
    var byteVal = (raw[i] + 256) % 256;
    var byteHex = byteVal.toString(16);
    if (byteHex.length === 1) {
      byteHex = '0' + byteHex;
    }
    hex.push(byteHex);
  }
  return hex.join('');
}

/**
 * Generator ID sekuensial unik berbasis MAX + 1 (aman saat ada baris terhapus).
 */
function generateNextSequentialId_(sheet, colIndex, prefixWithDash) {
  var lastRow = sheet.getLastRow();
  var maxNum = 0;

  if (lastRow > 1) {
    var values = sheet.getRange(2, colIndex + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < values.length; i++) {
      var idVal = String(values[i][0] || '').trim();
      if (idVal.indexOf(prefixWithDash) === 0) {
        var suffix = idVal.substring(prefixWithDash.length);
        var parsed = parseInt(suffix, 10);
        if (!isNaN(parsed) && parsed > maxNum) {
          maxNum = parsed;
        }
      }
    }
  }

  var nextNum = maxNum + 1;
  var padded = ('000' + nextNum).slice(-3);
  if (nextNum >= 1000) {
    padded = String(nextNum);
  }
  return prefixWithDash + padded;
}

/**
 * Membuat dan menyimpan token sesi baru di sheet Sessions.
 */
function createSessionForUser_(ss, idUser) {
  var sessionSheet = ss.getSheetByName('Sessions');
  var token = Utilities.getUuid() + '-' + Utilities.getUuid().substring(0, 8);
  var now = new Date();
  var expired = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  // Bersihkan sesi yang sudah kadaluwarsa milik user atau sistem secara berkala
  cleanupExpiredSessions_(sessionSheet, now);

  sessionSheet.appendRow([
    token,
    idUser,
    expired.toISOString(),
    now.toISOString()
  ]);

  return token;
}

function cleanupExpiredSessions_(sessionSheet, nowDate) {
  var lastRow = sessionSheet.getLastRow();
  if (lastRow <= 1) {
    return;
  }
  var data = sessionSheet.getRange(2, 1, lastRow - 1, 4).getValues();
  for (var i = data.length - 1; i >= 0; i--) {
    var expStr = String(data[i][COL_SESSIONS.EXPIRED_AT] || '');
    var expTime = Date.parse(expStr);
    if (!expTime || expTime < nowDate.getTime()) {
      sessionSheet.deleteRow(i + 2);
    }
  }
}

/**
 * Memvalidasi token sesi dan mengembalikan profil user aktif atau null.
 */
function getAuthenticatedUser_(ss, token) {
  if (!token) {
    return null;
  }
  var cleanToken = String(token).trim();
  if (!cleanToken) {
    return null;
  }

  var sessionSheet = ss.getSheetByName('Sessions');
  var sLastRow = sessionSheet.getLastRow();
  if (sLastRow <= 1) {
    return null;
  }

  var sessions = sessionSheet.getRange(2, 1, sLastRow - 1, 4).getValues();
  var matchedUserId = null;
  var nowMs = new Date().getTime();

  for (var i = sessions.length - 1; i >= 0; i--) {
    if (String(sessions[i][COL_SESSIONS.TOKEN]) === cleanToken) {
      var expMs = Date.parse(String(sessions[i][COL_SESSIONS.EXPIRED_AT] || ''));
      if (expMs && expMs >= nowMs) {
        matchedUserId = String(sessions[i][COL_SESSIONS.ID_USER]);
      } else {
        sessionSheet.deleteRow(i + 2);
      }
      break;
    }
  }

  if (!matchedUserId) {
    return null;
  }

  var userSheet = ss.getSheetByName('Users');
  var uLastRow = userSheet.getLastRow();
  if (uLastRow <= 1) {
    return null;
  }

  var users = userSheet.getRange(2, 1, uLastRow - 1, 7).getValues();
  for (var u = 0; u < users.length; u++) {
    if (String(users[u][COL_USERS.ID]) === matchedUserId) {
      return {
        idUser: String(users[u][COL_USERS.ID]),
        username: String(users[u][COL_USERS.USERNAME]),
        namaLengkap: String(users[u][COL_USERS.NAMA_LENGKAP]),
        role: String(users[u][COL_USERS.ROLE] || 'USER')
      };
    }
  }

  return null;
}

/**
 * API: Daftar akun baru langsung dari halaman Login.
 */
function registerUser(payload) {
  ensureInitializedQuick_();
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var username = String((payload && payload.username) || '').trim().toLowerCase();
    var namaLengkap = String((payload && payload.namaLengkap) || '').trim();
    var password = String((payload && payload.password) || '');

    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return {
        ok: false,
        message: 'Username harus 3-24 karakter (hanya huruf kecil, angka, atau garis bawah tanpa spasi).'
      };
    }
    if (namaLengkap.length < 2 || namaLengkap.length > 60) {
      return {
        ok: false,
        message: 'Nama tampilan harus antara 2 sampai 60 karakter.'
      };
    }
    if (password.length < 6) {
      return {
        ok: false,
        message: 'Password minimal 6 karakter.'
      };
    }

    var ss = getAppSpreadsheet_();
    var userSheet = ss.getSheetByName('Users');
    var lastRow = userSheet.getLastRow();

    if (lastRow > 1) {
      var existing = userSheet.getRange(2, 1, lastRow - 1, 7).getValues();
      for (var i = 0; i < existing.length; i++) {
        if (String(existing[i][COL_USERS.USERNAME]).trim().toLowerCase() === username) {
          return {
            ok: false,
            message: 'Username "' + username + '" sudah terpakai. Silakan pilih username lain.'
          };
        }
      }
    }

    var newId = generateNextSequentialId_(userSheet, COL_USERS.ID, 'USR-' + getYearMonthStr_() + '-');
    var salt = Utilities.getUuid().replace(/-/g, '').substring(0, 12);
    var hash = hashPasswordWithSalt_(password, salt);
    var nowIso = new Date().toISOString();

    userSheet.appendRow([
      newId,
      username,
      namaLengkap,
      hash,
      salt,
      'USER',
      nowIso
    ]);

    var token = createSessionForUser_(ss, newId);

    return {
      ok: true,
      token: token,
      user: {
        idUser: newId,
        username: username,
        namaLengkap: namaLengkap,
        role: 'USER'
      }
    };
  } catch (err) {
    return {
      ok: false,
      message: 'Gagal mendaftarkan akun: ' + err.message
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Masuk (Login) dengan Username & Password.
 */
function loginUser(payload) {
  ensureInitializedQuick_();
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var username = String((payload && payload.username) || '').trim().toLowerCase();
    var password = String((payload && payload.password) || '');

    if (!username || !password) {
      return { ok: false, message: 'Username dan password wajib diisi.' };
    }

    var ss = getAppSpreadsheet_();
    var userSheet = ss.getSheetByName('Users');
    var lastRow = userSheet.getLastRow();
    if (lastRow <= 1) {
      return { ok: false, message: 'Belum ada akun terdaftar. Silakan daftar terlebih dahulu.' };
    }

    var users = userSheet.getRange(2, 1, lastRow - 1, 7).getValues();
    var foundRow = null;
    for (var i = 0; i < users.length; i++) {
      if (String(users[i][COL_USERS.USERNAME]).trim().toLowerCase() === username) {
        foundRow = users[i];
        break;
      }
    }

    if (!foundRow) {
      return { ok: false, message: 'Username atau password tidak sesuai.' };
    }

    var salt = String(foundRow[COL_USERS.SALT] || '');
    var expectedHash = String(foundRow[COL_USERS.PASSWORD_HASH] || '');
    var actualHash = hashPasswordWithSalt_(password, salt);

    if (actualHash !== expectedHash) {
      return { ok: false, message: 'Username atau password tidak sesuai.' };
    }

    var userObj = {
      idUser: String(foundRow[COL_USERS.ID]),
      username: String(foundRow[COL_USERS.USERNAME]),
      namaLengkap: String(foundRow[COL_USERS.NAMA_LENGKAP]),
      role: String(foundRow[COL_USERS.ROLE] || 'USER')
    };

    var token = createSessionForUser_(ss, userObj.idUser);

    return {
      ok: true,
      token: token,
      user: userObj
    };
  } catch (err) {
    return { ok: false, message: 'Gagal memproses login: ' + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Cek validitas sesi saat aplikasi dibuka ulang / di-refresh.
 */
function validateSession(token) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false };
  }
  return { ok: true, user: user };
}

/**
 * API: Keluar (Logout) dan hapus token sesi.
 */
function logoutUser(token) {
  try {
    var cleanToken = String(token || '').trim();
    if (!cleanToken) {
      return { ok: true };
    }
    var ss = getAppSpreadsheet_();
    var sessionSheet = ss.getSheetByName('Sessions');
    var lastRow = sessionSheet.getLastRow();
    if (lastRow > 1) {
      var data = sessionSheet.getRange(2, 1, lastRow - 1, 4).getValues();
      for (var i = data.length - 1; i >= 0; i--) {
        if (String(data[i][COL_SESSIONS.TOKEN]) === cleanToken) {
          sessionSheet.deleteRow(i + 2);
        }
      }
    }
    return { ok: true };
  } catch (err) {
    return { ok: true };
  }
}

/**
 * Mengambil peta album { IdAlbum: { ... } } dari sheet Albums.
 */
function getAlbumMap_(ss, currentUser) {
  var albumSheet = ss.getSheetByName('Albums');
  var map = {};
  var orderedList = [];
  if (!albumSheet || albumSheet.getLastRow() <= 1) {
    return { map: map, list: orderedList };
  }

  var rows = albumSheet.getRange(2, 1, albumSheet.getLastRow() - 1, 6).getValues();
  for (var i = rows.length - 1; i >= 0; i--) {
    var idAlb = String(rows[i][COL_ALBUMS.ID] || '').trim();
    if (!idAlb) {
      continue;
    }
    var ownerId = String(rows[i][COL_ALBUMS.ID_USER] || '');
    var canDelete = currentUser && (ownerId === currentUser.idUser || currentUser.role === 'ADMIN');
    var albObj = {
      idAlbum: idAlb,
      idUser: ownerId,
      authorNama: String(rows[i][COL_ALBUMS.AUTHOR_NAMA] || 'Traveler'),
      namaAlbum: String(rows[i][COL_ALBUMS.NAMA_ALBUM] || 'Tanpa Judul'),
      deskripsi: String(rows[i][COL_ALBUMS.DESKRIPSI] || ''),
      dibuatPada: String(rows[i][COL_ALBUMS.DIBUAT_PADA] || ''),
      canDelete: Boolean(canDelete),
      itemCount: 0,
      photoCount: 0,
      videoCount: 0,
      coverPost: null
    };
    map[idAlb] = albObj;
    orderedList.push(albObj);
  }
  return { map: map, list: orderedList };
}

/**
 * Mengubah baris sheet Posts menjadi objek JSON aman untuk frontend.
 */
function formatPostRow_(row, currentUser, albumMap) {
  var favList = [];
  try {
    var parsed = JSON.parse(String(row[COL_POSTS.FAVORIT_OLEH] || '[]'));
    if (Array.isArray(parsed)) {
      favList = parsed;
    }
  } catch (e) {
    favList = [];
  }

  var driveId = String(row[COL_POSTS.DRIVE_FILE_ID] || '');
  var tipeMedia = String(row[COL_POSTS.TIPE_MEDIA] || 'PHOTO');
  var ownerId = String(row[COL_POSTS.ID_USER] || '');
  var isOwner = currentUser && (ownerId === currentUser.idUser || currentUser.role === 'ADMIN');
  var isFavorited = currentUser ? (favList.indexOf(currentUser.idUser) !== -1) : false;
  var idAlbum = String(row[COL_POSTS.ID_ALBUM] || '').trim();
  var albumNama = (albumMap && idAlbum && albumMap[idAlbum]) ? albumMap[idAlbum].namaAlbum : '';

  // Normalisasi tanggal posting agar tetap string YYYY-MM-DD meski Google Sheets memformatnya sebagai Date
  var rawTanggal = row[COL_POSTS.TANGGAL_POSTING];
  var tanggalPosting = '';
  if (rawTanggal instanceof Date) {
    tanggalPosting = getDateStr_(rawTanggal);
  } else {
    tanggalPosting = String(rawTanggal || '').substring(0, 10);
  }

  return {
    idPost: String(row[COL_POSTS.ID] || ''),
    idUser: ownerId,
    authorNama: String(row[COL_POSTS.AUTHOR_NAMA] || 'Traveler'),
    tipeMedia: tipeMedia,
    judul: String(row[COL_POSTS.JUDUL] || ''),
    lokasi: String(row[COL_POSTS.LOKASI] || ''),
    cerita: String(row[COL_POSTS.CERITA] || ''),
    driveFileId: driveId,
    mimeType: String(row[COL_POSTS.MIME_TYPE] || ''),
    ukuranBytes: Number(row[COL_POSTS.UKURAN_BYTES] || 0),
    tanggalPosting: tanggalPosting,
    dibuatPada: String(row[COL_POSTS.DIBUAT_PADA] || ''),
    favoriteCount: favList.length,
    isFavorited: isFavorited,
    canDelete: Boolean(isOwner),
    idAlbum: idAlbum,
    albumNama: albumNama,
    photoUrl: 'https://drive.google.com/thumbnail?id=' + driveId + '&sz=w1000',
    lh3Url: 'https://lh3.googleusercontent.com/d/' + driveId + '=w1000',
    thumbUrl: 'https://drive.google.com/thumbnail?id=' + driveId + '&sz=w800',
    videoEmbedUrl: 'https://drive.google.com/file/d/' + driveId + '/preview',
    driveViewUrl: 'https://drive.google.com/file/d/' + driveId + '/view',
    downloadUrl: 'https://drive.google.com/uc?export=download&id=' + driveId
  };
}

/**
 * Hash deterministik sederhana untuk merotasi daftar Sorotan secara konsisten per tanggal.
 */
function seededScoreForDay_(dateStr, idStr) {
  var input = String(dateStr) + ':' + String(idStr);
  var h = 2166136261;
  for (var i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h;
}

/**
 * Membangun daftar Sorotan harian otomatis dari seluruh foto & video yang sudah ada.
 * Jika ada unggahan baru pada hari ini, item tersebut tampil di awal dan sisanya
 * diisi rotasi harian dari momen-momen sebelumnya.
 */
function buildDailySorotanItems_(allFormatted, todayStr, maxCount) {
  if (!allFormatted || allFormatted.length === 0) {
    return [];
  }
  var todayItems = [];
  var olderItems = [];
  for (var i = 0; i < allFormatted.length; i++) {
    var item = allFormatted[i];
    if (item.tanggalPosting === todayStr) {
      todayItems.push(item);
    } else {
      olderItems.push(item);
    }
  }

  olderItems.sort(function(a, b) {
    var sa = seededScoreForDay_(todayStr, a.idPost);
    var sb = seededScoreForDay_(todayStr, b.idPost);
    return sa < sb ? -1 : (sa > sb ? 1 : 0);
  });

  var combined = todayItems.concat(olderItems);
  return combined.slice(0, maxCount || 10);
}

/**
 * API: Mengambil data dashboard, Sorotan Harian Otomatis, Daftar Album, Statistik 3 Kartu,
 * Sorotan Utama, dan Galeri dengan Search, Filter & Pagination di backend.
 */
function getDashboardData(token, params) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi berakhir. Silakan masuk kembali.' };
  }

  var opts = params || {};
  var query = String(opts.query || '').trim().toLowerCase();
  var filterType = String(opts.filterType || 'ALL').toUpperCase();
  var filterDate = String(opts.filterDate || '').trim();
  var filterAlbumId = String(opts.filterAlbumId || '').trim();
  var limit = Math.min(Math.max(parseInt(opts.limit, 10) || 12, 1), 40);
  var offset = Math.max(parseInt(opts.offset, 10) || 0, 0);

  var todayStr = getDateStr_(new Date());
  var requestedShortcutDate = String(opts.shortcutDate || 'AUTO').trim();
  var shortcutDate = requestedShortcutDate || 'AUTO';

  var albumBundle = getAlbumMap_(ss, user);
  var albumMap = albumBundle.map;

  var postSheet = ss.getSheetByName('Posts');
  var lastRow = postSheet.getLastRow();
  var allFormatted = [];

  if (lastRow > 1) {
    var rows = postSheet.getRange(2, 1, lastRow - 1, 14).getValues();
    // Urutkan terbaru di atas (dari baris terbawah ke atas)
    for (var i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i][COL_POSTS.ID] || '').trim()) {
        allFormatted.push(formatPostRow_(rows[i], user, albumMap));
      }
    }
  }

  var totalPhotos = 0;
  var totalVideos = 0;
  var totalFavorites = 0;
  var todayCount = 0;
  var dateShortcuts = [];
  var dateSet = {};

  var featuredCandidate = null;
  var latestFavorite = null;

  for (var p = 0; p < allFormatted.length; p++) {
    var item = allFormatted[p];
    if (item.tipeMedia === 'VIDEO') {
      totalVideos++;
    } else {
      totalPhotos++;
    }
    if (item.isFavorited) {
      totalFavorites++;
    }
    if (item.favoriteCount > 0 && !latestFavorite) {
      latestFavorite = item;
    }
    if (!featuredCandidate) {
      featuredCandidate = item;
    }
    if (item.tanggalPosting) {
      dateSet[item.tanggalPosting] = true;
    }
    if (item.tanggalPosting === todayStr) {
      todayCount++;
    }
    if (shortcutDate !== 'AUTO' && item.tanggalPosting === shortcutDate) {
      dateShortcuts.push(item);
    }

    if (item.idAlbum && albumMap[item.idAlbum]) {
      var alb = albumMap[item.idAlbum];
      alb.itemCount += 1;
      if (item.tipeMedia === 'VIDEO') {
        alb.videoCount += 1;
      } else {
        alb.photoCount += 1;
      }
      if (!alb.coverPost) {
        alb.coverPost = {
          idPost: item.idPost,
          tipeMedia: item.tipeMedia,
          driveFileId: item.driveFileId,
          photoUrl: item.photoUrl,
          lh3Url: item.lh3Url,
          thumbUrl: item.thumbUrl
        };
      }
    }
  }

  var availableDates = Object.keys(dateSet).sort(function(a, b) {
    return a < b ? 1 : (a > b ? -1 : 0);
  });

  var dailyAutoSorotan = buildDailySorotanItems_(allFormatted, todayStr, 10);
  var dailyShortcuts = (shortcutDate === 'AUTO') ? dailyAutoSorotan : dateShortcuts;

  // Eksekusi Search & Filter murni di backend
  var filtered = [];
  for (var f = 0; f < allFormatted.length; f++) {
    var post = allFormatted[f];

    if (filterAlbumId && post.idAlbum !== filterAlbumId) {
      continue;
    }
    if (filterType === 'PHOTO' && post.tipeMedia !== 'PHOTO') {
      continue;
    }
    if (filterType === 'VIDEO' && post.tipeMedia !== 'VIDEO') {
      continue;
    }
    if (filterType === 'FAVORITE' && !post.isFavorited) {
      continue;
    }
    if (filterDate && post.tanggalPosting !== filterDate) {
      continue;
    }
    if (query) {
      var haystack = (
        post.judul + ' ' +
        post.lokasi + ' ' +
        post.cerita + ' ' +
        post.authorNama + ' ' +
        post.albumNama + ' ' +
        post.tanggalPosting
      ).toLowerCase();
      if (haystack.indexOf(query) === -1) {
        continue;
      }
    }
    filtered.push(post);
  }

  var totalFiltered = filtered.length;
  var paged = filtered.slice(offset, offset + limit);
  var dailyFeatured = (dailyAutoSorotan.length > 0) ? dailyAutoSorotan[0] : (latestFavorite || featuredCandidate);

  return {
    ok: true,
    user: user,
    todayStr: todayStr,
    shortcutDate: shortcutDate,
    availableDates: availableDates.slice(0, 12),
    dailyShortcuts: dailyShortcuts,
    albums: albumBundle.list,
    activeAlbum: (filterAlbumId && albumMap[filterAlbumId]) ? albumMap[filterAlbumId] : null,
    featuredPost: dailyFeatured,
    stats: {
      totalAll: allFormatted.length,
      totalPhotos: totalPhotos,
      totalVideos: totalVideos,
      totalFavorites: totalFavorites,
      todayCount: todayCount,
      totalAlbums: albumBundle.list.length
    },
    posts: paged,
    totalFiltered: totalFiltered,
    hasMore: (offset + paged.length) < totalFiltered
  };
}

/**
 * API: Mengunggah foto atau video baru ke Google Drive dan mencatatnya ke Google Sheets.
 */
function createPost(token, payload) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi Anda telah berakhir. Silakan masuk ulang.' };
  }

  if (!payload || !payload.base64Data || !payload.mimeType) {
    return { ok: false, message: 'File foto atau video wajib dipilih.' };
  }

  var judul = String(payload.judul || '').trim();
  var lokasi = String(payload.lokasi || '').trim();
  var cerita = String(payload.cerita || '').trim();
  var mimeType = String(payload.mimeType || '').trim().toLowerCase();
  var fileName = String(payload.fileName || 'momen').replace(/[^a-zA-Z0-9._-]/g, '_');

  if (judul.length < 2 || judul.length > 100) {
    return { ok: false, message: 'Judul momen harus 2 sampai 100 karakter.' };
  }
  if (lokasi.length > 100) {
    return { ok: false, message: 'Lokasi maksimal 100 karakter.' };
  }
  if (cerita.length > 600) {
    return { ok: false, message: 'Cerita singkat maksimal 600 karakter.' };
  }

  var isVideo = mimeType.indexOf('video/') === 0;
  var isPhoto = mimeType.indexOf('image/') === 0;
  if (!isVideo && !isPhoto) {
    return { ok: false, message: 'Format file tidak didukung. Gunakan file foto atau video.' };
  }

  var rawB64 = String(payload.base64Data || '').trim();
  var prefixMatch = rawB64.indexOf('base64,');
  if (prefixMatch !== -1) {
    rawB64 = rawB64.substring(prefixMatch + 7);
  }
  rawB64 = rawB64.replace(/\s+/g, '');

  var rawBytes;
  try {
    rawBytes = Utilities.base64Decode(rawB64);
  } catch (decodeErr) {
    return {
      ok: false,
      message: 'Data file tidak valid untuk diunggah: ' + decodeErr.message
    };
  }

  if (!rawBytes || rawBytes.length === 0) {
    return {
      ok: false,
      message: 'Data file kosong atau gagal terbaca.'
    };
  }

  if (rawBytes.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      message: 'Ukuran file melebihi batas aman 20 MB untuk Google Apps Script.'
    };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var postSheet = ss.getSheetByName('Posts');
    var now = new Date();
    var compactDate = getCompactDateStr_(now);
    var tanggalPosting = getDateStr_(now);
    var newId = generateNextSequentialId_(postSheet, COL_POSTS.ID, 'MOM-' + compactDate + '-');

    var folder = getOrCreateMediaFolder_();
    var blob = Utilities.newBlob(rawBytes, mimeType, newId + '_' + fileName);
    var driveFile = folder.createFile(blob);

    // Beri izin lihat agar foto & video embed tampil lancar di laptop/HP
    try {
      driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      // Tetap lanjut jika kebijakan domain membatasi sharing publik
    }

    var albumBundle = getAlbumMap_(ss, user);
    var requestedAlbumId = String(payload.albumId || '').trim();
    var validAlbumId = (requestedAlbumId && albumBundle.map[requestedAlbumId]) ? requestedAlbumId : '';

    var tipeMedia = isVideo ? 'VIDEO' : 'PHOTO';
    var rowData = [
      newId,
      user.idUser,
      user.namaLengkap,
      tipeMedia,
      judul,
      lokasi || 'Dalam Perjalanan',
      cerita,
      driveFile.getId(),
      mimeType,
      rawBytes.length,
      tanggalPosting,
      now.toISOString(),
      '[]',
      validAlbumId
    ];

    postSheet.appendRow(rowData);

    return {
      ok: true,
      post: formatPostRow_(rowData, user, albumBundle.map),
      message: validAlbumId ? 'Momen berhasil ditambahkan ke album & Pintasan Hari Ini!' : 'Momen berhasil dipublikasikan dan ditambahkan ke Pintasan Hari Ini!'
    };
  } catch (err) {
    return {
      ok: false,
      message: 'Gagal mengunggah momen: ' + err.message
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Menandai / membatalkan status Favorit pada suatu momen.
 */
function toggleFavorite(token, postId) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi berakhir. Silakan login kembali.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var postSheet = ss.getSheetByName('Posts');
    var lastRow = postSheet.getLastRow();
    if (lastRow <= 1) {
      return { ok: false, message: 'Data postingan tidak ditemukan.' };
    }

    var rows = postSheet.getRange(2, 1, lastRow - 1, 14).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_POSTS.ID]) === String(postId)) {
        var favList = [];
        try {
          var parsed = JSON.parse(String(rows[i][COL_POSTS.FAVORIT_OLEH] || '[]'));
          if (Array.isArray(parsed)) {
            favList = parsed;
          }
        } catch (e) {
          favList = [];
        }

        var idx = favList.indexOf(user.idUser);
        var isFavorited = false;
        if (idx === -1) {
          favList.push(user.idUser);
          isFavorited = true;
        } else {
          favList.splice(idx, 1);
          isFavorited = false;
        }

        postSheet.getRange(i + 2, COL_POSTS.FAVORIT_OLEH + 1).setValue(JSON.stringify(favList));

        return {
          ok: true,
          postId: String(postId),
          isFavorited: isFavorited,
          favoriteCount: favList.length
        };
      }
    }

    return { ok: false, message: 'Momen tidak ditemukan.' };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Menghapus foto/video (hanya oleh pemilik atau ADMIN) dari Sheets dan Drive.
 */
function deletePost(token, postId) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi berakhir. Silakan login kembali.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var postSheet = ss.getSheetByName('Posts');
    var lastRow = postSheet.getLastRow();
    if (lastRow <= 1) {
      return { ok: false, message: 'Postingan tidak ditemukan.' };
    }

    var rows = postSheet.getRange(2, 1, lastRow - 1, 14).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_POSTS.ID]) === String(postId)) {
        var ownerId = String(rows[i][COL_POSTS.ID_USER]);
        if (ownerId !== user.idUser && user.role !== 'ADMIN') {
          return {
            ok: false,
            message: 'Anda hanya dapat menghapus foto atau video yang Anda posting sendiri.'
          };
        }

        var driveFileId = String(rows[i][COL_POSTS.DRIVE_FILE_ID] || '');
        if (driveFileId) {
          try {
            DriveApp.getFileById(driveFileId).setTrashed(true);
          } catch (driveErr) {
            // Tetap hapus catatan sheet walau file Drive sudah terhapus manual
          }
        }

        postSheet.deleteRow(i + 2);
        return {
          ok: true,
          postId: String(postId),
          message: 'Momen berhasil dihapus.'
        };
      }
    }

    return { ok: false, message: 'Momen tidak ditemukan atau sudah dihapus.' };
  } catch (err) {
    return { ok: false, message: 'Gagal menghapus momen: ' + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API Fallback: Mengambil Data URL gambar langsung via DriveApp jika akses CDN Drive
 * dibatasi oleh kebijakan domain organisasi.
 */
function getPhotoFallbackDataUrl(token, fileId) {
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user || !fileId) {
    return { ok: false };
  }

  try {
    var file = DriveApp.getFileById(String(fileId));
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      // Tetap lanjut bila domain membatasi sharing publik
    }
    var blob = file.getBlob();
    var contentType = String(blob.getContentType() || '');
    if (contentType.indexOf('image/') !== 0) {
      return { ok: false };
    }
    var bytes = blob.getBytes();
    if (bytes.length > 6 * 1024 * 1024) {
      return { ok: false };
    }
    var b64 = Utilities.base64Encode(bytes);
    return {
      ok: true,
      dataUrl: 'data:' + contentType + ';base64,' + b64
    };
  } catch (err) {
    return { ok: false };
  }
}

/**
 * API Video Stream: Mengirim potongan byte video secara bertahap (chunked)
 * agar video dapat diputar langsung dengan pemutar HTML5 <video> di dalam
 * iframe Apps Script tanpa menunggu transcoding /preview Google Drive.
 */
function getVideoStreamChunk(token, fileId, offset, chunkSize) {
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi berakhir. Silakan login kembali.' };
  }
  if (!fileId) {
    return { ok: false, message: 'ID file video tidak valid.' };
  }

  try {
    var file = DriveApp.getFileById(String(fileId));
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      // Tetap lanjut bila domain membatasi sharing publik
    }
    var blob = file.getBlob();
    var allBytes = blob.getBytes();
    var totalBytes = allBytes.length;

    var safeOffset = Math.max(parseInt(offset, 10) || 0, 0);
    var safeChunkSize = Math.min(Math.max(parseInt(chunkSize, 10) || (1536 * 1024), 256 * 1024), 2 * 1024 * 1024);
    var safeEnd = Math.min(safeOffset + safeChunkSize, totalBytes);

    var sliceBytes;
    if (typeof allBytes.slice === 'function') {
      sliceBytes = allBytes.slice(safeOffset, safeEnd);
    } else {
      sliceBytes = [];
      for (var i = safeOffset; i < safeEnd; i++) {
        sliceBytes.push(allBytes[i]);
      }
    }

    var b64Chunk = Utilities.base64Encode(sliceBytes);
    var mimeType = String(blob.getContentType() || 'video/mp4');
    if (mimeType.indexOf('video/') !== 0) {
      mimeType = 'video/mp4';
    }

    return {
      ok: true,
      base64Chunk: b64Chunk,
      mimeType: mimeType,
      totalBytes: totalBytes,
      nextOffset: safeEnd,
      done: safeEnd >= totalBytes
    };
  } catch (err) {
    return {
      ok: false,
      message: 'Gagal memuat aliran video: ' + err.message
    };
  }
}

/**
 * API: Membuat album perjalanan baru.
 */
function createAlbum(token, payload) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi berakhir. Silakan masuk kembali.' };
  }

  var namaAlbum = String((payload && payload.namaAlbum) || '').trim();
  var deskripsi = String((payload && payload.deskripsi) || '').trim();

  if (namaAlbum.length < 2 || namaAlbum.length > 60) {
    return { ok: false, message: 'Nama album harus antara 2 sampai 60 karakter.' };
  }
  if (deskripsi.length > 200) {
    return { ok: false, message: 'Deskripsi album maksimal 200 karakter.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var albumSheet = ss.getSheetByName('Albums');
    var newId = generateNextSequentialId_(albumSheet, COL_ALBUMS.ID, 'ALB-' + getYearMonthStr_() + '-');
    var nowIso = new Date().toISOString();

    albumSheet.appendRow([
      newId,
      user.idUser,
      user.namaLengkap,
      namaAlbum,
      deskripsi,
      nowIso
    ]);

    return {
      ok: true,
      album: {
        idAlbum: newId,
        idUser: user.idUser,
        authorNama: user.namaLengkap,
        namaAlbum: namaAlbum,
        deskripsi: deskripsi,
        dibuatPada: nowIso,
        canDelete: true,
        itemCount: 0,
        photoCount: 0,
        videoCount: 0,
        coverPost: null
      },
      message: 'Album "' + namaAlbum + '" berhasil dibuat!'
    };
  } catch (err) {
    return { ok: false, message: 'Gagal membuat album: ' + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Memasukkan atau memindahkan foto/video ke dalam album tertentu (atau mengeluarkannya jika albumId kosong).
 */
function assignPostToAlbum(token, postId, albumId) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi berakhir. Silakan masuk kembali.' };
  }

  var cleanPostId = String(postId || '').trim();
  var cleanAlbumId = String(albumId || '').trim();
  if (!cleanPostId) {
    return { ok: false, message: 'ID postingan tidak valid.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var albumBundle = getAlbumMap_(ss, user);
    var albumNama = '';
    if (cleanAlbumId) {
      if (!albumBundle.map[cleanAlbumId]) {
        return { ok: false, message: 'Album tujuan tidak ditemukan.' };
      }
      albumNama = albumBundle.map[cleanAlbumId].namaAlbum;
    }

    var postSheet = ss.getSheetByName('Posts');
    var lastRow = postSheet.getLastRow();
    if (lastRow <= 1) {
      return { ok: false, message: 'Postingan tidak ditemukan.' };
    }

    var rows = postSheet.getRange(2, 1, lastRow - 1, 14).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_POSTS.ID]) === cleanPostId) {
        var ownerId = String(rows[i][COL_POSTS.ID_USER]);
        if (ownerId !== user.idUser && user.role !== 'ADMIN') {
          return {
            ok: false,
            message: 'Anda hanya dapat mengatur album untuk foto/video milik Anda sendiri.'
          };
        }

        postSheet.getRange(i + 2, COL_POSTS.ID_ALBUM + 1).setValue(cleanAlbumId);
        return {
          ok: true,
          postId: cleanPostId,
          idAlbum: cleanAlbumId,
          albumNama: albumNama,
          message: cleanAlbumId ? ('Berhasil dimasukkan ke album "' + albumNama + '".') : 'Berhasil dikeluarkan dari album.'
        };
      }
    }

    return { ok: false, message: 'Momen tidak ditemukan.' };
  } catch (err) {
    return { ok: false, message: 'Gagal memperbarui album: ' + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Mengambil daftar momen milik user saat ini yang belum masuk ke album target,
 * untuk dipilih langsung lewat modal "Pilih dari Galeri".
 */
function getMyMomentsForAlbumPicker(token, targetAlbumId) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi berakhir. Silakan login kembali.' };
  }

  var cleanTarget = String(targetAlbumId || '').trim();
  var albumBundle = getAlbumMap_(ss, user);
  var postSheet = ss.getSheetByName('Posts');
  var lastRow = postSheet.getLastRow();
  var candidates = [];

  if (lastRow > 1) {
    var rows = postSheet.getRange(2, 1, lastRow - 1, 14).getValues();
    for (var i = rows.length - 1; i >= 0; i--) {
      var idPost = String(rows[i][COL_POSTS.ID] || '').trim();
      if (!idPost) {
        continue;
      }
      var ownerId = String(rows[i][COL_POSTS.ID_USER] || '');
      if (ownerId !== user.idUser && user.role !== 'ADMIN') {
        continue;
      }
      var currentAlb = String(rows[i][COL_POSTS.ID_ALBUM] || '').trim();
      if (cleanTarget && currentAlb === cleanTarget) {
        continue;
      }
      candidates.push(formatPostRow_(rows[i], user, albumBundle.map));
      if (candidates.length >= 100) {
        break;
      }
    }
  }

  return {
    ok: true,
    items: candidates
  };
}

/**
 * API Batch: Memasukkan banyak foto/video sekaligus ke dalam satu album
 * dalam 1 kali operasi baca/tulis Google Sheets.
 */
function assignPostsToAlbumBatch(token, postIds, albumId) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi berakhir. Silakan masuk kembali.' };
  }

  if (!Array.isArray(postIds) || postIds.length === 0) {
    return { ok: false, message: 'Pilih minimal 1 foto atau video terlebih dahulu.' };
  }

  var cleanAlbumId = String(albumId || '').trim();
  var idSet = {};
  for (var k = 0; k < postIds.length; k++) {
    var pid = String(postIds[k] || '').trim();
    if (pid) {
      idSet[pid] = true;
    }
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);

  try {
    var albumBundle = getAlbumMap_(ss, user);
    var albumNama = '';
    if (cleanAlbumId) {
      if (!albumBundle.map[cleanAlbumId]) {
        return { ok: false, message: 'Album tujuan tidak ditemukan.' };
      }
      albumNama = albumBundle.map[cleanAlbumId].namaAlbum;
    }

    var postSheet = ss.getSheetByName('Posts');
    var lastRow = postSheet.getLastRow();
    if (lastRow <= 1) {
      return { ok: false, message: 'Belum ada postingan.' };
    }

    var rows = postSheet.getRange(2, 1, lastRow - 1, 14).getValues();
    var albumColValues = [];
    var updatedCount = 0;
    var skippedCount = 0;

    for (var i = 0; i < rows.length; i++) {
      var rowPostId = String(rows[i][COL_POSTS.ID] || '').trim();
      var currentAlb = String(rows[i][COL_POSTS.ID_ALBUM] || '').trim();

      if (rowPostId && idSet[rowPostId]) {
        var ownerId = String(rows[i][COL_POSTS.ID_USER] || '');
        if (ownerId === user.idUser || user.role === 'ADMIN') {
          albumColValues.push([cleanAlbumId]);
          updatedCount++;
          continue;
        } else {
          skippedCount++;
        }
      }
      albumColValues.push([currentAlb]);
    }

    if (updatedCount > 0) {
      postSheet.getRange(2, COL_POSTS.ID_ALBUM + 1, rows.length, 1).setValues(albumColValues);
    }

    return {
      ok: true,
      updatedCount: updatedCount,
      skippedCount: skippedCount,
      idAlbum: cleanAlbumId,
      albumNama: albumNama,
      message: updatedCount + ' momen berhasil dimasukkan ke album "' + (albumNama || 'Umum') + '".'
    };
  } catch (err) {
    return { ok: false, message: 'Gagal memproses batch album: ' + err.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Menghapus album (hanya pembuat album atau ADMIN).
 * Foto dan video di dalamnya TIDAK ikut dihapus, hanya dilepas kaitannya.
 */
function deleteAlbum(token, albumId) {
  ensureInitializedQuick_();
  var ss = getAppSpreadsheet_();
  var user = getAuthenticatedUser_(ss, token);
  if (!user) {
    return { ok: false, authError: true, message: 'Sesi berakhir. Silakan masuk kembali.' };
  }

  var cleanAlbumId = String(albumId || '').trim();
  if (!cleanAlbumId) {
    return { ok: false, message: 'ID album tidak valid.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var albumSheet = ss.getSheetByName('Albums');
    var aLastRow = albumSheet.getLastRow();
    if (aLastRow <= 1) {
      return { ok: false, message: 'Album tidak ditemukan.' };
    }

    var albumRows = albumSheet.getRange(2, 1, aLastRow - 1, 6).getValues();
    var targetRowIdx = -1;
    for (var i = 0; i < albumRows.length; i++) {
      if (String(albumRows[i][COL_ALBUMS.ID]) === cleanAlbumId) {
        var ownerId = String(albumRows[i][COL_ALBUMS.ID_USER]);
        if (ownerId !== user.idUser && user.role !== 'ADMIN') {
          return { ok: false, message: 'Anda hanya dapat menghapus album yang Anda buat sendiri.' };
        }
        targetRowIdx = i + 2;
        break;
      }
    }

    if (targetRowIdx === -1) {
      return { ok: false, message: 'Album tidak ditemukan.' };
    }

    // Lepaskan kaitan IdAlbum pada semua postingan di dalamnya tanpa menghapus foto/video
    var postSheet = ss.getSheetByName('Posts');
    var pLastRow = postSheet.getLastRow();
    if (pLastRow > 1) {
      var postAlbums = postSheet.getRange(2, COL_POSTS.ID_ALBUM + 1, pLastRow - 1, 1).getValues();
      var changed = false;
      for (var p = 0; p < postAlbums.length; p++) {
        if (String(postAlbums[p][0] || '').trim() === cleanAlbumId) {
          postAlbums[p][0] = '';
          changed = true;
        }
      }
      if (changed) {
        postSheet.getRange(2, COL_POSTS.ID_ALBUM + 1, pLastRow - 1, 1).setValues(postAlbums);
      }
    }

    albumSheet.deleteRow(targetRowIdx);

    return {
      ok: true,
      albumId: cleanAlbumId,
      message: 'Album dihapus. Semua foto & video tetap tersimpan aman di Galeri.'
    };
  } catch (err) {
    return { ok: false, message: 'Gagal menghapus album: ' + err.message };
  } finally {
    lock.releaseLock();
  }
}
