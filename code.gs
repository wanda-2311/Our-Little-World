/**
 * DompetKu - Backend Controller & Business Logic API (Google Apps Script)
 * File: code.gs
 * Standar: Index-Based Mapping (COL), LockService MAX+1 ID, Server-Side Filter/Pagination.
 */

var SHEET_NAME = {
  TRANSAKSI: 'Transaksi',
  TABUNGAN: 'Tabungan',
  CICILAN: 'Cicilan',
  KATEGORI: 'Kategori'
};

var COL_TRX = {
  ID: 0,
  TANGGAL: 1,
  JENIS: 2,
  KATEGORI: 3,
  NOMINAL: 4,
  CATATAN: 5,
  REF_ID: 6,
  DIBUAT_PADA: 7
};

var COL_TAB = {
  ID: 0,
  NAMA: 1,
  JENIS: 2,
  TARGET: 3,
  TERKUMPUL: 4,
  CATATAN: 5,
  DIBUAT_PADA: 6
};

var COL_CIC = {
  ID: 0,
  NAMA: 1,
  TOTAL_HARGA: 2,
  DP: 3,
  TENOR: 4,
  CICILAN_PER_BULAN: 5,
  TERBAYAR_BULAN: 6,
  TOTAL_TERBAYAR: 7,
  JATUH_TEMPO: 8,
  STATUS: 9,
  DIBUAT_PADA: 10
};

var COL_KAT = {
  ID: 0,
  NAMA: 1,
  JENIS: 2,
  IKON: 3
};

var BULAN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * Entry point Web App Google Apps Script.
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('DompetKu — Catatan Keuangan')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover');
}

/**
 * Endpoint JSON API untuk Vercel Serverless Proxy (/api/gas).
 * Menggunakan whitelist action tanpa API Key sesuai konfigurasi pengguna (v1.2.1).
 */
function doPost(e) {
  try {
    var rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var req = JSON.parse(rawBody);
    var action = String(req.action || '').trim();
    var payload = req.payload;
    var handlers = {
      getBerandaData: function () { return getBerandaData(); },
      getTransaksiList: function (p) { return getTransaksiList(p); },
      getNextEntityId: function (p) { return getNextEntityId(p); },
      saveTransaksi: function (p) { return saveTransaksi(p); },
      deleteTransaksi: function (p) { return deleteTransaksi(p); },
      exportTransaksiCsv: function (p) { return exportTransaksiCsv(p); },
      getTabunganList: function () { return getTabunganList(); },
      saveTabungan: function (p) { return saveTabungan(p); },
      mutasiTabungan: function (p) { return mutasiTabungan(p); },
      deleteTabungan: function (p) { return deleteTabungan(p); },
      getCicilanList: function () { return getCicilanList(); },
      saveCicilan: function (p) { return saveCicilan(p); },
      bayarCicilan: function (p) { return bayarCicilan(p); },
      deleteCicilan: function (p) { return deleteCicilan(p); },
      addKategori: function (p) { return addKategori(p); }
    };

    if (!handlers[action]) {
      return jsonResponse_({
        success: false,
        error: 'Action API tidak dikenali: ' + action
      });
    }

    var result = handlers[action](payload);
    return jsonResponse_(result);
  } catch (err) {
    return jsonResponse_({
      success: false,
      error: (err && err.message) ? err.message : String(err || 'Terjadi kesalahan pada server Apps Script.')
    });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================================================================
 * HELPER INTERNAL & UTILITAS DATABASE
 * ============================================================================ */

function getSpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Google Sheets tidak ditemukan. Jalankan skrip ini dari Spreadsheet yang terhubung.');
  }
  return ss;
}

function getSheetSafe_(name) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(name);
  }
  return sheet;
}

function readSheetRows_(name) {
  var sheet = getSheetSafe_(name);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }
  var lastCol = sheet.getLastColumn();
  return sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
}

function toNumber_(val) {
  if (typeof val === 'number') {
    return isNaN(val) ? 0 : val;
  }
  var cleaned = String(val || '').replace(/[^\d.-]/g, '');
  var parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

function sanitizeText_(val, maxLen) {
  var text = String(val === null || val === undefined ? '' : val).trim();
  if (maxLen && text.length > maxLen) {
    text = text.substring(0, maxLen);
  }
  return text;
}

function formatDateIso_(val) {
  if (!val) {
    return getTodayIso_();
  }
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  var s = String(val).trim();
  var m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) {
    return m[1];
  }
  var parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return getTodayIso_();
}

function getTodayIso_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function getCurrentYm_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMM');
}

