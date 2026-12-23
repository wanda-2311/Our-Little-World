/**
 * ============================================================================
 * CILA CAKELAND — BACKEND API CONTROLLER (code.gs)
 * ============================================================================
 * Standar Rekayasa:
 * - Index-Based Column Mapping (const COL = {...}) — bebas ketergantungan nama header
 * - LockService + MAX+1 Sequential ID Generator anti-tabrakan
 * - Search, Filter & Pagination murni di backend
 * - Upload foto otomatis ke Google Drive (dengan validasi & sanitasi)
 * - Autentikasi Admin via ScriptProperties + Signed Token (HMAC SHA-256)
 * ============================================================================
 */

var TZ = 'Asia/Jakarta';

/* ============================================================================
 * PEMETAAN INDEKS KOLOM (0-BASED) — WAJIB SINKRON DENGAN setup.gs
 * ============================================================================ */
var COL_PRODUK = {
  ID: 0,
  NAMA: 1,
  KATEGORI: 2,
  DESKRIPSI: 3,
  HARGA: 4,
  STOK: 5,
  TIPE: 6,
  FOTO_URL: 7,
  UNGGULAN: 8,
  STATUS: 9,
  CREATED_AT: 10,
  UPDATED_AT: 11,
  VARIAN_UKURAN: 12
};

var COL_PESANAN = {
  ORDER_ID: 0,
  NO_STRUK: 1,
  TANGGAL: 2,
  NAMA: 3,
  NO_WA: 4,
  METODE_KIRIM: 5,
  ZONA_ID: 6,
  NAMA_ZONA: 7,
  ALAMAT: 8,
  JADWAL: 9,
  ITEMS_JSON: 10,
  SUBTOTAL: 11,
  ONGKIR: 12,
  TOTAL: 13,
  METODE_BAYAR: 14,
  STATUS_BAYAR: 15,
  BUKTI_URL: 16,
  STATUS_PESANAN: 17,
  DILAYANI_OLEH: 18,
  CATATAN: 19,
  JUMLAH_BAYAR: 20,
  KEMBALIAN: 21
};

var COL_CUSTOM = {
  CUSTOM_ID: 0,
  NO_STRUK: 1,
  TANGGAL: 2,
  NAMA: 3,
  NO_WA: 4,
  UKURAN: 5,
  RASA: 6,
  ISIAN: 7,
  TEMA: 8,
  FOTO_REF: 9,
  JADWAL: 10,
  METODE_KIRIM: 11,
  NAMA_ZONA: 12,
  ALAMAT: 13,
  ONGKIR: 14,
  ESTIMASI: 15,
  HARGA_FINAL: 16,
  METODE_BAYAR: 17,
  STATUS_BAYAR: 18,
  BUKTI_URL: 19,
  STATUS_CUSTOM: 20,
  CATATAN_ADMIN: 21
};

var COL_ZONA = {
  ID: 0,
  NAMA: 1,
  TARIF: 2,
  ESTIMASI: 3,
  STATUS: 4
};

var COL_TESTIMONI = {
  ID: 0,
  NAMA: 1,
  LABEL: 2,
  RATING: 3,
  ULASAN: 4,
  STATUS: 5,
  FOTO_URL: 6,
  TANGGAL: 7
};

var COL_PENGATURAN = {
  KUNCI: 0,
  NILAI: 1,
  KETERANGAN: 2
};

var COL_HARGA_CUSTOM = {
  ID: 0,
  TIPE: 1,
  NAMA: 2,
  HARGA: 3,
  STATUS: 4
};

/* ============================================================================
 * HTTP ENTRYPOINTS (doGet & doPost)
 * ============================================================================ */
function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  if (!params.action) {
    return HtmlService.createHtmlOutputFromFile('index')
      .setTitle('Cila Cakeland — Backend API Status')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return handleApiRequest_(params.action, params);
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var action = payload.action || '';
    return handleApiRequest_(action, payload);
  } catch (err) {
    return jsonOut_({ ok: false, error: 'Format permintaan tidak valid: ' + err.message });
  }
}

function handleApiRequest_(action, payload) {
  try {
    var result;
    switch (action) {
      case 'ping':
        result = { status: 'online', app: 'Cila Cakeland API', timestamp: nowFormatted_() };
        break;
      case 'getStorefrontInit':
        result = getStorefrontInit_();
        break;
      case 'getProducts':
        result = getProducts_(payload);
        break;
      case 'getReviews':
        result = getReviews_(payload);
        break;
      case 'submitReview':
        result = submitReview_(payload);
        break;
      case 'createOrder':
        result = createOrder_(payload);
        break;
      case 'createCustomOrder':
        result = createCustomOrder_(payload);
        break;
      case 'trackOrder':
        result = trackOrder_(payload);
        break;
      case 'uploadCustomPaymentProof':
        result = uploadCustomPaymentProof_(payload);
        break;
      case 'adminLogin':
        result = adminLogin_(payload);
        break;

      // ---- ENDPOINT ADMIN (WAJIB TOKEN VALID) ----
      case 'adminGetDashboard':
        requireAdmin_(payload.token);
        result = adminGetDashboard_();
        break;
      case 'adminSaveProduct':
        requireAdmin_(payload.token);
        result = adminSaveProduct_(payload);
        break;
      case 'adminDeleteProduct':
        requireAdmin_(payload.token);
        result = adminDeleteProduct_(payload);
        break;
      case 'adminGetOrders':
        requireAdmin_(payload.token);
        result = adminGetOrders_(payload);
        break;
      case 'adminUpdateOrder':
        requireAdmin_(payload.token);
        result = adminUpdateOrder_(payload);
        break;
      case 'adminGetCustomOrders':
        requireAdmin_(payload.token);
        result = adminGetCustomOrders_(payload);
        break;
      case 'adminUpdateCustomOrder':
        requireAdmin_(payload.token);
        result = adminUpdateCustomOrder_(payload);
        break;
      case 'adminGetMasterData':
        requireAdmin_(payload.token);
        result = adminGetMasterData_();
        break;
      case 'adminSaveZone':
        requireAdmin_(payload.token);
        result = adminSaveZone_(payload);
        break;
      case 'adminDeleteZone':
        requireAdmin_(payload.token);
        result = adminDeleteZone_(payload);
        break;
      case 'adminSaveTestimonial':
        requireAdmin_(payload.token);
        result = adminSaveTestimonial_(payload);
        break;
      case 'adminDeleteTestimonial':
        requireAdmin_(payload.token);
        result = adminDeleteTestimonial_(payload);
        break;
      case 'adminSaveCustomRef':
        requireAdmin_(payload.token);
        result = adminSaveCustomRef_(payload);
        break;
      case 'adminDeleteCustomRef':
        requireAdmin_(payload.token);
        result = adminDeleteCustomRef_(payload);
        break;
      case 'adminSaveSettings':
        requireAdmin_(payload.token);
        result = adminSaveSettings_(payload);
        break;
      case 'adminChangePassword':
        requireAdmin_(payload.token);
        result = adminChangePassword_(payload);
        break;
      default:
        return jsonOut_({ ok: false, error: 'Action API tidak dikenal: ' + action });
    }
    return jsonOut_({ ok: true, data: result });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message || String(err) });
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================================================================
 * PUBLIC ENDPOINTS
 * ============================================================================ */

function getStorefrontInit_() {
  var settings = readSettingsMap_();
  var prodRows = getDataRows_(SHEET_NAMES.PRODUK);
  var featured = [];
  var categorySet = {};

  for (var i = 0; i < prodRows.length; i++) {
    var row = prodRows[i];
    if (String(row[COL_PRODUK.STATUS]) !== 'Aktif') continue;
    var cat = String(row[COL_PRODUK.KATEGORI] || 'Lainnya').trim();
    if (cat) categorySet[cat] = true;
    var isFeatured = row[COL_PRODUK.UNGGULAN] === true || String(row[COL_PRODUK.UNGGULAN]).toUpperCase() === 'TRUE';
    if (isFeatured) {
      featured.push(mapProductRow_(row));
    }
  }

  // Jika belum ada produk yang ditandai Unggulan, tampilkan maks 4 produk aktif terbaru
  if (featured.length === 0) {
    for (var j = 0; j < prodRows.length && featured.length < 4; j++) {
      if (String(prodRows[j][COL_PRODUK.STATUS]) === 'Aktif') {
        featured.push(mapProductRow_(prodRows[j]));
      }
    }
  }

  var testiRows = getDataRows_(SHEET_NAMES.TESTIMONI);
  var testimonials = [];
  var ratingSum = 0;
  for (var t = testiRows.length - 1; t >= 0; t--) {
    if (String(testiRows[t][COL_TESTIMONI.STATUS] || '').trim() === 'Aktif') {
      var tm = mapTestimonialRow_(testiRows[t]);
      testimonials.push(tm);
      ratingSum += tm.rating;
    }
  }
  var avgRating = testimonials.length > 0 ? Math.round((ratingSum / testimonials.length) * 10) / 10 : 5;

  var zoneRows = getDataRows_(SHEET_NAMES.ZONA_ONGKIR);
  var zones = [];
  for (var z = 0; z < zoneRows.length; z++) {
    if (String(zoneRows[z][COL_ZONA.STATUS]) === 'Aktif') {
      zones.push(mapZoneRow_(zoneRows[z]));
    }
  }

  var refRows = getDataRows_(SHEET_NAMES.HARGA_CUSTOM);
  var customRefs = { Ukuran: [], Rasa: [], Isian: [], UkuranProduk: [], TambahanOpsional: [] };
  for (var r = 0; r < refRows.length; r++) {
    if (String(refRows[r][COL_HARGA_CUSTOM.STATUS] || '').trim() !== 'Aktif') continue;
    var refObj = mapCustomRefRow_(refRows[r]);
    var tipeKey = String(refObj.tipe || '').trim();
    if (!tipeKey) continue;
    if (!customRefs[tipeKey]) customRefs[tipeKey] = [];
    customRefs[tipeKey].push(refObj);
  }

  return {
    settings: settings,
    featuredProducts: featured.slice(0, 8),
    categories: Object.keys(categorySet).sort(),
    testimonials: testimonials.slice(0, 12),
    reviewSummary: { avgRating: avgRating, totalReviews: testimonials.length },
    zones: zones,
    customRefs: customRefs
  };
}

