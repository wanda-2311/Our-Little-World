/**
 * DompetKu - Skrip Inisialisasi & Migrasi Aman Database (Google Sheets)
 * File: setup.gs
 * Standar: Safe Migration (Idempoten & Non-Destruktif), Tanpa Underscore pada Nama Tab.
 */

var SETUP_SCHEMA = [
  {
    name: 'Transaksi',
    headers: ['ID', 'Tanggal', 'Jenis', 'Kategori', 'Nominal', 'Catatan', 'RefId', 'DibuatPada'],
    columnWidths: [145, 115, 115, 145, 130, 240, 145, 185],
    numberFormatCol: 5, // Kolom E (Nominal)
    seed: function () {
      var now = new Date();
      var tz = Session.getScriptTimeZone();
      var ym = Utilities.formatDate(now, tz, 'yyyyMM');
      var today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
      var iso = now.toISOString();
      var d1 = new Date(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - 4));
      var d2 = new Date(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - 2));
      var date1 = Utilities.formatDate(d1, tz, 'yyyy-MM-dd');
      var date2 = Utilities.formatDate(d2, tz, 'yyyy-MM-dd');
      return [
        ['TRX-' + ym + '-001', date1, 'Pemasukan', 'Gaji', 8500000, 'Gaji bulanan', '', iso],
        ['TRX-' + ym + '-002', date2, 'Pengeluaran', 'Makan & Minum', 185000, 'Belanja bahan dapur mingguan', '', iso],
        ['TRX-' + ym + '-003', date2, 'Pengeluaran', 'Dana Darurat', 1500000, 'Setor Dana Darurat 6 Bulan', 'TAB-' + ym + '-001', iso],
        ['TRX-' + ym + '-004', today, 'Pengeluaran', 'Cicilan', 1000000, 'Bayar Cicilan Motor (Angsuran ke-1/20)', 'CIC-' + ym + '-001', iso]
      ];
    }
  },
  {
    name: 'Tabungan',
    headers: ['ID', 'Nama', 'Jenis', 'Target', 'Terkumpul', 'Catatan', 'DibuatPada'],
    columnWidths: [145, 210, 130, 135, 135, 220, 185],
    numberFormatCols: [4, 5],
    seed: function () {
      var now = new Date();
      var tz = Session.getScriptTimeZone();
      var ym = Utilities.formatDate(now, tz, 'yyyyMM');
      var iso = now.toISOString();
      return [
        ['TAB-' + ym + '-001', 'Dana Darurat 6 Bulan', 'Dana Darurat', 15000000, 1500000, 'Cadangan keamanan finansial pribadi', iso],
        ['TAB-' + ym + '-002', 'Tabungan Gadget Kerja', 'Tabungan', 8000000, 0, 'Target upgrade perangkat kerja', iso]
      ];
    }
  },
  {
    name: 'Cicilan',
    headers: ['ID', 'Nama', 'TotalHarga', 'DP', 'Tenor', 'CicilanPerBulan', 'TerbayarBulan', 'TotalTerbayar', 'JatuhTempo', 'Status', 'DibuatPada'],
    columnWidths: [145, 200, 130, 120, 80, 135, 110, 135, 115, 95, 185],
    numberFormatCols: [3, 4, 6, 8],
    seed: function () {
      var now = new Date();
      var tz = Session.getScriptTimeZone();
      var ym = Utilities.formatDate(now, tz, 'yyyyMM');
      var nextDue = new Date(now.getFullYear(), now.getMonth(), Math.min(28, now.getDate() + 5));
      var dueStr = Utilities.formatDate(nextDue, tz, 'yyyy-MM-dd');
      var iso = now.toISOString();
      return [
        ['CIC-' + ym + '-001', 'Cicilan Motor', 24000000, 4000000, 20, 1000000, 1, 1000000, dueStr, 'AKTIF', iso]
      ];
    }
  },
  {
    name: 'Kategori',
    headers: ['ID', 'Nama', 'Jenis', 'Ikon'],
    columnWidths: [100, 180, 125, 120],
    seed: function () {
      return [
        ['KAT-001', 'Gaji', 'Pemasukan', 'wallet'],
        ['KAT-002', 'Bonus & Proyek', 'Pemasukan', 'sparkles'],
        ['KAT-003', 'Usaha & Sampingan', 'Pemasukan', 'briefcase'],
        ['KAT-004', 'Tarik Tabungan', 'Pemasukan', 'piggy'],
        ['KAT-005', 'Lainnya', 'Pemasukan', 'plus'],
        ['KAT-006', 'Makan & Minum', 'Pengeluaran', 'utensils'],
        ['KAT-007', 'Transportasi', 'Pengeluaran', 'car'],
        ['KAT-008', 'Tagihan & Utilitas', 'Pengeluaran', 'bolt'],
        ['KAT-009', 'Belanja Harian', 'Pengeluaran', 'bag'],
        ['KAT-010', 'Kesehatan', 'Pengeluaran', 'heart'],
        ['KAT-011', 'Hiburan', 'Pengeluaran', 'star'],
        ['KAT-012', 'Tabungan', 'Pengeluaran', 'piggy'],
        ['KAT-013', 'Dana Darurat', 'Pengeluaran', 'shield'],
        ['KAT-014', 'Cicilan', 'Pengeluaran', 'calendar'],
        ['KAT-015', 'Lainnya', 'Pengeluaran', 'tag']
      ];
    }
  }
];