function addMonthsToIso_(isoDate, monthsDelta) {
  var parts = formatDateIso_(isoDate).split('-');
  var y = parseInt(parts[0], 10);
  var m = parseInt(parts[1], 10) - 1;
  var d = parseInt(parts[2], 10);
  var targetMonthIndex = m + monthsDelta;
  var targetDate = new Date(y, targetMonthIndex, 1);
  var lastDayOfTarget = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
  targetDate.setDate(Math.min(d, lastDayOfTarget));
  return Utilities.formatDate(targetDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function diffDaysFromToday_(isoDate) {
  var todayParts = getTodayIso_().split('-');
  var dueParts = formatDateIso_(isoDate).split('-');
  var t = new Date(parseInt(todayParts[0], 10), parseInt(todayParts[1], 10) - 1, parseInt(todayParts[2], 10));
  var d = new Date(parseInt(dueParts[0], 10), parseInt(dueParts[1], 10) - 1, parseInt(dueParts[2], 10));
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}

/**
 * Generator ID Sekuensial Anti-Tabrakan (MAX + 1 per PREFIX-YYYYMM).
 * Wajib dipanggil di dalam LockService saat menyimpan data.
 */
function generateSequentialId_(sheetName, colIdIndex, prefix) {
  var ym = getCurrentYm_();
  var head = prefix + '-' + ym + '-';
  var rows = readSheetRows_(sheetName);
  var maxSeq = 0;

  for (var i = 0; i < rows.length; i++) {
    var existingId = String(rows[i][colIdIndex] || '').trim();
    if (existingId.indexOf(head) === 0) {
      var suffix = existingId.substring(head.length);
      var num = parseInt(suffix, 10);
      if (!isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }

  var nextNum = maxSeq + 1;
  var padded = ('000' + nextNum).slice(-3);
  if (nextNum > 999) {
    padded = String(nextNum);
  }
  return head + padded;
}

function computeSaldoSummary_() {
  var rows = readSheetRows_(SHEET_NAME.TRANSAKSI);
  var totalPemasukan = 0;
  var totalPengeluaran = 0;

  for (var i = 0; i < rows.length; i++) {
    var jenis = String(rows[i][COL_TRX.JENIS] || '').trim();
    var nominal = toNumber_(rows[i][COL_TRX.NOMINAL]);
    if (jenis === 'Pemasukan') {
      totalPemasukan += nominal;
    } else if (jenis === 'Pengeluaran') {
      totalPengeluaran += nominal;
    }
  }

  return {
    totalPemasukan: Math.round(totalPemasukan),
    totalPengeluaran: Math.round(totalPengeluaran),
    saldo: Math.round(totalPemasukan - totalPengeluaran)
  };
}

function mapTransaksiRow_(row) {
  return {
    id: String(row[COL_TRX.ID] || ''),
    tanggal: formatDateIso_(row[COL_TRX.TANGGAL]),
    jenis: String(row[COL_TRX.JENIS] || ''),
    kategori: String(row[COL_TRX.KATEGORI] || ''),
    nominal: Math.round(toNumber_(row[COL_TRX.NOMINAL])),
    catatan: String(row[COL_TRX.CATATAN] || ''),
    refId: String(row[COL_TRX.REF_ID] || ''),
    dibuatPada: String(row[COL_TRX.DIBUAT_PADA] || '')
  };
}

function mapTabunganRow_(row) {
  var target = Math.round(toNumber_(row[COL_TAB.TARGET]));
  var terkumpul = Math.round(toNumber_(row[COL_TAB.TERKUMPUL]));
  var progressPersen = target > 0 ? Math.min(100, Math.round((terkumpul / target) * 100)) : 0;
  return {
    id: String(row[COL_TAB.ID] || ''),
    nama: String(row[COL_TAB.NAMA] || ''),
    jenis: String(row[COL_TAB.JENIS] || 'Tabungan'),
    target: target,
    terkumpul: terkumpul,
    sisaTarget: Math.max(0, target - terkumpul),
    progressPersen: progressPersen,
    catatan: String(row[COL_TAB.CATATAN] || ''),
    dibuatPada: String(row[COL_TAB.DIBUAT_PADA] || '')
  };
}

function mapCicilanRow_(row) {
  var totalHarga = Math.round(toNumber_(row[COL_CIC.TOTAL_HARGA]));
  var dp = Math.round(toNumber_(row[COL_CIC.DP]));
  var tenor = Math.max(1, Math.round(toNumber_(row[COL_CIC.TENOR])));
  var pokokPinjaman = Math.max(0, totalHarga - dp);
  var cicilanPerBulan = Math.round(toNumber_(row[COL_CIC.CICILAN_PER_BULAN]));
  if (cicilanPerBulan <= 0 && pokokPinjaman > 0) {
    cicilanPerBulan = Math.round(pokokPinjaman / tenor);
  }
  var terbayarBulan = Math.max(0, Math.round(toNumber_(row[COL_CIC.TERBAYAR_BULAN])));
  var totalTerbayar = Math.max(0, Math.round(toNumber_(row[COL_CIC.TOTAL_TERBAYAR])));
  var jatuhTempo = formatDateIso_(row[COL_CIC.JATUH_TEMPO]);
  var status = (pokokPinjaman <= 0 || totalTerbayar >= pokokPinjaman) ? 'LUNAS' : 'AKTIF';
  var progressPersen = pokokPinjaman > 0 ? Math.min(100, Math.round((totalTerbayar / pokokPinjaman) * 100)) : 100;
  if (status === 'LUNAS') {
    progressPersen = 100;
  }
  var sisaBayar = status === 'LUNAS' ? 0 : Math.max(0, pokokPinjaman - totalTerbayar);
  var hariLagi = status === 'LUNAS' ? 9999 : diffDaysFromToday_(jatuhTempo);

  return {
    id: String(row[COL_CIC.ID] || ''),
    nama: String(row[COL_CIC.NAMA] || ''),
    totalHarga: totalHarga,
    dp: dp,
    pokokPinjaman: pokokPinjaman,
    tenor: tenor,
    cicilanPerBulan: cicilanPerBulan,
    terbayarBulan: terbayarBulan,
    totalTerbayar: totalTerbayar,
    sisaBayar: sisaBayar,
    jatuhTempo: jatuhTempo,
    hariLagi: hariLagi,
    status: status,
    progressPersen: progressPersen,
    dibuatPada: String(row[COL_CIC.DIBUAT_PADA] || '')
  };
}

function getKategoriList_() {
  var rows = readSheetRows_(SHEET_NAME.KATEGORI);
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    var nama = String(rows[i][COL_KAT.NAMA] || '').trim();
    if (!nama) continue;
    list.push({
      id: String(rows[i][COL_KAT.ID] || ''),
      nama: nama,
      jenis: String(rows[i][COL_KAT.JENIS] || 'Pengeluaran').trim(),
      ikon: String(rows[i][COL_KAT.IKON] || 'tag').trim()
    });
  }
  return list;
}

/* ============================================================================
 * API 1: BERANDA (DASHBOARD AGGREGATION)
 * ============================================================================ */

function getBerandaData() {
  var trxRows = readSheetRows_(SHEET_NAME.TRANSAKSI);
  var tabRows = readSheetRows_(SHEET_NAME.TABUNGAN);
  var cicRows = readSheetRows_(SHEET_NAME.CICILAN);

  var now = new Date();
  var tz = Session.getScriptTimeZone();
  var currentYmKey = Utilities.formatDate(now, tz, 'yyyy-MM');

  // Siapkan bucket 6 bulan terakhir untuk Grafik Gelombang
  var monthBuckets = [];
  var monthMap = {};
  for (var m = 5; m >= 0; m--) {
    var d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    var ymKey = Utilities.formatDate(d, tz, 'yyyy-MM');
    var item = {
      key: ymKey,
      label: BULAN_SHORT[d.getMonth()],
      tahun: d.getFullYear(),
      pemasukan: 0,
      pengeluaran: 0
    };
    monthBuckets.push(item);
    monthMap[ymKey] = item;
  }

  var totalPemasukan = 0;
  var totalPengeluaran = 0;
  var bulanIniPemasukan = 0;
  var bulanIniPengeluaran = 0;
  var allTrx = [];

  for (var i = 0; i < trxRows.length; i++) {
    var trx = mapTransaksiRow_(trxRows[i]);
    if (!trx.id) continue;
    allTrx.push(trx);

    var ym = trx.tanggal.substring(0, 7);
    if (trx.jenis === 'Pemasukan') {
      totalPemasukan += trx.nominal;
      if (ym === currentYmKey) bulanIniPemasukan += trx.nominal;
      if (monthMap[ym]) monthMap[ym].pemasukan += trx.nominal;
    } else if (trx.jenis === 'Pengeluaran') {
      totalPengeluaran += trx.nominal;
      if (ym === currentYmKey) bulanIniPengeluaran += trx.nominal;
      if (monthMap[ym]) monthMap[ym].pengeluaran += trx.nominal;
    }
  }

  // Sort terbaru untuk preview di Beranda
  allTrx.sort(function (a, b) {
    if (b.tanggal !== a.tanggal) return b.tanggal.localeCompare(a.tanggal);
    return b.id.localeCompare(a.id);
  });

  // Agregasi Tabungan & Dana Darurat
  var tabList = [];
  var totalTarget = 0;
  var totalTerkumpul = 0;
  for (var t = 0; t < tabRows.length; t++) {
    var tab = mapTabunganRow_(tabRows[t]);
    if (!tab.id) continue;
    tabList.push(tab);
    totalTarget += tab.target;
    totalTerkumpul += tab.terkumpul;
  }

  // Agregasi Cicilan Jatuh Tempo (aktif diurutkan paling dekat jatuh tempo)
  var cicilanAktif = [];
  var totalSisaCicilan = 0;
  for (var c = 0; c < cicRows.length; c++) {
    var cic = mapCicilanRow_(cicRows[c]);
    if (!cic.id) continue;
    if (cic.status !== 'LUNAS') {
      cicilanAktif.push(cic);
      totalSisaCicilan += cic.sisaBayar;
    }
  }
  cicilanAktif.sort(function (a, b) {
    return a.jatuhTempo.localeCompare(b.jatuhTempo);
  });

  var rasioPengeluaran = 0;
  if (bulanIniPemasukan > 0) {
    rasioPengeluaran = Math.min(100, Math.round((bulanIniPengeluaran / bulanIniPemasukan) * 100));
  } else if (bulanIniPengeluaran > 0) {
    rasioPengeluaran = 100;
  }

  return {
    success: true,
    saldo: Math.round(totalPemasukan - totalPengeluaran),
    totalPemasukan: Math.round(totalPemasukan),
    totalPengeluaran: Math.round(totalPengeluaran),
    bulanIni: {
      key: currentYmKey,
      label: BULAN_SHORT[now.getMonth()] + ' ' + now.getFullYear(),
      pemasukan: Math.round(bulanIniPemasukan),
      pengeluaran: Math.round(bulanIniPengeluaran),
      rasioPersen: rasioPengeluaran
    },
    grafik6Bulan: monthBuckets,
    tabunganSummary: {
      totalTarget: Math.round(totalTarget),
      totalTerkumpul: Math.round(totalTerkumpul),
      progressPersen: totalTarget > 0 ? Math.min(100, Math.round((totalTerkumpul / totalTarget) * 100)) : 0,
      items: tabList.slice(0, 4),
      totalCount: tabList.length
    },
    cicilanSummary: {
      totalSisaKewajiban: Math.round(totalSisaCicilan),
      jumlahAktif: cicilanAktif.length,
      jatuhTempoItems: cicilanAktif.slice(0, 4)
    },
    transaksiTerbaru: allTrx.slice(0, 5),
    kategori: getKategoriList_(),
    today: getTodayIso_()
  };
}

/* ============================================================================
 * API 2: TRANSAKSI (SERVER-SIDE SEARCH, FILTER, PAGINATION, CRUD & CSV)
 * ============================================================================ */

function filterTransaksiRows_(params) {
  var opts = params || {};
  var search = String(opts.search || '').trim().toLowerCase();
  var jenis = String(opts.jenis || '').trim();
  var kategori = String(opts.kategori || '').trim();
  var bulan = String(opts.bulan || '').trim(); // YYYY-MM atau kosong

  var rows = readSheetRows_(SHEET_NAME.TRANSAKSI);
  var filtered = [];
  var sumPemasukan = 0;
  var sumPengeluaran = 0;

  for (var i = 0; i < rows.length; i++) {
    var trx = mapTransaksiRow_(rows[i]);
    if (!trx.id) continue;

    if (jenis && jenis !== 'SEMUA' && trx.jenis !== jenis) continue;
    if (kategori && kategori !== 'SEMUA' && trx.kategori !== kategori) continue;
    if (bulan && trx.tanggal.substring(0, 7) !== bulan) continue;

    if (search) {
      var haystack = (trx.id + ' ' + trx.kategori + ' ' + trx.catatan + ' ' + trx.jenis + ' ' + trx.nominal).toLowerCase();
      if (haystack.indexOf(search) === -1) continue;
    }

    filtered.push(trx);
    if (trx.jenis === 'Pemasukan') {
      sumPemasukan += trx.nominal;
    } else if (trx.jenis === 'Pengeluaran') {
      sumPengeluaran += trx.nominal;
    }
  }

  filtered.sort(function (a, b) {
    if (b.tanggal !== a.tanggal) return b.tanggal.localeCompare(a.tanggal);
    return b.id.localeCompare(a.id);
  });

  return {
    items: filtered,
    summary: {
      pemasukan: Math.round(sumPemasukan),
      pengeluaran: Math.round(sumPengeluaran),
      selisih: Math.round(sumPemasukan - sumPengeluaran)
    }
  };
}

function getTransaksiList(params) {
  var opts = params || {};
  var page = Math.max(1, parseInt(opts.page, 10) || 1);
  var limit = Math.min(50, Math.max(5, parseInt(opts.limit, 10) || 15));

  var result = filterTransaksiRows_(opts);
  var total = result.items.length;
  var offset = (page - 1) * limit;
  var sliced = result.items.slice(offset, offset + limit);

  return {
    success: true,
    items: sliced,
    total: total,
    page: page,
    limit: limit,
    hasMore: offset + sliced.length < total,
    summary: result.summary,
    nextId: generateSequentialId_(SHEET_NAME.TRANSAKSI, COL_TRX.ID, 'TRX'),
    kategori: getKategoriList_()
  };
}

function getNextEntityId(entityType) {
  var type = String(entityType || '').toUpperCase();
  if (type === 'TABUNGAN') {
    return { success: true, nextId: generateSequentialId_(SHEET_NAME.TABUNGAN, COL_TAB.ID, 'TAB') };
  }
  if (type === 'CICILAN') {
    return { success: true, nextId: generateSequentialId_(SHEET_NAME.CICILAN, COL_CIC.ID, 'CIC') };
  }
  return { success: true, nextId: generateSequentialId_(SHEET_NAME.TRANSAKSI, COL_TRX.ID, 'TRX') };
}

function saveTransaksi(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var data = payload || {};
    var isEdit = Boolean(data.id && String(data.mode || '') === 'edit');
    var tanggal = formatDateIso_(data.tanggal);
    var jenis = sanitizeText_(data.jenis, 30);
    var kategori = sanitizeText_(data.kategori, 60);
    var nominal = Math.round(toNumber_(data.nominal));
    var catatan = sanitizeText_(data.catatan, 240);

    if (jenis !== 'Pemasukan' && jenis !== 'Pengeluaran') {
      throw new Error('Jenis transaksi harus Pemasukan atau Pengeluaran.');
    }
    if (!kategori) {
      throw new Error('Kategori transaksi wajib dipilih.');
    }
    if (nominal <= 0) {
      throw new Error('Nominal transaksi harus lebih dari Rp 0.');
    }

    var sheet = getSheetSafe_(SHEET_NAME.TRANSAKSI);
    var nowIso = new Date().toISOString();

    if (isEdit) {
      var targetId = sanitizeText_(data.id, 40);
      var rows = readSheetRows_(SHEET_NAME.TRANSAKSI);
      var foundRowIndex = -1;
      var oldTrx = null;

      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_TRX.ID] || '') === targetId) {
          foundRowIndex = i + 2;
          oldTrx = mapTransaksiRow_(rows[i]);
          break;
        }
      }

      if (foundRowIndex === -1) {
        throw new Error('Transaksi dengan ID ' + targetId + ' tidak ditemukan.');
      }

      // Proteksi integritas data jika transaksi berasal dari Tabungan / Cicilan
      if (oldTrx.refId) {
        if (oldTrx.jenis !== jenis) {
          throw new Error('Jenis transaksi yang terhubung ke Tabungan/Cicilan tidak dapat diubah. Hapus transaksi ini jika ingin membatalkannya.');
        }
        if (oldTrx.refId.indexOf('TAB-') === 0) {
          var delta = nominal - oldTrx.nominal;
          if (delta !== 0) {
            adjustTabunganByRef_(oldTrx.refId, oldTrx.jenis === 'Pengeluaran' ? delta : -delta);
          }
        } else if (oldTrx.refId.indexOf('CIC-') === 0 && nominal !== oldTrx.nominal) {
          throw new Error('Nominal transaksi pembayaran cicilan tidak boleh diubah langsung agar progres cicilan tetap akurat. Hapus transaksi jika ingin membatalkan pembayaran.');
        }
      }

      var updatedRow = [
        oldTrx.id,
        tanggal,
        jenis,
        kategori,
        nominal,
        catatan,
        oldTrx.refId || '',
        oldTrx.dibuatPada || nowIso
      ];
      sheet.getRange(foundRowIndex, 2).setNumberFormat('@');
      sheet.getRange(foundRowIndex, 1, 1, updatedRow.length).setValues([updatedRow]);
      sheet.getRange(foundRowIndex, 5).setNumberFormat('#,##0');

      return {
        success: true,
        message: 'Transaksi berhasil diperbarui.',
        item: mapTransaksiRow_(updatedRow)
      };
    }

    // Create baru
    var newId = generateSequentialId_(SHEET_NAME.TRANSAKSI, COL_TRX.ID, 'TRX');
    var newRow = [newId, tanggal, jenis, kategori, nominal, catatan, '', nowIso];
    var appendRowNum = sheet.getLastRow() + 1;
    sheet.getRange(appendRowNum, 2).setNumberFormat('@');
    sheet.getRange(appendRowNum, 1, 1, newRow.length).setValues([newRow]);
    sheet.getRange(appendRowNum, 5).setNumberFormat('#,##0');

    return {
      success: true,
      message: 'Transaksi ' + newId + ' berhasil disimpan.',
      item: mapTransaksiRow_(newRow)
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteTransaksi(id) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var targetId = sanitizeText_(id, 40);
    if (!targetId) {
      throw new Error('ID transaksi tidak valid.');
    }

    var sheet = getSheetSafe_(SHEET_NAME.TRANSAKSI);
    var rows = readSheetRows_(SHEET_NAME.TRANSAKSI);
    var foundRowIndex = -1;
    var oldTrx = null;

    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_TRX.ID] || '') === targetId) {
        foundRowIndex = i + 2;
        oldTrx = mapTransaksiRow_(rows[i]);
        break;
      }
    }

    if (foundRowIndex === -1) {
      throw new Error('Transaksi tidak ditemukan.');
    }

    // Sinkronisasi rollback jika terhubung ke Tabungan atau Cicilan
    if (oldTrx.refId && oldTrx.refId.indexOf('TAB-') === 0) {
      // Jika sebelumnya Pengeluaran (Setor), hapus berarti kurangi Terkumpul; jika Pemasukan (Tarik), tambah kembali
      var deltaTab = oldTrx.jenis === 'Pengeluaran' ? -oldTrx.nominal : oldTrx.nominal;
      adjustTabunganByRef_(oldTrx.refId, deltaTab, true);
    } else if (oldTrx.refId && oldTrx.refId.indexOf('CIC-') === 0) {
      rollbackCicilanPaymentByRef_(oldTrx.refId, oldTrx.nominal);
    }

    sheet.deleteRow(foundRowIndex);

    return {
      success: true,
      message: 'Transaksi ' + targetId + ' berhasil dihapus dan saldo disinkronkan.'
    };
  } finally {
    lock.releaseLock();
  }
}