/**
 * Search, Filter & Pagination Murni di Backend untuk Produk.
 */
function getProducts_(params) {
  var search = String(params.search || '').trim().toLowerCase();
  var category = String(params.category || '').trim();
  var availability = String(params.availability || '').trim();
  var includeInactive = false;

  if (params.includeInactive && params.token) {
    try {
      requireAdmin_(params.token);
      includeInactive = true;
    } catch (e) {
      includeInactive = false;
    }
  }

  var page = Math.max(1, parseInt(params.page, 10) || 1);
  var limit = Math.min(50, Math.max(1, parseInt(params.limit, 10) || 8));

  var rows = getDataRows_(SHEET_NAMES.PRODUK);
  var filtered = [];
  var categorySet = {};

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var status = String(row[COL_PRODUK.STATUS] || 'Aktif');
    if (!includeInactive && status !== 'Aktif') continue;

    var cat = String(row[COL_PRODUK.KATEGORI] || 'Lainnya').trim();
    if (cat) categorySet[cat] = true;

    if (category && category !== 'Semua' && cat !== category) continue;
    if (availability && availability !== 'Semua' && String(row[COL_PRODUK.TIPE]) !== availability) continue;

    if (search) {
      var haystack = (
        String(row[COL_PRODUK.ID]) + ' ' +
        String(row[COL_PRODUK.NAMA]) + ' ' +
        cat + ' ' +
        String(row[COL_PRODUK.DESKRIPSI])
      ).toLowerCase();
      if (haystack.indexOf(search) === -1) continue;
    }

    filtered.push(mapProductRow_(row));
  }

  var total = filtered.length;
  var totalPages = Math.max(1, Math.ceil(total / limit));
  if (page > totalPages) page = totalPages;
  var start = (page - 1) * limit;
  var items = filtered.slice(start, start + limit);

  return {
    items: items,
    total: total,
    page: page,
    limit: limit,
    totalPages: totalPages,
    categories: Object.keys(categorySet).sort()
  };
}

/**
 * Buat Pesanan Reguler baru dengan LockService, validasi harga & stok di backend,
 * penomoran sekuensial MAX+1, dan upload bukti QRIS ke Drive.
 */