/**
 * Menambahkan menu pintas DompetKu di toolbar Google Sheets.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('DompetKu')
      .addItem('Jalankan Setup / Migrasi Aman Database', 'setupDatabase')
      .addToUi();
  } catch (err) {
    // Abaikan jika dijalankan di luar konteks UI Spreadsheet
  }
}

/**
 * Inisialisasi & Safe Migration Database DompetKu.
 * Aman dijalankan berulang kali:
 * - Tidak pernah menghapus tab atau data lama yang sudah ada.
 * - Jika ada kolom baru pada pembaruan versi, ditambahkan di paling kanan.
 * - Data sampel awal HANYA diisi jika sheet benar-benar baru dibuat dan kosong.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan. Pastikan skrip terikat (bound) pada Google Sheets.');
  }

  var report = [];

  for (var i = 0; i < SETUP_SCHEMA.length; i++) {
    var cfg = SETUP_SCHEMA[i];
    var sheet = ss.getSheetByName(cfg.name);
    var isNewSheet = false;

    if (!sheet) {
      sheet = ss.insertSheet(cfg.name);
      isNewSheet = true;
    }

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();

    if (lastRow === 0) {
      // Sheet baru kosong -> tulis header lengkap
      sheet.getRange(1, 1, 1, cfg.headers.length).setValues([cfg.headers]);
      styleHeaderRange_(sheet.getRange(1, 1, 1, cfg.headers.length));
      sheet.setFrozenRows(1);
      lastCol = cfg.headers.length;
      lastRow = 1;
      report.push(cfg.name + ': dibuat baru dengan ' + cfg.headers.length + ' kolom.');
    } else {
      // Sheet sudah ada -> Safe Migration (hanya tambahkan kolom baru di paling kanan)
      var existingHeaders = sheet.getRange(1, 1, 1, Math.max(lastCol, 1)).getValues()[0];
      var addedCount = 0;

      if (existingHeaders.length < cfg.headers.length) {
        var newHeaders = cfg.headers.slice(existingHeaders.length);
        var startCol = existingHeaders.length + 1;
        var addedRange = sheet.getRange(1, startCol, 1, newHeaders.length);
        addedRange.setValues([newHeaders]);
        styleHeaderRange_(addedRange);
        addedCount = newHeaders.length;
      }

      if (addedCount > 0) {
        report.push(cfg.name + ': migrasi aman (+' + addedCount + ' kolom baru di kanan).');
      } else {
        report.push(cfg.name + ': sudah sesuai (data lama aman dipertahankan).');
      }
    }

    // Atur lebar kolom agar rapi di Google Sheets
    if (cfg.columnWidths) {
      for (var c = 0; c < cfg.columnWidths.length; c++) {
        sheet.setColumnWidth(c + 1, cfg.columnWidths[c]);
      }
    }

    // Data awal bersyarat: HANYA jika sheet baru dibuat & belum ada baris data
    if (isNewSheet && sheet.getLastRow() === 1 && typeof cfg.seed === 'function') {
      var seedRows = cfg.seed();
      if (seedRows && seedRows.length > 0) {
        // Pastikan kolom tanggal diformat sebagai teks sebelum menulis nilai agar tidak bergeser zona waktu
        if (cfg.name === 'Transaksi') {
          sheet.getRange(2, 2, seedRows.length, 1).setNumberFormat('@');
        } else if (cfg.name === 'Cicilan') {
          sheet.getRange(2, 9, seedRows.length, 1).setNumberFormat('@');
        }

        sheet.getRange(2, 1, seedRows.length, cfg.headers.length).setValues(seedRows);

        // Format angka Rupiah di Spreadsheet agar nyaman dibaca langsung
        if (cfg.numberFormatCol) {
          sheet.getRange(2, cfg.numberFormatCol, seedRows.length, 1).setNumberFormat('#,##0');
        }
        if (cfg.numberFormatCols) {
          for (var nf = 0; nf < cfg.numberFormatCols.length; nf++) {
            sheet.getRange(2, cfg.numberFormatCols[nf], seedRows.length, 1).setNumberFormat('#,##0');
          }
        }
      }
    }
  }

  Logger.log('DompetKu Setup Selesai:\n' + report.join('\n'));

  try {
    SpreadsheetApp.getUi().alert('Setup DompetKu Selesai!\n\n' + report.join('\n'));
  } catch (e) {
    // Dipanggil dari editor Apps Script tanpa UI alert
  }

  return { success: true, messages: report };
}

/**
 * Styling konsisten untuk baris header Google Sheets.
 */
function styleHeaderRange_(range) {
  range
    .setBackground('#2E1065')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setVerticalAlignment('middle')
    .setHorizontalAlignment('left');
}