function exportTransaksiCsv(params) {
  var result = filterTransaksiRows_(params);
  var lines = [];
  lines.push(['ID', 'Tanggal', 'Jenis', 'Kategori', 'Nominal', 'Catatan', 'Referensi'].join(','));

  for (var i = 0; i < result.items.length; i++) {
    var t = result.items[i];
    lines.push([
      csvEscape_(t.id),
      csvEscape_(t.tanggal),
      csvEscape_(t.jenis),
      csvEscape_(t.kategori),
      String(t.nominal),
      csvEscape_(t.catatan),
      csvEscape_(t.refId)
    ].join(','));
  }

  var bulanTag = (params && params.bulan) ? params.bulan : 'semua';
  return {
    success: true,
    filename: 'DompetKu-Transaksi-' + bulanTag + '.csv',
    csvContent: '\uFEFF' + lines.join('\r\n'),
    totalRows: result.items.length
  };
}

function csvEscape_(val) {
  var s = String(val === null || val === undefined ? '' : val);
  if (s.indexOf(',') !== -1 || s.indexOf('"') !== -1 || s.indexOf('\n') !== -1 || s.indexOf('\r') !== -1) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

/* ============================================================================
 * API 3: TABUNGAN & DANA DARURAT (SINKRON OTOMATIS DENGAN SALDO UTAMA)
 * ============================================================================ */

function getTabunganList() {
  var rows = readSheetRows_(SHEET_NAME.TABUNGAN);
  var items = [];
  var sumTabunganTarget = 0;
  var sumTabunganTerkumpul = 0;
  var sumDaruratTarget = 0;
  var sumDaruratTerkumpul = 0;

  for (var i = 0; i < rows.length; i++) {
    var item = mapTabunganRow_(rows[i]);
    if (!item.id) continue;
    items.push(item);

    if (item.jenis === 'Dana Darurat') {
      sumDaruratTarget += item.target;
      sumDaruratTerkumpul += item.terkumpul;
    } else {
      sumTabunganTarget += item.target;
      sumTabunganTerkumpul += item.terkumpul;
    }
  }

  var saldoInfo = computeSaldoSummary_();
  var totalTarget = sumTabunganTarget + sumDaruratTarget;
  var totalTerkumpul = sumTabunganTerkumpul + sumDaruratTerkumpul;

  return {
    success: true,
    items: items,
    saldoUtama: saldoInfo.saldo,
    summary: {
      totalTarget: totalTarget,
      totalTerkumpul: totalTerkumpul,
      progressPersen: totalTarget > 0 ? Math.min(100, Math.round((totalTerkumpul / totalTarget) * 100)) : 0,
      tabunganTarget: sumTabunganTarget,
      tabunganTerkumpul: sumTabunganTerkumpul,
      daruratTarget: sumDaruratTarget,
      daruratTerkumpul: sumDaruratTerkumpul
    },
    nextId: generateSequentialId_(SHEET_NAME.TABUNGAN, COL_TAB.ID, 'TAB')
  };
}

function saveTabungan(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var data = payload || {};
    var isEdit = Boolean(data.id && String(data.mode || '') === 'edit');
    var nama = sanitizeText_(data.nama, 80);
    var jenis = sanitizeText_(data.jenis, 30);
    var target = Math.round(toNumber_(data.target));
    var catatan = sanitizeText_(data.catatan, 200);

    if (!nama) {
      throw new Error('Nama target tabungan wajib diisi.');
    }
    if (jenis !== 'Tabungan' && jenis !== 'Dana Darurat') {
      jenis = 'Tabungan';
    }
    if (target <= 0) {
      throw new Error('Nominal target harus lebih dari Rp 0.');
    }

    var sheet = getSheetSafe_(SHEET_NAME.TABUNGAN);
    var nowIso = new Date().toISOString();

    if (isEdit) {
      var targetId = sanitizeText_(data.id, 40);
      var rows = readSheetRows_(SHEET_NAME.TABUNGAN);
      var foundRowIndex = -1;
      var oldItem = null;

      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_TAB.ID] || '') === targetId) {
          foundRowIndex = i + 2;
          oldItem = mapTabunganRow_(rows[i]);
          break;
        }
      }

      if (foundRowIndex === -1) {
        throw new Error('Target tabungan tidak ditemukan.');
      }

      var updatedRow = [
        oldItem.id,
        nama,
        jenis,
        target,
        oldItem.terkumpul,
        catatan,
        oldItem.dibuatPada || nowIso
      ];
      sheet.getRange(foundRowIndex, 1, 1, updatedRow.length).setValues([updatedRow]);
      sheet.getRange(foundRowIndex, 4, 1, 2).setNumberFormat('#,##0');

      return {
        success: true,
        message: 'Target "' + nama + '" berhasil diperbarui.',
        item: mapTabunganRow_(updatedRow)
      };
    }

    var newId = generateSequentialId_(SHEET_NAME.TABUNGAN, COL_TAB.ID, 'TAB');
    var newRow = [newId, nama, jenis, target, 0, catatan, nowIso];
    var appendRowNum = sheet.getLastRow() + 1;
    sheet.getRange(appendRowNum, 1, 1, newRow.length).setValues([newRow]);
    sheet.getRange(appendRowNum, 4, 1, 2).setNumberFormat('#,##0');

    return {
      success: true,
      message: 'Target "' + nama + '" berhasil dibuat.',
      item: mapTabunganRow_(newRow)
    };
  } finally {
    lock.releaseLock();
  }
}