function createOrder_(payload) {
  var nama = String(payload.namaPelanggan || '').trim();
  var noWA = normalizePhone_(payload.noWA);
  var metodeKirim = String(payload.metodePengiriman || 'Pick Up').trim();
  var zonaId = String(payload.zonaId || '').trim();
  var alamat = String(payload.alamatPengiriman || '').trim();
  var jadwal = String(payload.jadwalAmbilKirim || '').trim();
  var metodeBayar = String(payload.metodeBayar || 'COD').trim();
  var catatan = String(payload.catatan || '').trim();
  var reqItems = Array.isArray(payload.items) ? payload.items : [];

  if (!nama) throw new Error('Nama pelanggan wajib diisi.');
  if (!noWA || noWA.length < 9) throw new Error('Nomor WhatsApp tidak valid.');
  if (reqItems.length === 0) throw new Error('Keranjang belanja masih kosong.');
  if (metodeKirim !== 'Pick Up' && metodeKirim !== 'Delivery') {
    throw new Error('Metode pengiriman harus Pick Up atau Delivery.');
  }
  if (metodeKirim === 'Delivery' && (!zonaId || !alamat)) {
    throw new Error('Untuk Delivery, zona ongkir dan alamat lengkap wajib diisi.');
  }
  if (metodeBayar !== 'COD' && metodeBayar !== 'QRIS') {
    throw new Error('Metode pembayaran harus COD atau QRIS.');
  }
  if (metodeBayar === 'QRIS' && !payload.buktiBayarBase64) {
    throw new Error('Untuk pembayaran QRIS, wajib mengunggah bukti transfer.');
  }

  // Upload bukti bayar & foto referensi custom per produk sebelum mengunci sheet
  var buktiUrl = '';
  if (metodeBayar === 'QRIS' && payload.buktiBayarBase64) {
    buktiUrl = uploadImageToDrive_(payload.buktiBayarBase64, 'qris-' + noWA + '.jpg', 'QRIS');
  }
  var uploadedItemRefs = {};
  for (var ur = 0; ur < reqItems.length; ur++) {
    if (reqItems[ur] && reqItems[ur].fotoReferensiBase64) {
      uploadedItemRefs[ur] = uploadImageToDrive_(reqItems[ur].fotoReferensiBase64, 'custom-item-' + noWA + '-' + ur + '.jpg', 'CUSTOM');
    }
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var prodSheet = ss.getSheetByName(SHEET_NAMES.PRODUK);
    var orderSheet = ss.getSheetByName(SHEET_NAMES.PESANAN);
    var zoneSheet = ss.getSheetByName(SHEET_NAMES.ZONA_ONGKIR);
    var settings = readSettingsMap_();

    // Petakan produk dari database (harga, varian ukuran & stok riil)
    var prodLastRow = prodSheet.getLastRow();
    var prodColCount = Math.max(13, prodSheet.getLastColumn());
    var prodValues = prodLastRow > 1 ? prodSheet.getRange(2, 1, prodLastRow - 1, prodColCount).getValues() : [];
    var prodIndexById = {};
    for (var p = 0; p < prodValues.length; p++) {
      prodIndexById[String(prodValues[p][COL_PRODUK.ID])] = p;
    }

    // Master Ukuran Produk, Rasa Base & Tambahan Opsional dari sheet HargaCustomRef
    var masterRefRows = getDataRows_(SHEET_NAMES.HARGA_CUSTOM);
    var masterSizeMap = {};
    var masterRasaMap = {};
    var masterAddonById = {};
    var masterAddonByName = {};
    for (var mr = 0; mr < masterRefRows.length; mr++) {
      if (String(masterRefRows[mr][COL_HARGA_CUSTOM.STATUS] || '').trim() !== 'Aktif') continue;
      var mTipe = String(masterRefRows[mr][COL_HARGA_CUSTOM.TIPE] || '').trim();
      var mId = String(masterRefRows[mr][COL_HARGA_CUSTOM.ID] || '').trim();
      var mName = String(masterRefRows[mr][COL_HARGA_CUSTOM.NAMA] || '').trim();
      var mPrice = Number(masterRefRows[mr][COL_HARGA_CUSTOM.HARGA]) || 0;
      if (!mName) continue;
      if (mTipe === 'UkuranProduk') masterSizeMap[mName] = mPrice;
      else if (mTipe === 'Rasa') masterRasaMap[mName] = mPrice;
      else if (mTipe === 'TambahanOpsional') {
        var addonObj = { id: mId, nama: mName, harga: mPrice };
        if (mId) masterAddonById[mId] = addonObj;
        masterAddonByName[mName] = addonObj;
      }
    }

    var verifiedItems = [];
    var subtotal = 0;

    for (var i = 0; i < reqItems.length; i++) {
      var reqItem = reqItems[i];
      var pid = String(reqItem.id || '').trim();
      var reqUkuran = String(reqItem.ukuran || '').trim();
      var reqRasa = String(reqItem.rasa || '').trim();
      var reqCustomNote = String(reqItem.catatanCustom || '').trim();
      var reqRefUrl = uploadedItemRefs[i] || '';
      var qty = parseInt(reqItem.qty, 10) || 0;
      if (qty <= 0) continue;

      var idx = prodIndexById[pid];
      if (idx === undefined) {
        throw new Error('Produk tidak ditemukan: ' + pid);
      }
      var row = prodValues[idx];
      if (String(row[COL_PRODUK.STATUS]) !== 'Aktif') {
        throw new Error('Produk "' + row[COL_PRODUK.NAMA] + '" sedang tidak tersedia.');
      }
      var currentStock = Number(row[COL_PRODUK.STOK]) || 0;
      if (currentStock < qty) {
        throw new Error('Stok "' + row[COL_PRODUK.NAMA] + '" tersisa ' + currentStock + ', tidak cukup untuk jumlah ' + qty + '.');
      }

      var variants = parseVarianUkuran_(row[COL_PRODUK.VARIAN_UKURAN]);
      var price = Number(row[COL_PRODUK.HARGA]) || 0;
      var itemLabel = String(row[COL_PRODUK.NAMA]);

      if (variants.length > 0) {
        var matchedVar = null;
        for (var v = 0; v < variants.length; v++) {
          if (variants[v].ukuran === reqUkuran) {
            matchedVar = variants[v];
            break;
          }
        }
        if (!matchedVar) {
          throw new Error('Pilih ukuran yang valid untuk "' + row[COL_PRODUK.NAMA] + '".');
        }
        price = Number(matchedVar.harga) || 0;
        itemLabel = String(row[COL_PRODUK.NAMA]) + ' (' + matchedVar.ukuran + ')';
      } else if (reqUkuran && masterSizeMap[reqUkuran] !== undefined) {
        price = masterSizeMap[reqUkuran];
        itemLabel = String(row[COL_PRODUK.NAMA]) + ' (' + reqUkuran + ')';
      }

      // Tambahan biaya rasa jika pembeli memilih Rasa Base khusus
      var rasaExtra = (reqRasa && masterRasaMap[reqRasa] !== undefined) ? masterRasaMap[reqRasa] : 0;
      price = price + rasaExtra;

      var detailParts = [];
      if (reqRasa) detailParts.push('Rasa: ' + reqRasa);
      if (reqCustomNote) detailParts.push('Custom: ' + reqCustomNote);
      var subdetailStr = detailParts.join(' • ');

      subtotal += price * qty;
      prodValues[idx][COL_PRODUK.STOK] = currentStock - qty;

      verifiedItems.push({
        id: pid,
        nama: itemLabel,
        ukuran: reqUkuran,
        rasa: reqRasa,
        catatanCustom: reqCustomNote,
        subdetail: subdetailStr,
        fotoReferensiUrl: reqRefUrl,
        qty: qty,
        harga: price
      });
    }

    if (verifiedItems.length === 0) {
      throw new Error('Tidak ada item valid di keranjang.');
    }

    // Validasi & tambahkan Tambahan Opsional (Lilin Custom, Cokelat, Kartu Ucapan, dll.)
    var reqAddons = Array.isArray(payload.addons) ? payload.addons : [];
    for (var a = 0; a < reqAddons.length; a++) {
      var ra = reqAddons[a];
      if (!ra) continue;
      var aId = String(ra.id || '').trim();
      var aName = String(ra.nama || '').trim();
      var aNote = String(ra.catatan || '').trim();
      var matchedAddon = (aId && masterAddonById[aId]) ? masterAddonById[aId] : (aName ? masterAddonByName[aName] : null);
      if (!matchedAddon) continue;
      subtotal += matchedAddon.harga;
      verifiedItems.push({
        id: matchedAddon.id || 'ADDON',
        nama: 'Tambahan: ' + matchedAddon.nama,
        isAddon: true,
        subdetail: aNote,
        qty: 1,
        harga: matchedAddon.harga
      });
    }

    // Hitung ongkir resmi dari sheet ZonaOngkir
    var ongkir = 0;
    var namaZona = '-';
    if (metodeKirim === 'Delivery') {
      var zoneRows = getDataRows_(SHEET_NAMES.ZONA_ONGKIR);
      var foundZone = null;
      for (var z = 0; z < zoneRows.length; z++) {
        if (String(zoneRows[z][COL_ZONA.ID]) === zonaId && String(zoneRows[z][COL_ZONA.STATUS]) === 'Aktif') {
          foundZone = zoneRows[z];
          break;
        }
      }
      if (!foundZone) {
        throw new Error('Zona ongkir yang dipilih tidak aktif atau tidak ditemukan.');
      }
      ongkir = Number(foundZone[COL_ZONA.TARIF]) || 0;
      namaZona = String(foundZone[COL_ZONA.NAMA]);
    } else {
      zonaId = '-';
      alamat = settings.AlamatToko || 'Pick Up di Toko Cila Cakeland';
    }

    var totalBayar = subtotal + ongkir;
    var dateStamp = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd');
    var tanggalWaktu = nowFormatted_();

    var orderId = generateSequentialId_(orderSheet, COL_PESANAN.ORDER_ID, 'ORD', dateStamp);
    var noStruk = generateGlobalInvoiceId_(dateStamp);

    var statusBayar = (metodeBayar === 'QRIS') ? 'Menunggu Verifikasi' : 'Belum Bayar';
    var jumlahBayar = (metodeBayar === 'QRIS') ? totalBayar : 0;
    var kembalian = 0;
    var dilayaniOleh = settings.NamaKasirDefault || 'Admin Cila Cakeland';

    // Update stok produk secara atomik
    if (prodValues.length > 0) {
      var stockColumn = [];
      for (var s = 0; s < prodValues.length; s++) {
        stockColumn.push([prodValues[s][COL_PRODUK.STOK]]);
      }
      prodSheet.getRange(2, COL_PRODUK.STOK + 1, stockColumn.length, 1).setValues(stockColumn);
    }

    var newRow = [
      orderId,
      noStruk,
      tanggalWaktu,
      sanitizeCell_(nama),
      sanitizeCell_(noWA),
      metodeKirim,
      sanitizeCell_(zonaId),
      sanitizeCell_(namaZona),
      sanitizeCell_(alamat),
      sanitizeCell_(jadwal || 'Secepatnya'),
      JSON.stringify(verifiedItems),
      subtotal,
      ongkir,
      totalBayar,
      metodeBayar,
      statusBayar,
      buktiUrl,
      'Menunggu Konfirmasi',
      sanitizeCell_(dilayaniOleh),
      sanitizeCell_(catatan),
      jumlahBayar,
      kembalian
    ];

    orderSheet.appendRow(newRow);
    return mapOrderRow_(newRow);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Buat Request Custom Cake baru dengan perhitungan Estimasi Harga Dasar di backend.
 */
function createCustomOrder_(payload) {
  var nama = String(payload.namaPelanggan || '').trim();
  var noWA = normalizePhone_(payload.noWA);
  var ukuran = String(payload.ukuranKue || '').trim();
  var rasa = String(payload.rasaBase || '').trim();
  var isian = String(payload.isianKrim || '-').trim() || '-';
  var tema = String(payload.temaTulisan || '').trim();
  var jadwal = String(payload.jadwalDibutuhkan || '').trim();
  var metodeKirim = String(payload.metodePengiriman || 'Pick Up').trim();
  var zonaId = String(payload.zonaId || '').trim();
  var alamat = String(payload.alamatPengiriman || '').trim();
  var metodeBayar = String(payload.metodeBayar || 'QRIS').trim();

  if (!nama) throw new Error('Nama pelanggan wajib diisi.');
  if (!noWA || noWA.length < 9) throw new Error('Nomor WhatsApp tidak valid.');
  if (!ukuran || !rasa) throw new Error('Ukuran dan rasa kue wajib dipilih.');
  if (!tema) throw new Error('Detail tema atau tulisan di kue wajib diisi.');
  if (!jadwal) throw new Error('Tanggal & jam dibutuhkan wajib diisi.');
  if (metodeKirim === 'Delivery' && (!zonaId || !alamat)) {
    throw new Error('Untuk Delivery, zona ongkir dan alamat lengkap wajib diisi.');
  }

  var fotoRefUrl = '';
  if (payload.fotoReferensiBase64) {
    fotoRefUrl = uploadImageToDrive_(payload.fotoReferensiBase64, 'custom-' + noWA + '.jpg', 'CUSTOM');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var customSheet = ss.getSheetByName(SHEET_NAMES.CUSTOM_CAKE);
    var refRows = getDataRows_(SHEET_NAMES.HARGA_CUSTOM);

    var hargaUkuran = findRefPrice_(refRows, 'Ukuran', ukuran);
    var hargaRasa = findRefPrice_(refRows, 'Rasa', rasa);
    var hargaIsian = findRefPrice_(refRows, 'Isian', isian);

    var ongkir = 0;
    var namaZona = '-';
    if (metodeKirim === 'Delivery') {
      var zoneRows = getDataRows_(SHEET_NAMES.ZONA_ONGKIR);
      for (var z = 0; z < zoneRows.length; z++) {
        if (String(zoneRows[z][COL_ZONA.ID]) === zonaId && String(zoneRows[z][COL_ZONA.STATUS]) === 'Aktif') {
          ongkir = Number(zoneRows[z][COL_ZONA.TARIF]) || 0;
          namaZona = String(zoneRows[z][COL_ZONA.NAMA]);
          break;
        }
      }
    } else {
      alamat = 'Pick Up di Toko Cila Cakeland';
    }

    var estimasiDasar = hargaUkuran + hargaRasa + hargaIsian + ongkir;
    var dateStamp = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd');
    var customId = generateSequentialId_(customSheet, COL_CUSTOM.CUSTOM_ID, 'CST', dateStamp);

    var newRow = [
      customId,
      '', // NoStruk akan terbit otomatis saat harga final ditetapkan admin
      nowFormatted_(),
      sanitizeCell_(nama),
      sanitizeCell_(noWA),
      sanitizeCell_(ukuran),
      sanitizeCell_(rasa),
      sanitizeCell_(isian),
      sanitizeCell_(tema),
      fotoRefUrl,
      sanitizeCell_(jadwal),
      metodeKirim,
      sanitizeCell_(namaZona),
      sanitizeCell_(alamat),
      ongkir,
      estimasiDasar,
      0, // HargaFinalAdmin belum ditetapkan
      metodeBayar,
      'Menunggu Penawaran',
      '',
      'Menunggu Penawaran',
      ''
    ];

    customSheet.appendRow(newRow);
    return mapCustomRow_(newRow);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Ambil Daftar Ulasan Pelanggan dengan filter rating & pagination murni di backend.
 */
function getReviews_(params) {
  var ratingFilter = parseInt(params.rating, 10) || 0;
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  var limit = Math.min(30, Math.max(1, parseInt(params.limit, 10) || 8));

  var rows = getDataRows_(SHEET_NAMES.TESTIMONI);
  var allActive = [];
  var filtered = [];
  var ratingSum = 0;

  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][COL_TESTIMONI.STATUS] || '').trim() !== 'Aktif') continue;
    var rev = mapTestimonialRow_(rows[i]);
    allActive.push(rev);
    ratingSum += rev.rating;
    if (ratingFilter > 0 && rev.rating !== ratingFilter) continue;
    filtered.push(rev);
  }

  var total = filtered.length;
  var totalPages = Math.max(1, Math.ceil(total / limit));
  if (page > totalPages) page = totalPages;
  var start = (page - 1) * limit;
  var avgRating = allActive.length > 0 ? Math.round((ratingSum / allActive.length) * 10) / 10 : 5;

  return {
    items: filtered.slice(start, start + limit),
    total: total,
    totalAll: allActive.length,
    avgRating: avgRating,
    page: page,
    limit: limit,
    totalPages: totalPages
  };
}

/**
 * Pelanggan mengirim Review baru (bintang 1-5, deskripsi, foto opsional ke Google Drive).
 */
function submitReview_(payload) {
  var nama = String(payload.namaPelanggan || '').trim();
  var label = String(payload.namaProduk || payload.label || 'Pembeli Cila Cakeland').trim();
  var rating = Math.min(5, Math.max(1, parseInt(payload.rating, 10) || 5));
  var ulasan = String(payload.isiUlasan || '').trim();

  if (!nama) throw new Error('Nama Anda wajib diisi.');
  if (!ulasan || ulasan.length < 4) throw new Error('Deskripsi ulasan minimal 4 karakter.');

  var fotoUrl = '';
  if (payload.fotoBase64) {
    fotoUrl = uploadImageToDrive_(payload.fotoBase64, 'review-' + Date.now() + '.jpg', 'REVIEW');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.TESTIMONI);
    if (sheet.getLastColumn() < 8) {
      if (sheet.getLastColumn() < 7) sheet.getRange(1, 7).setValue('FotoURL');
      sheet.getRange(1, 8).setValue('TanggalReview');
      styleHeaderRow_(sheet, 8);
    }
    var newId = generateSequentialId_(sheet, COL_TESTIMONI.ID, 'TST', '');
    var newRow = [
      newId,
      sanitizeCell_(nama),
      sanitizeCell_(label),
      rating,
      sanitizeCell_(ulasan),
      'Aktif',
      fotoUrl,
      nowFormatted_()
    ];
    sheet.appendRow(newRow);
    return mapTestimonialRow_(newRow);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Lacak Pesanan Reguler & Custom Cake berdasarkan OrderID / CustomID / NoStruk / NoWA.
 */
function trackOrder_(payload) {
  var q = String(payload.query || '').trim();
  if (!q || q.length < 4) {
    throw new Error('Masukkan Nomor Pesanan (ORD-/CST-/INV-) atau Nomor WhatsApp Anda.');
  }
  var qUpper = q.toUpperCase();
  var qPhone = normalizePhone_(q);

  var regularMatches = [];
  var orderRows = getDataRows_(SHEET_NAMES.PESANAN);
  for (var i = orderRows.length - 1; i >= 0; i--) {
    var row = orderRows[i];
    var oid = String(row[COL_PESANAN.ORDER_ID]).toUpperCase();
    var inv = String(row[COL_PESANAN.NO_STRUK]).toUpperCase();
    var wa = normalizePhone_(row[COL_PESANAN.NO_WA]);
    if (oid === qUpper || inv === qUpper || (qPhone.length >= 9 && wa === qPhone)) {
      regularMatches.push(mapOrderRow_(row));
    }
  }

  var customMatches = [];
  var customRows = getDataRows_(SHEET_NAMES.CUSTOM_CAKE);
  for (var c = customRows.length - 1; c >= 0; c--) {
    var crow = customRows[c];
    var cid = String(crow[COL_CUSTOM.CUSTOM_ID]).toUpperCase();
    var cinv = String(crow[COL_CUSTOM.NO_STRUK]).toUpperCase();
    var cwa = normalizePhone_(crow[COL_CUSTOM.NO_WA]);
    if (cid === qUpper || (cinv && cinv === qUpper) || (qPhone.length >= 9 && cwa === qPhone)) {
      customMatches.push(mapCustomRow_(crow));
    }
  }

  return {
    regularOrders: regularMatches.slice(0, 20),
    customOrders: customMatches.slice(0, 20)
  };
}

/**
 * Pembeli unggah bukti transfer QRIS susulan untuk Custom Cake setelah Admin menentukan Harga Final.
 */
function uploadCustomPaymentProof_(payload) {
  var customId = String(payload.customId || '').trim();
  var noWA = normalizePhone_(payload.noWA);
  if (!customId || !payload.buktiBayarBase64) {
    throw new Error('ID Custom Order dan gambar bukti bayar wajib diisi.');
  }

  var buktiUrl = uploadImageToDrive_(payload.buktiBayarBase64, 'custom-qris-' + customId + '.jpg', 'QRIS');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.CUSTOM_CAKE);
    var rows = getDataRows_(SHEET_NAMES.CUSTOM_CAKE);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_CUSTOM.CUSTOM_ID]) === customId) {
        if (noWA && normalizePhone_(rows[i][COL_CUSTOM.NO_WA]) !== noWA) {
          throw new Error('Nomor WA tidak cocok dengan pesanan ini.');
        }
        var rowNum = i + 2;
        sheet.getRange(rowNum, COL_CUSTOM.BUKTI_URL + 1).setValue(buktiUrl);
        sheet.getRange(rowNum, COL_CUSTOM.STATUS_BAYAR + 1).setValue('Menunggu Verifikasi');
        sheet.getRange(rowNum, COL_CUSTOM.METODE_BAYAR + 1).setValue('QRIS');
        rows[i][COL_CUSTOM.BUKTI_URL] = buktiUrl;
        rows[i][COL_CUSTOM.STATUS_BAYAR] = 'Menunggu Verifikasi';
        rows[i][COL_CUSTOM.METODE_BAYAR] = 'QRIS';
        return mapCustomRow_(rows[i]);
      }
    }
    throw new Error('Request Custom Cake tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * AUTENTIKASI ADMIN (SCRIPT PROPERTIES + HMAC SIGNED TOKEN)
 * ============================================================================ */

function adminLogin_(payload) {
  initAdminProperties_();
  var user = String(payload.username || '').trim();
  var pass = String(payload.password || '').trim();
  var props = PropertiesService.getScriptProperties();
  var savedUser = props.getProperty('ADMIN_USER') || 'admin';
  var savedHash = props.getProperty('ADMIN_PASS_HASH') || '';

  if (user !== savedUser || hashPassword_(pass) !== savedHash) {
    throw new Error('Username atau password admin salah.');
  }

  var token = signAdminToken_(user);
  return {
    token: token,
    username: user,
    expiresInHours: 24
  };
}

function signAdminToken_(username) {
  var secret = PropertiesService.getScriptProperties().getProperty('AUTH_SECRET') || 'cila-secret';
  var exp = Date.now() + (24 * 60 * 60 * 1000);
  var body = Utilities.base64EncodeWebSafe(JSON.stringify({ u: username, exp: exp }));
  var sigBytes = Utilities.computeHmacSha256Signature(body, secret);
  var sig = Utilities.base64EncodeWebSafe(sigBytes);
  return body + '.' + sig;
}

function requireAdmin_(token) {
  if (!token || String(token).indexOf('.') === -1) {
    throw new Error('Sesi admin tidak valid. Silakan login kembali.');
  }
  var parts = String(token).split('.');
  var body = parts[0];
  var sig = parts[1];
  var secret = PropertiesService.getScriptProperties().getProperty('AUTH_SECRET') || 'cila-secret';
  var expectedSig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body, secret));
  if (sig !== expectedSig) {
    throw new Error('Token sesi tidak valid. Silakan login ulang.');
  }
  var data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(body)).getDataAsString());
  if (!data.exp || Date.now() > data.exp) {
    throw new Error('Sesi login telah berakhir. Silakan login kembali.');
  }
  return data.u;
}

function adminChangePassword_(payload) {
  var oldPass = String(payload.oldPassword || '').trim();
  var newPass = String(payload.newPassword || '').trim();
  var newUser = String(payload.newUsername || '').trim();
  if (newPass.length < 4) {
    throw new Error('Password baru minimal 4 karakter.');
  }
  var props = PropertiesService.getScriptProperties();
  var savedHash = props.getProperty('ADMIN_PASS_HASH') || '';
  if (hashPassword_(oldPass) !== savedHash) {
    throw new Error('Password lama tidak sesuai.');
  }
  if (newUser) {
    props.setProperty('ADMIN_USER', newUser);
  }
  props.setProperty('ADMIN_PASS_HASH', hashPassword_(newPass));
  return { message: 'Kredensial admin berhasil diperbarui.' };
}

/* ============================================================================
 * ADMIN ENDPOINTS — DASHBOARD, PRODUK, PESANAN, CUSTOM, ZONA, PENGATURAN
 * ============================================================================ */