function mutasiTabungan(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var data = payload || {};
    var tabId = sanitizeText_(data.tabunganId, 40);
    var tipe = String(data.tipe || 'SETOR').toUpperCase();
    var nominal = Math.round(toNumber_(data.nominal));
    var tanggal = formatDateIso_(data.tanggal);
    var catatanTambahan = sanitizeText_(data.catatan, 160);

    if (!tabId) {
      throw new Error('Target tabungan wajib dipilih.');
    }
    if (nominal <= 0) {
      throw new Error('Nominal harus lebih dari Rp 0.');
    }
    if (tipe !== 'SETOR' && tipe !== 'TARIK') {
      throw new Error('Tipe mutasi harus SETOR atau TARIK.');
    }

    var tabSheet = getSheetSafe_(SHEET_NAME.TABUNGAN);
    var tabRows = readSheetRows_(SHEET_NAME.TABUNGAN);
    var foundRowIndex = -1;
    var tab = null;

    for (var i = 0; i < tabRows.length; i++) {
      if (String(tabRows[i][COL_TAB.ID] || '') === tabId) {
        foundRowIndex = i + 2;
        tab = mapTabunganRow_(tabRows[i]);
        break;
      }
    }

    if (foundRowIndex === -1) {
      throw new Error('Target tabungan tidak ditemukan.');
    }

    var newTerkumpul = tab.terkumpul;
    var trxJenis = 'Pengeluaran';
    var trxKategori = tab.jenis;
    var trxCatatan = '';

    if (tipe === 'SETOR') {
      newTerkumpul = tab.terkumpul + nominal;
      trxJenis = 'Pengeluaran';
      trxKategori = tab.jenis === 'Dana Darurat' ? 'Dana Darurat' : 'Tabungan';
      trxCatatan = 'Setor ' + tab.nama + (catatanTambahan ? ' - ' + catatanTambahan : '');
    } else {
      if (nominal > tab.terkumpul) {
        throw new Error('Nominal penarikan melebihi dana terkumpul (Rp ' + tab.terkumpul.toLocaleString('id-ID') + ').');
      }
      newTerkumpul = tab.terkumpul - nominal;
      trxJenis = 'Pemasukan';
      trxKategori = 'Tarik Tabungan';
      trxCatatan = 'Tarik ' + tab.nama + (catatanTambahan ? ' - ' + catatanTambahan : '');
    }

    // 1. Update Terkumpul di Sheet Tabungan
    tabSheet.getRange(foundRowIndex, COL_TAB.TERKUMPUL + 1).setValue(newTerkumpul).setNumberFormat('#,##0');

    // 2. Catat Transaksi otomatis agar Saldo Utama tersinkronisasi
    var trxSheet = getSheetSafe_(SHEET_NAME.TRANSAKSI);
    var trxId = generateSequentialId_(SHEET_NAME.TRANSAKSI, COL_TRX.ID, 'TRX');
    var nowIso = new Date().toISOString();
    var trxRow = [trxId, tanggal, trxJenis, trxKategori, nominal, trxCatatan, tab.id, nowIso];
    var appendRowNum = trxSheet.getLastRow() + 1;
    trxSheet.getRange(appendRowNum, 2).setNumberFormat('@');
    trxSheet.getRange(appendRowNum, 1, 1, trxRow.length).setValues([trxRow]);
    trxSheet.getRange(appendRowNum, 5).setNumberFormat('#,##0');

    return {
      success: true,
      message: (tipe === 'SETOR' ? 'Setoran ke "' : 'Penarikan dari "') + tab.nama + '" berhasil & Saldo Utama diperbarui.',
      trxId: trxId
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteTabungan(id) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var targetId = sanitizeText_(id, 40);
    var sheet = getSheetSafe_(SHEET_NAME.TABUNGAN);
    var rows = readSheetRows_(SHEET_NAME.TABUNGAN);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_TAB.ID] || '') === targetId) {
        sheet.deleteRow(i + 2);
        return { success: true, message: 'Target tabungan berhasil dihapus.' };
      }
    }
    throw new Error('Target tabungan tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function adjustTabunganByRef_(tabId, deltaNominal, allowIgnoreMissing) {
  var sheet = getSheetSafe_(SHEET_NAME.TABUNGAN);
  var rows = readSheetRows_(SHEET_NAME.TABUNGAN);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL_TAB.ID] || '') === tabId) {
      var current = Math.round(toNumber_(rows[i][COL_TAB.TERKUMPUL]));
      var nextVal = current + deltaNominal;
      if (nextVal < 0) {
        nextVal = 0;
      }
      sheet.getRange(i + 2, COL_TAB.TERKUMPUL + 1).setValue(nextVal).setNumberFormat('#,##0');
      return;
    }
  }
  if (!allowIgnoreMissing) {
    throw new Error('Data tabungan referensi ' + tabId + ' tidak ditemukan.');
  }
}