function adminGetDashboard_() {
  var prodRows = getDataRows_(SHEET_NAMES.PRODUK);
  var orderRows = getDataRows_(SHEET_NAMES.PESANAN);
  var customRows = getDataRows_(SHEET_NAMES.CUSTOM_CAKE);

  var produkAktif = 0;
  var prodMap = {};
  var activeProds = [];
  for (var p = 0; p < prodRows.length; p++) {
    var mp = mapProductRow_(prodRows[p]);
    prodMap[mp.id] = mp;
    if (mp.status === 'Aktif') {
      produkAktif++;
      activeProds.push(mp);
    }
  }

  // Siapkan 7 hari terakhir untuk grafik Revenue Overview
  var monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var todayDate = new Date();
  var todayKey = Utilities.formatDate(todayDate, TZ, 'yyyy-MM-dd');
  var revByDate = {};
  var revKeys = [];
  for (var d = 6; d >= 0; d--) {
    var dt = new Date(todayDate.getTime() - (d * 24 * 60 * 60 * 1000));
    var dk = Utilities.formatDate(dt, TZ, 'yyyy-MM-dd');
    revKeys.push(dk);
    revByDate[dk] = 0;
  }

  var totalOmzet = 0;
  var todayRevenue = 0;
  var pesananAktif = 0;
  var sedangDiproses = 0;
  var butuhVerifikasiQris = 0;
  var completedTotal = 0;
  var pickupCount = 0;
  var deliveryCount = 0;
  var customerSet = {};
  var soldQtyByProd = {};
  var soldRevByProd = {};
  var upcomingSchedule = [];

  for (var i = 0; i < orderRows.length; i++) {
    var o = mapOrderRow_(orderRows[i]);
    if (o.noWA) customerSet[normalizePhone_(o.noWA)] = true;
    var stOrder = o.statusPesanan;
    var stBayar = o.statusBayar;
    var dateKey = String(o.tanggalWaktu || '').substring(0, 10);

    if (stOrder !== 'Dibatalkan') {
      if (o.metodePengiriman === 'Delivery') deliveryCount++;
      else pickupCount++;
    }
    if (stOrder === 'Selesai') completedTotal++;
    if (stOrder !== 'Selesai' && stOrder !== 'Dibatalkan') {
      pesananAktif++;
      if (stOrder === 'Diproses' || stOrder === 'Menunggu Konfirmasi') sedangDiproses++;
      var firstItemName = (o.items && o.items.length > 0) ? o.items[0].nama : 'Pesanan Kue';
      var extraCount = (o.items && o.items.length > 1) ? (' +' + (o.items.length - 1) + ' item') : '';
      upcomingSchedule.push({
        id: o.orderId,
        type: 'regular',
        title: firstItemName + extraCount,
        subtitle: o.namaPelanggan + ' • ' + o.metodePengiriman,
        jadwal: o.jadwalAmbilKirim || o.tanggalWaktu,
        status: stOrder
      });
    }
    if (stBayar === 'Menunggu Verifikasi' && stOrder !== 'Dibatalkan') butuhVerifikasiQris++;
    if (stBayar === 'Lunas' && stOrder !== 'Dibatalkan') {
      totalOmzet += o.totalBayar;
      if (dateKey === todayKey) todayRevenue += o.totalBayar;
      if (revByDate[dateKey] !== undefined) revByDate[dateKey] += o.totalBayar;
    }

    if (stOrder !== 'Dibatalkan' && Array.isArray(o.items)) {
      for (var k = 0; k < o.items.length; k++) {
        var it = o.items[k];
        var pid = String(it.id || '');
        if (!pid) continue;
        soldQtyByProd[pid] = (soldQtyByProd[pid] || 0) + (Number(it.qty) || 1);
        soldRevByProd[pid] = (soldRevByProd[pid] || 0) + ((Number(it.qty) || 1) * (Number(it.harga) || 0));
      }
    }
  }

  var customBaru = 0;
  var customCount = 0;
  for (var c = 0; c < customRows.length; c++) {
    var co = mapCustomRow_(customRows[c]);
    if (co.noWA) customerSet[normalizePhone_(co.noWA)] = true;
    var stCustom = co.statusCustom;
    var stCBayar = co.statusBayar;
    var cDateKey = String(co.tanggalRequest || '').substring(0, 10);

    if (stCustom !== 'Dibatalkan') customCount++;
    if (stCustom === 'Selesai') completedTotal++;
    if (stCustom === 'Menunggu Penawaran') customBaru++;
    if (stCustom !== 'Selesai' && stCustom !== 'Dibatalkan') {
      if (stCustom === 'Diproses') sedangDiproses++;
      upcomingSchedule.push({
        id: co.customId,
        type: 'custom',
        title: 'Custom: ' + co.ukuranKue,
        subtitle: co.namaPelanggan + ' • ' + co.rasaBase,
        jadwal: co.jadwalDibutuhkan || co.tanggalRequest,
        status: stCustom
      });
    }
    if (stCBayar === 'Menunggu Verifikasi' && stCustom !== 'Dibatalkan') butuhVerifikasiQris++;
    if (stCBayar === 'Lunas' && stCustom !== 'Dibatalkan') {
      var finalPrice = co.hargaFinalAdmin > 0 ? co.hargaFinalAdmin : co.estimasiHargaDasar;
      totalOmzet += finalPrice;
      if (cDateKey === todayKey) todayRevenue += finalPrice;
      if (revByDate[cDateKey] !== undefined) revByDate[cDateKey] += finalPrice;
    }
  }

  // Format grafik 7 hari
  var revenueSeries = [];
  for (var rv = 0; rv < revKeys.length; rv++) {
    var rk = revKeys[rv];
    var parts = rk.split('-');
    var lbl = parseInt(parts[2], 10) + ' ' + (monthsShort[parseInt(parts[1], 10) - 1] || parts[1]);
    revenueSeries.push({ date: rk, label: lbl, total: revByDate[rk] });
  }

  // 5 Pesanan Terbaru (terbaru di atas)
  var recentOrders = [];
  for (var ro = orderRows.length - 1; ro >= 0 && recentOrders.length < 5; ro--) {
    recentOrders.push(mapOrderRow_(orderRows[ro]));
  }

  // Urutkan jadwal produksi terdekat
  upcomingSchedule.sort(function (a, b) {
    return String(a.jadwal || '').localeCompare(String(b.jadwal || ''));
  });

  // Top 4 Produk Terlaris / Unggulan
  var topProducts = [];
  for (var tp = 0; tp < activeProds.length; tp++) {
    var ap = activeProds[tp];
    topProducts.push({
      id: ap.id,
      nama: ap.nama,
      harga: ap.harga,
      stok: ap.stok,
      fotoUrl: ap.fotoUrl,
      soldQty: soldQtyByProd[ap.id] || 0,
      revenue: soldRevByProd[ap.id] || 0
    });
  }
  topProducts.sort(function (a, b) {
    if (b.soldQty !== a.soldQty) return b.soldQty - a.soldQty;
    return b.revenue - a.revenue;
  });

  // 4 Produk dengan Stok Terendah (Low Stock Monitor)
  var lowStockProducts = activeProds.slice().sort(function (a, b) {
    return a.stok - b.stok;
  }).slice(0, 4).map(function (lp) {
    return { id: lp.id, nama: lp.nama, stok: lp.stok, kategori: lp.kategori, fotoUrl: lp.fotoUrl };
  });

  var testiRowsDash = getDataRows_(SHEET_NAMES.TESTIMONI);
  var revCount = 0;
  var revSum = 0;
  for (var tr = 0; tr < testiRowsDash.length; tr++) {
    if (String(testiRowsDash[tr][COL_TESTIMONI.STATUS] || '').trim() === 'Aktif') {
      revCount++;
      revSum += Number(testiRowsDash[tr][COL_TESTIMONI.RATING]) || 5;
    }
  }
  var avgRatingDash = revCount > 0 ? Math.round((revSum / revCount) * 10) / 10 : 5;

  return {
    totalOmzetLunas: totalOmzet,
    pesananAktif: pesananAktif,
    sedangDiproses: sedangDiproses,
    customBaru: customBaru,
    produkAktif: produkAktif,
    pelangganUnik: Object.keys(customerSet).length,
    avgRating: avgRatingDash,
    totalReviews: revCount,
    butuhVerifikasiQris: butuhVerifikasiQris,
    totalPesananReguler: orderRows.length,
    totalCustomCake: customRows.length,
    revenueSeries: revenueSeries,
    recentOrders: recentOrders,
    upcomingSchedule: upcomingSchedule.slice(0, 5),
    topProducts: topProducts.slice(0, 4),
    lowStockProducts: lowStockProducts,
    channelBreakdown: {
      pickup: pickupCount,
      delivery: deliveryCount,
      custom: customCount
    },
    todaySummary: {
      inProgress: pesananAktif,
      customPending: customBaru,
      pendingQris: butuhVerifikasiQris,
      todayRevenue: todayRevenue,
      completedTotal: completedTotal
    }
  };
}

function adminSaveProduct_(payload) {
  var id = String(payload.id || '').trim();
  var nama = String(payload.nama || '').trim();
  var kategori = String(payload.kategori || 'Birthday Cake').trim();
  var deskripsi = String(payload.deskripsi || '').trim();
  var harga = Number(payload.harga);
  var stok = parseInt(payload.stok, 10);
  var tipe = String(payload.tipe || 'Ready Stock').trim();
  var unggulan = Boolean(payload.unggulan);
  var status = String(payload.status || 'Aktif').trim();
  var fotoUrl = String(payload.fotoUrl || '').trim();
  var cleanVariants = sanitizeVarianUkuran_(payload.varianUkuran);

  if (!nama) throw new Error('Nama produk wajib diisi.');
  if (cleanVariants.length > 0) {
    var minPrice = cleanVariants[0].harga;
    for (var mv = 1; mv < cleanVariants.length; mv++) {
      if (cleanVariants[mv].harga < minPrice) minPrice = cleanVariants[mv].harga;
    }
    harga = minPrice;
  }
  if (isNaN(harga) || harga < 0) throw new Error('Harga produk tidak valid.');
  if (isNaN(stok) || stok < 0) stok = 0;

  var varianJson = cleanVariants.length > 0 ? JSON.stringify(cleanVariants) : '';

  if (payload.fotoBase64) {
    fotoUrl = uploadImageToDrive_(payload.fotoBase64, 'produk-' + Date.now() + '.jpg', 'PRD');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.PRODUK);
    if (sheet.getLastColumn() < 13) {
      sheet.getRange(1, 13).setValue('VarianUkuranJSON');
      styleHeaderRow_(sheet, 13);
    }
    var nowIso = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ss+07:00");

    if (id) {
      var rows = getDataRows_(SHEET_NAMES.PRODUK);
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_PRODUK.ID]) === id) {
          var updatedRow = [
            id,
            sanitizeCell_(nama),
            sanitizeCell_(kategori),
            sanitizeCell_(deskripsi),
            harga,
            stok,
            sanitizeCell_(tipe),
            fotoUrl || String(rows[i][COL_PRODUK.FOTO_URL] || ''),
            unggulan,
            status,
            rows[i][COL_PRODUK.CREATED_AT] || nowIso,
            nowIso,
            varianJson
          ];
          sheet.getRange(i + 2, 1, 1, updatedRow.length).setValues([updatedRow]);
          return mapProductRow_(updatedRow);
        }
      }
      throw new Error('Produk tidak ditemukan: ' + id);
    } else {
      var newId = generateSequentialId_(sheet, COL_PRODUK.ID, 'PRD', '');
      var newRow = [
        newId,
        sanitizeCell_(nama),
        sanitizeCell_(kategori),
        sanitizeCell_(deskripsi),
        harga,
        stok,
        sanitizeCell_(tipe),
        fotoUrl,
        unggulan,
        status,
        nowIso,
        nowIso,
        varianJson
      ];
      sheet.appendRow(newRow);
      return mapProductRow_(newRow);
    }
  } finally {
    lock.releaseLock();
  }
}