/* ============================================================================
 * API 4: CICILAN (HITUNG OTOMATIS, TOMBOL BAYAR, PROGRESS % & STATUS LUNAS)
 * ============================================================================ */

function getCicilanList() {
  var rows = readSheetRows_(SHEET_NAME.CICILAN);
  var items = [];
  var totalSisaKewajiban = 0;
  var jumlahAktif = 0;
  var jumlahLunas = 0;

  for (var i = 0; i < rows.length; i++) {
    var item = mapCicilanRow_(rows[i]);
    if (!item.id) continue;
    items.push(item);

    if (item.status === 'LUNAS') {
      jumlahLunas++;
    } else {
      jumlahAktif++;
      totalSisaKewajiban += item.sisaBayar;
    }
  }

  // Urutkan: AKTIF di atas (terdekat jatuh tempo), LUNAS di bawah
  items.sort(function (a, b) {
    if (a.status !== b.status) {
      return a.status === 'AKTIF' ? -1 : 1;
    }
    return a.jatuhTempo.localeCompare(b.jatuhTempo);
  });

  var saldoInfo = computeSaldoSummary_();

  return {
    success: true,
    items: items,
    saldoUtama: saldoInfo.saldo,
    summary: {
      totalSisaKewajiban: Math.round(totalSisaKewajiban),
      jumlahAktif: jumlahAktif,
      jumlahLunas: jumlahLunas
    },
    nextId: generateSequentialId_(SHEET_NAME.CICILAN, COL_CIC.ID, 'CIC')
  };
}