function adminDeleteProduct_(payload) {
  var id = String(payload.id || '').trim();
  if (!id) throw new Error('ID produk wajib diisi.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.PRODUK);
    var rows = getDataRows_(SHEET_NAMES.PRODUK);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_PRODUK.ID]) === id) {
        sheet.deleteRow(i + 2);
        return { deletedId: id };
      }
    }
    throw new Error('Produk tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function adminGetOrders_(params) {
  var search = String(params.search || '').trim().toLowerCase();
  var statusFilter = String(params.status || '').trim();
  var payFilter = String(params.paymentStatus || '').trim();
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  var limit = Math.min(50, Math.max(1, parseInt(params.limit, 10) || 10));

  var rows = getDataRows_(SHEET_NAMES.PESANAN);
  var filtered = [];

  // Urutkan terbaru di atas
  for (var i = rows.length - 1; i >= 0; i--) {
    var row = rows[i];
    if (statusFilter && statusFilter !== 'Semua' && String(row[COL_PESANAN.STATUS_PESANAN]) !== statusFilter) {
      continue;
    }
    if (payFilter && payFilter !== 'Semua' && String(row[COL_PESANAN.STATUS_BAYAR]) !== payFilter) {
      continue;
    }
    if (search) {
      var hay = (
        String(row[COL_PESANAN.ORDER_ID]) + ' ' +
        String(row[COL_PESANAN.NO_STRUK]) + ' ' +
        String(row[COL_PESANAN.NAMA]) + ' ' +
        String(row[COL_PESANAN.NO_WA]) + ' ' +
        String(row[COL_PESANAN.NAMA_ZONA])
      ).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    filtered.push(mapOrderRow_(row));
  }

  var total = filtered.length;
  var totalPages = Math.max(1, Math.ceil(total / limit));
  if (page > totalPages) page = totalPages;
  var start = (page - 1) * limit;

  return {
    items: filtered.slice(start, start + limit),
    total: total,
    page: page,
    limit: limit,
    totalPages: totalPages
  };
}

function adminUpdateOrder_(payload) {
  var orderId = String(payload.orderId || '').trim();
  if (!orderId) throw new Error('Order ID wajib diisi.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PESANAN);
    var rows = getDataRows_(SHEET_NAMES.PESANAN);

    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_PESANAN.ORDER_ID]) === orderId) {
        var row = rows[i];
        var oldStatus = String(row[COL_PESANAN.STATUS_PESANAN]);
        var newStatus = payload.statusPesanan !== undefined ? String(payload.statusPesanan) : oldStatus;
        var newStatusBayar = payload.statusBayar !== undefined ? String(payload.statusBayar) : String(row[COL_PESANAN.STATUS_BAYAR]);
        var dilayaniOleh = payload.dilayaniOleh !== undefined ? sanitizeCell_(payload.dilayaniOleh) : row[COL_PESANAN.DILAYANI_OLEH];
        var catatan = payload.catatan !== undefined ? sanitizeCell_(payload.catatan) : row[COL_PESANAN.CATATAN];

        var total = Number(row[COL_PESANAN.TOTAL]) || 0;
        var jumlahBayar = payload.jumlahBayar !== undefined ? Number(payload.jumlahBayar) : Number(row[COL_PESANAN.JUMLAH_BAYAR]);
        if (newStatusBayar === 'Lunas' && (!jumlahBayar || jumlahBayar < total)) {
          jumlahBayar = total;
        }
        var kembalian = jumlahBayar > total ? (jumlahBayar - total) : 0;

        // Sinkronisasi stok otomatis saat dibatalkan / dipulihkan
        if (oldStatus !== 'Dibatalkan' && newStatus === 'Dibatalkan') {
          adjustProductStockFromOrder_(row[COL_PESANAN.ITEMS_JSON], 1);
        } else if (oldStatus === 'Dibatalkan' && newStatus !== 'Dibatalkan') {
          adjustProductStockFromOrder_(row[COL_PESANAN.ITEMS_JSON], -1);
        }

        row[COL_PESANAN.STATUS_PESANAN] = newStatus;
        row[COL_PESANAN.STATUS_BAYAR] = newStatusBayar;
        row[COL_PESANAN.DILAYANI_OLEH] = dilayaniOleh;
        row[COL_PESANAN.CATATAN] = catatan;
        row[COL_PESANAN.JUMLAH_BAYAR] = jumlahBayar;
        row[COL_PESANAN.KEMBALIAN] = kembalian;

        sheet.getRange(i + 2, 1, 1, row.length).setValues([row]);
        return mapOrderRow_(row);
      }
    }
    throw new Error('Pesanan tidak ditemukan: ' + orderId);
  } finally {
    lock.releaseLock();
  }
}

function adjustProductStockFromOrder_(itemsJson, direction) {
  var items = [];
  try {
    items = JSON.parse(itemsJson || '[]');
  } catch (e) {
    return;
  }
  if (!items.length) return;

  var prodSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.PRODUK);
  var lastRow = prodSheet.getLastRow();
  if (lastRow <= 1) return;

  var prodValues = prodSheet.getRange(2, 1, lastRow - 1, 12).getValues();
  var changed = false;

  for (var i = 0; i < items.length; i++) {
    var pid = String(items[i].id || '');
    var qty = parseInt(items[i].qty, 10) || 0;
    for (var p = 0; p < prodValues.length; p++) {
      if (String(prodValues[p][COL_PRODUK.ID]) === pid) {
        var cur = Number(prodValues[p][COL_PRODUK.STOK]) || 0;
        var next = Math.max(0, cur + (direction * qty));
        prodValues[p][COL_PRODUK.STOK] = next;
        changed = true;
        break;
      }
    }
  }

  if (changed) {
    var colStock = [];
    for (var k = 0; k < prodValues.length; k++) {
      colStock.push([prodValues[k][COL_PRODUK.STOK]]);
    }
    prodSheet.getRange(2, COL_PRODUK.STOK + 1, colStock.length, 1).setValues(colStock);
  }
}

function adminGetCustomOrders_(params) {
  var search = String(params.search || '').trim().toLowerCase();
  var statusFilter = String(params.status || '').trim();
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  var limit = Math.min(50, Math.max(1, parseInt(params.limit, 10) || 10));

  var rows = getDataRows_(SHEET_NAMES.CUSTOM_CAKE);
  var filtered = [];

  for (var i = rows.length - 1; i >= 0; i--) {
    var row = rows[i];
    if (statusFilter && statusFilter !== 'Semua' && String(row[COL_CUSTOM.STATUS_CUSTOM]) !== statusFilter) {
      continue;
    }
    if (search) {
      var hay = (
        String(row[COL_CUSTOM.CUSTOM_ID]) + ' ' +
        String(row[COL_CUSTOM.NO_STRUK]) + ' ' +
        String(row[COL_CUSTOM.NAMA]) + ' ' +
        String(row[COL_CUSTOM.NO_WA]) + ' ' +
        String(row[COL_CUSTOM.TEMA])
      ).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    filtered.push(mapCustomRow_(row));
  }

  var total = filtered.length;
  var totalPages = Math.max(1, Math.ceil(total / limit));
  if (page > totalPages) page = totalPages;
  var start = (page - 1) * limit;

  return {
    items: filtered.slice(start, start + limit),
    total: total,
    page: page,
    limit: limit,
    totalPages: totalPages
  };
}

function adminUpdateCustomOrder_(payload) {
  var customId = String(payload.customId || '').trim();
  if (!customId) throw new Error('Custom ID wajib diisi.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.CUSTOM_CAKE);
    var rows = getDataRows_(SHEET_NAMES.CUSTOM_CAKE);

    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_CUSTOM.CUSTOM_ID]) === customId) {
        var row = rows[i];
        var hargaFinal = payload.hargaFinalAdmin !== undefined ? Number(payload.hargaFinalAdmin) : Number(row[COL_CUSTOM.HARGA_FINAL]);
        var statusCustom = payload.statusCustom !== undefined ? String(payload.statusCustom) : String(row[COL_CUSTOM.STATUS_CUSTOM]);
        var statusBayar = payload.statusBayar !== undefined ? String(payload.statusBayar) : String(row[COL_CUSTOM.STATUS_BAYAR]);
        var metodeBayar = payload.metodeBayar !== undefined ? String(payload.metodeBayar) : String(row[COL_CUSTOM.METODE_BAYAR]);
        var catatanAdmin = payload.catatanAdmin !== undefined ? sanitizeCell_(payload.catatanAdmin) : row[COL_CUSTOM.CATATAN_ADMIN];

        // Terbitkan No. Struk otomatis bila harga final sudah ditetapkan & belum punya nomor struk
        var noStruk = String(row[COL_CUSTOM.NO_STRUK] || '').trim();
        if (!noStruk && (hargaFinal > 0 || payload.generateInvoice)) {
          var dateStamp = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd');
          noStruk = generateGlobalInvoiceId_(dateStamp);
        }

        row[COL_CUSTOM.NO_STRUK] = noStruk;
        row[COL_CUSTOM.HARGA_FINAL] = isNaN(hargaFinal) ? 0 : hargaFinal;
        row[COL_CUSTOM.STATUS_CUSTOM] = statusCustom;
        row[COL_CUSTOM.STATUS_BAYAR] = statusBayar;
        row[COL_CUSTOM.METODE_BAYAR] = metodeBayar;
        row[COL_CUSTOM.CATATAN_ADMIN] = catatanAdmin;

        sheet.getRange(i + 2, 1, 1, row.length).setValues([row]);
        return mapCustomRow_(row);
      }
    }
    throw new Error('Request Custom Cake tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function adminGetMasterData_() {
  var zoneRows = getDataRows_(SHEET_NAMES.ZONA_ONGKIR);
  var zones = [];
  for (var z = 0; z < zoneRows.length; z++) zones.push(mapZoneRow_(zoneRows[z]));

  var testiRows = getDataRows_(SHEET_NAMES.TESTIMONI);
  var testimonials = [];
  for (var t = 0; t < testiRows.length; t++) testimonials.push(mapTestimonialRow_(testiRows[t]));

  var refRows = getDataRows_(SHEET_NAMES.HARGA_CUSTOM);
  var customRefs = [];
  for (var r = 0; r < refRows.length; r++) customRefs.push(mapCustomRefRow_(refRows[r]));

  return {
    zones: zones,
    testimonials: testimonials,
    customRefs: customRefs,
    settings: readSettingsMap_()
  };
}

function adminSaveZone_(payload) {
  var id = String(payload.id || '').trim();
  var nama = String(payload.nama || '').trim();
  var tarif = Number(payload.tarif);
  var estimasi = String(payload.estimasi || '').trim();
  var status = String(payload.status || 'Aktif').trim();

  if (!nama) throw new Error('Nama zona wajib diisi.');
  if (isNaN(tarif) || tarif < 0) throw new Error('Tarif ongkir tidak valid.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.ZONA_ONGKIR);
    if (id) {
      var rows = getDataRows_(SHEET_NAMES.ZONA_ONGKIR);
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_ZONA.ID]) === id) {
          var upd = [id, sanitizeCell_(nama), tarif, sanitizeCell_(estimasi), status];
          sheet.getRange(i + 2, 1, 1, upd.length).setValues([upd]);
          return mapZoneRow_(upd);
        }
      }
      throw new Error('Zona tidak ditemukan.');
    } else {
      var newId = generateSequentialId_(sheet, COL_ZONA.ID, 'ZNA', '');
      var newRow = [newId, sanitizeCell_(nama), tarif, sanitizeCell_(estimasi), status];
      sheet.appendRow(newRow);
      return mapZoneRow_(newRow);
    }
  } finally {
    lock.releaseLock();
  }
}

function adminDeleteZone_(payload) {
  return deleteRowById_(SHEET_NAMES.ZONA_ONGKIR, COL_ZONA.ID, payload.id);
}

function adminSaveTestimonial_(payload) {
  var id = String(payload.id || '').trim();
  var nama = String(payload.nama || '').trim();
  var label = String(payload.label || 'Pelanggan').trim();
  var rating = Math.min(5, Math.max(1, parseInt(payload.rating, 10) || 5));
  var ulasan = String(payload.ulasan || '').trim();
  var status = String(payload.status || 'Aktif').trim();
  var fotoUrl = String(payload.fotoUrl || '').trim();

  if (!nama || !ulasan) throw new Error('Nama pelanggan dan isi ulasan wajib diisi.');
  if (payload.fotoBase64) {
    fotoUrl = uploadImageToDrive_(payload.fotoBase64, 'review-admin-' + Date.now() + '.jpg', 'REVIEW');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.TESTIMONI);
    if (sheet.getLastColumn() < 8) {
      if (sheet.getLastColumn() < 7) sheet.getRange(1, 7).setValue('FotoURL');
      sheet.getRange(1, 8).setValue('TanggalReview');
      styleHeaderRow_(sheet, 8);
    }
    if (id) {
      var rows = getDataRows_(SHEET_NAMES.TESTIMONI);
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_TESTIMONI.ID]) === id) {
          var existingFoto = fotoUrl || String(rows[i][COL_TESTIMONI.FOTO_URL] || '');
          var existingTgl = String(rows[i][COL_TESTIMONI.TANGGAL] || nowFormatted_());
          var upd = [id, sanitizeCell_(nama), sanitizeCell_(label), rating, sanitizeCell_(ulasan), status, existingFoto, existingTgl];
          sheet.getRange(i + 2, 1, 1, upd.length).setValues([upd]);
          return mapTestimonialRow_(upd);
        }
      }
      throw new Error('Testimoni tidak ditemukan.');
    } else {
      var newId = generateSequentialId_(sheet, COL_TESTIMONI.ID, 'TST', '');
      var newRow = [newId, sanitizeCell_(nama), sanitizeCell_(label), rating, sanitizeCell_(ulasan), status, fotoUrl, nowFormatted_()];
      sheet.appendRow(newRow);
      return mapTestimonialRow_(newRow);
    }
  } finally {
    lock.releaseLock();
  }
}

function adminDeleteTestimonial_(payload) {
  return deleteRowById_(SHEET_NAMES.TESTIMONI, COL_TESTIMONI.ID, payload.id);
}

function adminSaveCustomRef_(payload) {
  var id = String(payload.id || '').trim();
  var tipe = String(payload.tipe || 'Ukuran').trim();
  var nama = String(payload.nama || '').trim();
  var harga = Number(payload.harga) || 0;
  var status = String(payload.status || 'Aktif').trim();

  if (!nama) throw new Error('Nama pilihan custom wajib diisi.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.HARGA_CUSTOM);
    if (id) {
      var rows = getDataRows_(SHEET_NAMES.HARGA_CUSTOM);
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_HARGA_CUSTOM.ID]) === id) {
          var upd = [id, sanitizeCell_(tipe), sanitizeCell_(nama), harga, status];
          sheet.getRange(i + 2, 1, 1, upd.length).setValues([upd]);
          return mapCustomRefRow_(upd);
        }
      }
      throw new Error('Referensi harga custom tidak ditemukan.');
    } else {
      var newId = generateSequentialId_(sheet, COL_HARGA_CUSTOM.ID, 'REF', '');
      var newRow = [newId, sanitizeCell_(tipe), sanitizeCell_(nama), harga, status];
      sheet.appendRow(newRow);
      return mapCustomRefRow_(newRow);
    }
  } finally {
    lock.releaseLock();
  }
}

function adminDeleteCustomRef_(payload) {
  return deleteRowById_(SHEET_NAMES.HARGA_CUSTOM, COL_HARGA_CUSTOM.ID, payload.id);
}

function adminSaveSettings_(payload) {
  var updates = payload.settings || {};
  if (payload.qrisBase64) {
    updates.QrisImageURL = uploadImageToDrive_(payload.qrisBase64, 'qris-toko-' + Date.now() + '.jpg', 'QRIS-TOKO');
  }
  if (payload.heroBase64) {
    updates.HeroImageURL = uploadImageToDrive_(payload.heroBase64, 'hero-homepage-' + Date.now() + '.jpg', 'HERO');
  }
  if (payload.aboutBase64) {
    updates.AboutImageURL = uploadImageToDrive_(payload.aboutBase64, 'about-homepage-' + Date.now() + '.jpg', 'ABOUT');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.PENGATURAN);
    var rows = getDataRows_(SHEET_NAMES.PENGATURAN);
    var existingKeyRow = {};
    for (var i = 0; i < rows.length; i++) {
      var kName = String(rows[i][COL_PENGATURAN.KUNCI] || '').trim();
      if (kName) existingKeyRow[kName] = i + 2;
    }

    var keys = Object.keys(updates);
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      var val = sanitizeCell_(updates[key]);
      if (existingKeyRow[key]) {
        sheet.getRange(existingKeyRow[key], COL_PENGATURAN.NILAI + 1).setValue(val);
      } else {
        sheet.appendRow([sanitizeCell_(key), val, 'Pengaturan toko']);
      }
    }

    return readSettingsMap_();
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * HELPERS: MAPPER, SEQUENTIAL ID (MAX+1), DRIVE UPLOAD, SANITASI
 * ============================================================================ */

function getDataRows_(sheetName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('Tab "' + sheetName + '" belum ada. Jalankan setupDatabase() di setup.gs terlebih dahulu.');
  }
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) return [];
  return sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
}

function readSettingsMap_() {
  var rows = getDataRows_(SHEET_NAMES.PENGATURAN);
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var key = String(rows[i][COL_PENGATURAN.KUNCI] || '').trim();
    if (key) {
      map[key] = String(rows[i][COL_PENGATURAN.NILAI] || '');
    }
  }
  return map;
}

function findRefPrice_(refRows, tipe, namaPilihan) {
  for (var i = 0; i < refRows.length; i++) {
    if (
      String(refRows[i][COL_HARGA_CUSTOM.STATUS]) === 'Aktif' &&
      String(refRows[i][COL_HARGA_CUSTOM.TIPE]) === tipe &&
      String(refRows[i][COL_HARGA_CUSTOM.NAMA]) === namaPilihan
    ) {
      return Number(refRows[i][COL_HARGA_CUSTOM.HARGA]) || 0;
    }
  }
  return 0;
}

function deleteRowById_(sheetName, idColIdx, targetId) {
  var id = String(targetId || '').trim();
  if (!id) throw new Error('ID data wajib diisi.');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
    var rows = getDataRows_(sheetName);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][idColIdx]) === id) {
        sheet.deleteRow(i + 2);
        return { deletedId: id };
      }
    }
    throw new Error('Data tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

/**
 * Generator ID Sekuensial Anti-Tabrakan: memindai MAX + 1 (bukan rowCount + 1).
 */
function generateSequentialId_(sheet, colIdx, prefix, dateStamp) {
  var fullPrefix = dateStamp ? (prefix + '-' + dateStamp + '-') : (prefix + '-');
  var maxNum = findMaxSequenceInSheet_(sheet, colIdx, fullPrefix);
  return fullPrefix + padNumber_(maxNum + 1, 3);
}

/**
 * Generator No. Struk Global (INV-YYYYMMDD-XXX) memindai sheet Pesanan & CustomCake.
 */
function generateGlobalInvoiceId_(dateStamp) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var fullPrefix = 'INV-' + dateStamp + '-';
  var max1 = findMaxSequenceInSheet_(ss.getSheetByName(SHEET_NAMES.PESANAN), COL_PESANAN.NO_STRUK, fullPrefix);
  var max2 = findMaxSequenceInSheet_(ss.getSheetByName(SHEET_NAMES.CUSTOM_CAKE), COL_CUSTOM.NO_STRUK, fullPrefix);
  var nextNum = Math.max(max1, max2) + 1;
  return fullPrefix + padNumber_(nextNum, 3);
}