function saveCicilan(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var data = payload || {};
    var isEdit = Boolean(data.id && String(data.mode || '') === 'edit');
    var nama = sanitizeText_(data.nama, 80);
    var totalHarga = Math.round(toNumber_(data.totalHarga));
    var dp = Math.round(toNumber_(data.dp));
    var tenor = Math.round(toNumber_(data.tenor));
    var jatuhTempo = formatDateIso_(data.jatuhTempo);

    if (!nama) {
      throw new Error('Nama cicilan wajib diisi.');
    }
    if (totalHarga <= 0) {
      throw new Error('Total harga cicilan harus lebih dari Rp 0.');
    }
    if (dp < 0 || dp >= totalHarga) {
      throw new Error('DP tidak boleh negatif dan harus lebih kecil dari Total Harga.');
    }
    if (tenor < 1 || tenor > 360) {
      throw new Error('Tenor harus antara 1 sampai 360 bulan.');
    }

    var pokok = totalHarga - dp;
    var cicilanPerBulan = Math.round(pokok / tenor);
    var sheet = getSheetSafe_(SHEET_NAME.CICILAN);
    var nowIso = new Date().toISOString();

    if (isEdit) {
      var targetId = sanitizeText_(data.id, 40);
      var rows = readSheetRows_(SHEET_NAME.CICILAN);
      var foundRowIndex = -1;
      var oldCic = null;

      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_CIC.ID] || '') === targetId) {
          foundRowIndex = i + 2;
          oldCic = mapCicilanRow_(rows[i]);
          break;
        }
      }

      if (foundRowIndex === -1) {
        throw new Error('Data cicilan tidak ditemukan.');
      }

      var statusBaru = (oldCic.totalTerbayar >= pokok) ? 'LUNAS' : 'AKTIF';
      var updatedRow = [
        oldCic.id,
        nama,
        totalHarga,
        dp,
        tenor,
        cicilanPerBulan,
        oldCic.terbayarBulan,
        oldCic.totalTerbayar,
        jatuhTempo,
        statusBaru,
        oldCic.dibuatPada || nowIso
      ];
      sheet.getRange(foundRowIndex, 9).setNumberFormat('@');
      sheet.getRange(foundRowIndex, 1, 1, updatedRow.length).setValues([updatedRow]);

      return {
        success: true,
        message: 'Cicilan "' + nama + '" berhasil diperbarui.',
        item: mapCicilanRow_(updatedRow)
      };
    }

    var newId = generateSequentialId_(SHEET_NAME.CICILAN, COL_CIC.ID, 'CIC');
    var newRow = [
      newId,
      nama,
      totalHarga,
      dp,
      tenor,
      cicilanPerBulan,
      0,
      0,
      jatuhTempo,
      'AKTIF',
      nowIso
    ];
    var appendRowNum = sheet.getLastRow() + 1;
    sheet.getRange(appendRowNum, 9).setNumberFormat('@');
    sheet.getRange(appendRowNum, 1, 1, newRow.length).setValues([newRow]);
    sheet.getRange(appendRowNum, 3, 1, 2).setNumberFormat('#,##0');
    sheet.getRange(appendRowNum, 6).setNumberFormat('#,##0');
    sheet.getRange(appendRowNum, 8).setNumberFormat('#,##0');

    return {
      success: true,
      message: 'Cicilan "' + nama + '" berhasil ditambahkan.',
      item: mapCicilanRow_(newRow)
    };
  } finally {
    lock.releaseLock();
  }
}

function bayarCicilan(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var data = payload || {};
    var cicId = sanitizeText_(data.cicilanId, 40);
    var tanggalBayar = formatDateIso_(data.tanggalBayar || getTodayIso_());

    if (!cicId) {
      throw new Error('ID cicilan tidak valid.');
    }

    var cicSheet = getSheetSafe_(SHEET_NAME.CICILAN);
    var cicRows = readSheetRows_(SHEET_NAME.CICILAN);
    var foundRowIndex = -1;
    var cic = null;

    for (var i = 0; i < cicRows.length; i++) {
      if (String(cicRows[i][COL_CIC.ID] || '') === cicId) {
        foundRowIndex = i + 2;
        cic = mapCicilanRow_(cicRows[i]);
        break;
      }
    }

    if (foundRowIndex === -1) {
      throw new Error('Data cicilan tidak ditemukan.');
    }

    if (cic.status === 'LUNAS' || cic.sisaBayar <= 0) {
      throw new Error('Cicilan "' + cic.nama + '" sudah berstatus LUNAS.');
    }

    var angsuranKe = cic.terbayarBulan + 1;
    var defaultNormal = Math.min(cic.cicilanPerBulan, cic.sisaBayar);
    var hasCustomNominal = data.nominalBayar !== undefined && data.nominalBayar !== null && String(data.nominalBayar).trim() !== '';
    var nominalBayar = hasCustomNominal ? Math.round(toNumber_(data.nominalBayar)) : defaultNormal;

    if (nominalBayar <= 0) {
      throw new Error('Nominal pembayaran cicilan harus lebih dari Rp 0.');
    }
    if (nominalBayar > cic.sisaBayar) {
      throw new Error('Nominal pembayaran melebihi sisa cicilan (Rp ' + cic.sisaBayar.toLocaleString('id-ID') + ').');
    }

    var newTerbayarBulan = angsuranKe;
    var newTotalTerbayar = cic.totalTerbayar + nominalBayar;
    var isLunas = newTotalTerbayar >= cic.pokokPinjaman;
    var majukanJatuhTempo = (typeof data.majukanJatuhTempo === 'boolean')
      ? data.majukanJatuhTempo
      : (nominalBayar >= defaultNormal);
    var nextDue = (isLunas || !majukanJatuhTempo) ? cic.jatuhTempo : addMonthsToIso_(cic.jatuhTempo, 1);
    var newStatus = isLunas ? 'LUNAS' : 'AKTIF';

    // 1. Catat otomatis ke Transaksi (Pengeluaran -> kurangi Saldo Utama)
    var trxSheet = getSheetSafe_(SHEET_NAME.TRANSAKSI);
    var trxId = generateSequentialId_(SHEET_NAME.TRANSAKSI, COL_TRX.ID, 'TRX');
    var nowIso = new Date().toISOString();
    var catatanTrx = '';
    if (isLunas) {
      catatanTrx = 'Pelunasan ' + cic.nama + ' (Pembayaran ke-' + angsuranKe + ')';
    } else if (nominalBayar === cic.cicilanPerBulan) {
      catatanTrx = 'Bayar ' + cic.nama + ' (Angsuran ke-' + angsuranKe + '/' + cic.tenor + ')';
    } else if (nominalBayar > cic.cicilanPerBulan) {
      catatanTrx = 'Bayar lebih ' + cic.nama + ' (Pembayaran ke-' + angsuranKe + ')';
    } else {
      catatanTrx = 'Bayar sebagian ' + cic.nama + ' (Pembayaran ke-' + angsuranKe + ')';
    }
    var trxRow = [trxId, tanggalBayar, 'Pengeluaran', 'Cicilan', nominalBayar, catatanTrx, cic.id, nowIso];
    var appendRowNum = trxSheet.getLastRow() + 1;
    trxSheet.getRange(appendRowNum, 2).setNumberFormat('@');
    trxSheet.getRange(appendRowNum, 1, 1, trxRow.length).setValues([trxRow]);
    trxSheet.getRange(appendRowNum, 5).setNumberFormat('#,##0');

    // 2. Perbarui status & progres Cicilan
    cicSheet.getRange(foundRowIndex, COL_CIC.TERBAYAR_BULAN + 1).setValue(newTerbayarBulan);
    cicSheet.getRange(foundRowIndex, COL_CIC.TOTAL_TERBAYAR + 1).setValue(newTotalTerbayar).setNumberFormat('#,##0');
    cicSheet.getRange(foundRowIndex, COL_CIC.JATUH_TEMPO + 1).setNumberFormat('@').setValue(nextDue);
    cicSheet.getRange(foundRowIndex, COL_CIC.STATUS + 1).setValue(newStatus);

    return {
      success: true,
      message: isLunas
        ? 'Selamat! Cicilan "' + cic.nama + '" kini LUNAS & masuk ke Pengeluaran.'
        : 'Pembayaran Rp ' + nominalBayar.toLocaleString('id-ID') + ' untuk "' + cic.nama + '" berhasil & Saldo berkurang.',
      isLunas: isLunas,
      nominalBayar: nominalBayar,
      trxId: trxId
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteCicilan(id) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var targetId = sanitizeText_(id, 40);
    var sheet = getSheetSafe_(SHEET_NAME.CICILAN);
    var rows = readSheetRows_(SHEET_NAME.CICILAN);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_CIC.ID] || '') === targetId) {
        sheet.deleteRow(i + 2);
        return { success: true, message: 'Data cicilan berhasil dihapus.' };
      }
    }
    throw new Error('Data cicilan tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function rollbackCicilanPaymentByRef_(cicId, nominal) {
  var sheet = getSheetSafe_(SHEET_NAME.CICILAN);
  var rows = readSheetRows_(SHEET_NAME.CICILAN);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL_CIC.ID] || '') === cicId) {
      var cic = mapCicilanRow_(rows[i]);
      var nextTerbayarBulan = Math.max(0, cic.terbayarBulan - 1);
      var nextTotalTerbayar = Math.max(0, cic.totalTerbayar - nominal);
      var prevDue = cic.status === 'LUNAS' ? cic.jatuhTempo : addMonthsToIso_(cic.jatuhTempo, -1);
      var nextStatus = (cic.pokokPinjaman > 0 && nextTotalTerbayar >= cic.pokokPinjaman) ? 'LUNAS' : 'AKTIF';
      var rowIdx = i + 2;
      sheet.getRange(rowIdx, COL_CIC.TERBAYAR_BULAN + 1).setValue(nextTerbayarBulan);
      sheet.getRange(rowIdx, COL_CIC.TOTAL_TERBAYAR + 1).setValue(nextTotalTerbayar).setNumberFormat('#,##0');
      sheet.getRange(rowIdx, COL_CIC.JATUH_TEMPO + 1).setNumberFormat('@').setValue(prevDue);
      sheet.getRange(rowIdx, COL_CIC.STATUS + 1).setValue(nextStatus);
      return;
    }
  }
}