function findMaxSequenceInSheet_(sheet, colIdx, fullPrefix) {
  if (!sheet) return 0;
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 0;
  var values = sheet.getRange(2, colIdx + 1, lastRow - 1, 1).getValues();
  var maxNum = 0;
  for (var i = 0; i < values.length; i++) {
    var val = String(values[i][0] || '').trim();
    if (val.indexOf(fullPrefix) === 0) {
      var suffix = val.substring(fullPrefix.length);
      var parsed = parseInt(suffix, 10);
      if (!isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return maxNum;
}

function padNumber_(num, size) {
  var s = String(num);
  while (s.length < size) s = '0' + s;
  return s;
}

/**
 * Upload gambar terkompresi (base64 data URL) ke folder Google Drive.
 */
function uploadImageToDrive_(base64Input, fileName, prefix) {
  var str = String(base64Input || '').trim();
  if (!str) return '';

  var mimeType = 'image/jpeg';
  var base64Body = str;
  var match = str.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) {
    mimeType = match[1];
    base64Body = match[2];
  }

  var bytes = Utilities.base64Decode(base64Body);
  if (bytes.length > 3.5 * 1024 * 1024) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 3 MB).');
  }

  var folderId = ensureAssetDriveFolder_();
  var folder = DriveApp.getFolderById(folderId);
  var safeName = (prefix || 'IMG') + '-' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss') + '-' + fileName.replace(/[^a-zA-Z0-9._-]/g, '');
  var blob = Utilities.newBlob(bytes, mimeType, safeName);
  var file = folder.createFile(blob);

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    Logger.log('Izin file Drive: ' + err.message);
  }

  return 'https://lh3.googleusercontent.com/d/' + file.getId();
}

function parseVarianUkuran_(raw) {
  if (!raw) return [];
  try {
    var parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    var out = [];
    for (var i = 0; i < parsed.length; i++) {
      var uk = String((parsed[i] && parsed[i].ukuran) || '').trim();
      var hg = Number(parsed[i] && parsed[i].harga);
      if (uk && !isNaN(hg) && hg >= 0) {
        out.push({ ukuran: uk, harga: hg });
      }
    }
    return out;
  } catch (e) {
    return [];
  }
}

function sanitizeVarianUkuran_(arr) {
  if (!Array.isArray(arr)) return [];
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    var uk = sanitizeCell_(arr[i] && arr[i].ukuran);
    var hg = Number(arr[i] && arr[i].harga);
    if (uk && !isNaN(hg) && hg >= 0) {
      out.push({ ukuran: uk, harga: hg });
    }
  }
  return out;
}

function mapProductRow_(row) {
  return {
    id: String(row[COL_PRODUK.ID] || ''),
    nama: String(row[COL_PRODUK.NAMA] || ''),
    kategori: String(row[COL_PRODUK.KATEGORI] || ''),
    deskripsi: String(row[COL_PRODUK.DESKRIPSI] || ''),
    harga: Number(row[COL_PRODUK.HARGA]) || 0,
    stok: Number(row[COL_PRODUK.STOK]) || 0,
    tipe: String(row[COL_PRODUK.TIPE] || 'Ready Stock'),
    fotoUrl: String(row[COL_PRODUK.FOTO_URL] || ''),
    unggulan: row[COL_PRODUK.UNGGULAN] === true || String(row[COL_PRODUK.UNGGULAN]).toUpperCase() === 'TRUE',
    status: String(row[COL_PRODUK.STATUS] || 'Aktif'),
    createdAt: String(row[COL_PRODUK.CREATED_AT] || ''),
    updatedAt: String(row[COL_PRODUK.UPDATED_AT] || ''),
    varianUkuran: parseVarianUkuran_(row[COL_PRODUK.VARIAN_UKURAN])
  };
}

function mapOrderRow_(row) {
  var items = [];
  try {
    items = JSON.parse(row[COL_PESANAN.ITEMS_JSON] || '[]');
  } catch (e) {
    items = [];
  }
  return {
    type: 'regular',
    orderId: String(row[COL_PESANAN.ORDER_ID] || ''),
    noStruk: String(row[COL_PESANAN.NO_STRUK] || ''),
    tanggalWaktu: String(row[COL_PESANAN.TANGGAL] || ''),
    namaPelanggan: String(row[COL_PESANAN.NAMA] || ''),
    noWA: String(row[COL_PESANAN.NO_WA] || ''),
    metodePengiriman: String(row[COL_PESANAN.METODE_KIRIM] || 'Pick Up'),
    zonaId: String(row[COL_PESANAN.ZONA_ID] || ''),
    namaZona: String(row[COL_PESANAN.NAMA_ZONA] || '-'),
    alamatPengiriman: String(row[COL_PESANAN.ALAMAT] || ''),
    jadwalAmbilKirim: String(row[COL_PESANAN.JADWAL] || ''),
    items: items,
    subtotal: Number(row[COL_PESANAN.SUBTOTAL]) || 0,
    ongkir: Number(row[COL_PESANAN.ONGKIR]) || 0,
    totalBayar: Number(row[COL_PESANAN.TOTAL]) || 0,
    metodeBayar: String(row[COL_PESANAN.METODE_BAYAR] || 'COD'),
    statusBayar: String(row[COL_PESANAN.STATUS_BAYAR] || 'Belum Bayar'),
    buktiBayarUrl: String(row[COL_PESANAN.BUKTI_URL] || ''),
    statusPesanan: String(row[COL_PESANAN.STATUS_PESANAN] || 'Menunggu Konfirmasi'),
    dilayaniOleh: String(row[COL_PESANAN.DILAYANI_OLEH] || 'Admin Cila Cakeland'),
    catatan: String(row[COL_PESANAN.CATATAN] || ''),
    jumlahBayar: Number(row[COL_PESANAN.JUMLAH_BAYAR]) || 0,
    kembalian: Number(row[COL_PESANAN.KEMBALIAN]) || 0
  };
}

function mapCustomRow_(row) {
  return {
    type: 'custom',
    customId: String(row[COL_CUSTOM.CUSTOM_ID] || ''),
    noStruk: String(row[COL_CUSTOM.NO_STRUK] || ''),
    tanggalRequest: String(row[COL_CUSTOM.TANGGAL] || ''),
    namaPelanggan: String(row[COL_CUSTOM.NAMA] || ''),
    noWA: String(row[COL_CUSTOM.NO_WA] || ''),
    ukuranKue: String(row[COL_CUSTOM.UKURAN] || ''),
    rasaBase: String(row[COL_CUSTOM.RASA] || ''),
    isianKrim: String(row[COL_CUSTOM.ISIAN] || ''),
    temaTulisan: String(row[COL_CUSTOM.TEMA] || ''),
    fotoReferensiUrl: String(row[COL_CUSTOM.FOTO_REF] || ''),
    jadwalDibutuhkan: String(row[COL_CUSTOM.JADWAL] || ''),
    metodePengiriman: String(row[COL_CUSTOM.METODE_KIRIM] || 'Pick Up'),
    namaZona: String(row[COL_CUSTOM.NAMA_ZONA] || '-'),
    alamatPengiriman: String(row[COL_CUSTOM.ALAMAT] || ''),
    ongkir: Number(row[COL_CUSTOM.ONGKIR]) || 0,
    estimasiHargaDasar: Number(row[COL_CUSTOM.ESTIMASI]) || 0,
    hargaFinalAdmin: Number(row[COL_CUSTOM.HARGA_FINAL]) || 0,
    metodeBayar: String(row[COL_CUSTOM.METODE_BAYAR] || 'QRIS'),
    statusBayar: String(row[COL_CUSTOM.STATUS_BAYAR] || 'Menunggu Penawaran'),
    buktiBayarUrl: String(row[COL_CUSTOM.BUKTI_URL] || ''),
    statusCustom: String(row[COL_CUSTOM.STATUS_CUSTOM] || 'Menunggu Penawaran'),
    catatanAdmin: String(row[COL_CUSTOM.CATATAN_ADMIN] || '')
  };
}

function mapZoneRow_(row) {
  return {
    id: String(row[COL_ZONA.ID] || ''),
    nama: String(row[COL_ZONA.NAMA] || ''),
    tarif: Number(row[COL_ZONA.TARIF]) || 0,
    estimasi: String(row[COL_ZONA.ESTIMASI] || ''),
    status: String(row[COL_ZONA.STATUS] || 'Aktif')
  };
}

function mapTestimonialRow_(row) {
  return {
    id: String(row[COL_TESTIMONI.ID] || ''),
    nama: String(row[COL_TESTIMONI.NAMA] || ''),
    label: String(row[COL_TESTIMONI.LABEL] || 'Pelanggan'),
    rating: Number(row[COL_TESTIMONI.RATING]) || 5,
    ulasan: String(row[COL_TESTIMONI.ULASAN] || ''),
    status: String(row[COL_TESTIMONI.STATUS] || 'Aktif'),
    fotoUrl: String(row[COL_TESTIMONI.FOTO_URL] || ''),
    tanggal: String(row[COL_TESTIMONI.TANGGAL] || '')
  };
}

function mapCustomRefRow_(row) {
  return {
    id: String(row[COL_HARGA_CUSTOM.ID] || ''),
    tipe: String(row[COL_HARGA_CUSTOM.TIPE] || ''),
    nama: String(row[COL_HARGA_CUSTOM.NAMA] || ''),
    harga: Number(row[COL_HARGA_CUSTOM.HARGA]) || 0,
    status: String(row[COL_HARGA_CUSTOM.STATUS] || 'Aktif')
  };
}

function sanitizeCell_(val) {
  if (val === null || val === undefined) return '';
  var s = String(val).trim();
  if (s && /^[=+\-@]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function normalizePhone_(raw) {
  var digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.indexOf('62') === 0) {
    digits = '0' + digits.substring(2);
  }
  return digits;
}

function nowFormatted_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
}