/* ============================================================================
 * API 5: KATEGORI CUSTOM
 * ============================================================================ */

function addKategori(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var data = payload || {};
    var nama = sanitizeText_(data.nama, 50);
    var jenis = sanitizeText_(data.jenis, 25);
    if (!nama) throw new Error('Nama kategori wajib diisi.');
    if (jenis !== 'Pemasukan' && jenis !== 'Pengeluaran') {
      throw new Error('Jenis kategori tidak valid.');
    }

    var existing = getKategoriList_();
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].nama.toLowerCase() === nama.toLowerCase() && existing[i].jenis === jenis) {
        return { success: true, message: 'Kategori sudah tersedia.', kategori: existing };
      }
    }

    var maxSeq = 0;
    for (var k = 0; k < existing.length; k++) {
      var m = existing[k].id.match(/KAT-(\d+)/);
      if (m) {
        var n = parseInt(m[1], 10);
        if (n > maxSeq) maxSeq = n;
      }
    }
    var newId = 'KAT-' + ('000' + (maxSeq + 1)).slice(-3);
    var sheet = getSheetSafe_(SHEET_NAME.KATEGORI);
    sheet.appendRow([newId, nama, jenis, 'tag']);

    return {
      success: true,
      message: 'Kategori "' + nama + '" ditambahkan.',
      kategori: getKategoriList_()
    };
  } finally {
    lock.releaseLock();
  }
}
