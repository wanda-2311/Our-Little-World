/**
 * ============================================================================
 * CILA CAKELAND — SETUP DATABASE & SAFE MIGRATION (setup.gs)
 * ============================================================================
 * Jalankan fungsi setupDatabase() sekali setelah menempelkan kode ke
 * Google Apps Script yang terhubung dengan Google Sheets Anda.
 *
 * Aman dijalankan berulang kali (Safe Migration / Idempoten):
 * - Tidak pernah menghapus tab sheet atau data riil yang sudah ada.
 * - Nama tab sheet bebas karakter underscore (_).
 * - Kolom baru otomatis ditambahkan di sisi paling kanan.
 * - Data contoh awal hanya diisi jika tab sheet benar-benar baru & kosong.
 * ============================================================================
 */

var SHEET_NAMES = {
  PRODUK: 'Produk',
  PESANAN: 'Pesanan',
  CUSTOM_CAKE: 'CustomCake',
  ZONA_ONGKIR: 'ZonaOngkir',
  TESTIMONI: 'Testimoni',
  PENGATURAN: 'PengaturanToko',
  HARGA_CUSTOM: 'HargaCustomRef'
};

var SHEETS_SCHEMA = [
  {
    name: SHEET_NAMES.PRODUK,
    headers: [
      'ProductID',
      'NamaProduk',
      'Kategori',
      'Deskripsi',
      'Harga',
      'Stok',
      'TipeKetersediaan',
      'FotoURL',
      'Unggulan',
      'StatusAktif',
      'CreatedAt',
      'UpdatedAt',
      'VarianUkuranJSON'
    ]
  },
  {
    name: SHEET_NAMES.PESANAN,
    headers: [
      'OrderID',
      'NoStruk',
      'TanggalWaktu',
      'NamaPelanggan',
      'NoWA',
      'MetodePengiriman',
      'ZonaID',
      'NamaZona',
      'AlamatPengiriman',
      'JadwalAmbilKirim',
      'ItemsJSON',
      'Subtotal',
      'Ongkir',
      'TotalBayar',
      'MetodeBayar',
      'StatusBayar',
      'BuktiBayarURL',
      'StatusPesanan',
      'DilayaniOleh',
      'Catatan',
      'JumlahBayar',
      'Kembalian'
    ]
  },
  {
    name: SHEET_NAMES.CUSTOM_CAKE,
    headers: [
      'CustomID',
      'NoStruk',
      'TanggalRequest',
      'NamaPelanggan',
      'NoWA',
      'UkuranKue',
      'RasaBase',
      'IsianKrim',
      'TemaTulisan',
      'FotoReferensiURL',
      'JadwalDibutuhkan',
      'MetodePengiriman',
      'NamaZona',
      'AlamatPengiriman',
      'Ongkir',
      'EstimasiHargaDasar',
      'HargaFinalAdmin',
      'MetodeBayar',
      'StatusBayar',
      'BuktiBayarURL',
      'StatusCustom',
      'CatatanAdmin'
    ]
  },
  {
    name: SHEET_NAMES.ZONA_ONGKIR,
    headers: [
      'ZonaID',
      'NamaZona',
      'TarifOngkir',
      'EstimasiWaktu',
      'StatusAktif'
    ]
  },
  {
    name: SHEET_NAMES.TESTIMONI,
    headers: [
      'TestimoniID',
      'NamaPelanggan',
      'LabelPelanggan',
      'Rating',
      'IsiUlasan',
      'StatusTampil',
      'FotoURL',
      'TanggalReview'
    ]
  },
  {
    name: SHEET_NAMES.PENGATURAN,
    headers: [
      'Kunci',
      'Nilai',
      'Keterangan'
    ]
  },
  {
    name: SHEET_NAMES.HARGA_CUSTOM,
    headers: [
      'RefID',
      'Tipe',
      'NamaPilihan',
      'HargaTambahan',
      'StatusAktif'
    ]
  }
];

/**
 * Fungsi utama untuk inisialisasi & migrasi aman seluruh tab Google Sheets,
 * folder Google Drive aset, dan kredensial awal Admin.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Jalankan script ini dari Google Sheets (Extensions > Apps Script).');
  }

  var report = [];

  for (var i = 0; i < SHEETS_SCHEMA.length; i++) {
    var def = SHEETS_SCHEMA[i];
    var sheet = ss.getSheetByName(def.name);
    var isNewlyCreated = false;

    if (!sheet) {
      sheet = ss.insertSheet(def.name);
      isNewlyCreated = true;
      sheet.getRange(1, 1, 1, def.headers.length).setValues([def.headers]);
      styleHeaderRow_(sheet, def.headers.length);
      report.push('Dibuat tab baru: ' + def.name);
    } else {
      var lastCol = sheet.getLastColumn();
      if (lastCol === 0) {
        sheet.getRange(1, 1, 1, def.headers.length).setValues([def.headers]);
        styleHeaderRow_(sheet, def.headers.length);
        isNewlyCreated = true;
        report.push('Header dipasang pada tab kosong: ' + def.name);
      } else {
        // Safe Migration: hanya tambahkan kolom baru di sebelah kanan tanpa mengubah data lama
        var existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
        var addedCount = 0;
        for (var h = existingHeaders.length; h < def.headers.length; h++) {
          sheet.getRange(1, h + 1).setValue(def.headers[h]);
          addedCount++;
        }
        if (addedCount > 0) {
          styleHeaderRow_(sheet, def.headers.length);
          report.push('Migrasi tab ' + def.name + ': +' + addedCount + ' kolom baru');
        } else {
          report.push('Tab ' + def.name + ': sudah sinkron');
        }
      }
    }

    // Data sampel awal HANYA diisikan jika sheet baru & benar-benar kosong (lastRow <= 1)
    if (isNewlyCreated && sheet.getLastRow() <= 1) {
      seedInitialRows_(sheet, def.name);
    }
  }

  // Safe Migration tambahan: pastikan ada contoh TambahanOpsional bila belum ada satupun
  var refSheet = ss.getSheetByName(SHEET_NAMES.HARGA_CUSTOM);
  if (refSheet && refSheet.getLastRow() > 1) {
    var existingRefs = refSheet.getRange(2, 1, refSheet.getLastRow() - 1, 5).getValues();
    var hasAddons = false;
    var maxRefNum = 0;
    for (var rx = 0; rx < existingRefs.length; rx++) {
      if (String(existingRefs[rx][1] || '').trim() === 'TambahanOpsional') hasAddons = true;
      var ridStr = String(existingRefs[rx][0] || '').trim();
      if (ridStr.indexOf('REF-') === 0) {
        var rnum = parseInt(ridStr.substring(4), 10);
        if (!isNaN(rnum) && rnum > maxRefNum) maxRefNum = rnum;
      }
    }
    if (!hasAddons) {
      var defaultAddons = [
        ['TambahanOpsional', 'Lilin Custom / Angka', 10000, 'Aktif'],
        ['TambahanOpsional', 'Topping / Tulisan Cokelat', 15000, 'Aktif'],
        ['TambahanOpsional', 'Kartu Ucapan Custom', 5000, 'Aktif'],
        ['TambahanOpsional', 'Pita & Kotak Kado Premium', 20000, 'Aktif']
      ];
      for (var da = 0; da < defaultAddons.length; da++) {
        maxRefNum++;
        var pad = String(maxRefNum);
        while (pad.length < 3) pad = '0' + pad;
        refSheet.appendRow(['REF-' + pad, defaultAddons[da][0], defaultAddons[da][1], defaultAddons[da][2], defaultAddons[da][3]]);
      }
      report.push('Ditambahkan 4 TambahanOpsional awal di HargaCustomRef');
    }
  }

  // Siapkan kredensial Admin awal & folder Google Drive
  initAdminProperties_();
  var folderId = ensureAssetDriveFolder_();
  report.push('Folder Google Drive siap (ID: ' + folderId + ')');

  Logger.log('=== CILA CAKELAND SETUP SELESAI ===\n' + report.join('\n'));
  return report;
}

/**
 * Styling baris header agar rapi saat dibuka di Google Sheets.
 */
function styleHeaderRow_(sheet, colCount) {
  var range = sheet.getRange(1, 1, 1, colCount);
  range.setBackground('#FADCE6');
  range.setFontColor('#4A1C24');
  range.setFontWeight('bold');
  sheet.setFrozenRows(1);
}

/**
 * Data awal bersyarat (hanya saat tab pertama kali dibuat).
 */
function seedInitialRows_(sheet, sheetName) {
  var nowIso = Utilities.formatDate(new Date(), 'Asia/Jakarta', "yyyy-MM-dd'T'HH:mm:ss+07:00");

  if (sheetName === SHEET_NAMES.PRODUK) {
    var sampleProducts = [
      ['PRD-001', 'Strawberry Velvet Cake', 'Birthday Cake', 'Sponge lembut rasa stroberi dengan krim mascarpone homemade dan potongan stroberi segar.', 145000, 12, 'Ready Stock', '', true, 'Aktif', nowIso, nowIso, JSON.stringify([{ ukuran: '14 cm', harga: 145000 }, { ukuran: '16 cm', harga: 185000 }, { ukuran: '18 cm', harga: 235000 }])],
      ['PRD-002', 'Dark Choco Ganache Cake', 'Birthday Cake', 'Kue cokelat moist berlapis ganache cokelat premium dengan topping beri segar.', 155000, 10, 'Ready Stock', '', true, 'Aktif', nowIso, nowIso, JSON.stringify([{ ukuran: '14 cm', harga: 155000 }, { ukuran: '16 cm', harga: 195000 }, { ukuran: '18 cm', harga: 245000 }])],
      ['PRD-003', 'Pink Berry Cupcake Box (6 pcs)', 'Cupcake', 'Isi 6 cupcake vanila & cokelat dengan buttercream pink lembut tidak eneg.', 75000, 20, 'Ready Stock', '', true, 'Aktif', nowIso, nowIso, ''],
      ['PRD-004', 'Tiramisu Dessert Box', 'Dessert Box', 'Lapisan sponge kopi lembut, krim keju velvety, dan taburan bubuk kakao pilihan.', 55000, 18, 'Ready Stock', '', true, 'Aktif', nowIso, nowIso, ''],
      ['PRD-005', 'Korean Bento Cake 10cm', 'Bento Cake', 'Mini cake diameter 10 cm cocok untuk kejutan manis. Bisa request tulisan singkat.', 65000, 15, 'Pre-Order', '', false, 'Aktif', nowIso, nowIso, ''],
      ['PRD-006', 'Choco Berry Slice Cake', 'Slice Cake', 'Potongan kue cokelat berlapis krim pink stroberi untuk teman santai sore hari.', 28000, 25, 'Ready Stock', '', false, 'Aktif', nowIso, nowIso, '']
    ];
    sheet.getRange(2, 1, sampleProducts.length, sampleProducts[0].length).setValues(sampleProducts);
  } else if (sheetName === SHEET_NAMES.ZONA_ONGKIR) {
    var sampleZones = [
      ['ZNA-001', 'Area Dekat (0 - 3 km)', 10000, '20 - 30 menit', 'Aktif'],
      ['ZNA-002', 'Area Tengah Kota (3 - 7 km)', 15000, '30 - 45 menit', 'Aktif'],
      ['ZNA-003', 'Area Pinggiran (7 - 12 km)', 25000, '45 - 60 menit', 'Aktif'],
      ['ZNA-004', 'Area Luar Kecamatan (> 12 km)', 35000, '60 - 90 menit', 'Aktif']
    ];
    sheet.getRange(2, 1, sampleZones.length, sampleZones[0].length).setValues(sampleZones);
  } else if (sheetName === SHEET_NAMES.TESTIMONI) {
    var nowFmt = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm');
    var sampleTesti = [
      ['TST-001', 'Nadia Rahma', 'Pelanggan Setia', 5, 'Kuenya super lembut, manisnya pas dan tidak bikin eneg. Dekorasinya juga persis banget sama request!', 'Aktif', '', nowFmt],
      ['TST-002', 'Dina Permata', 'Birthday Cake', 5, 'Pesan birthday cake dengan tulisan custom & kartu ucapan, responnya cepat, pengiriman tepat waktu, semua tamu suka!', 'Aktif', '', nowFmt],
      ['TST-003', 'Fajar Pratama', 'Dark Choco Ganache', 5, 'Dark Choco Ganache-nya juara! Cokelatnya berasa premium dan kemasannya rapi banget buat kado.', 'Aktif', '', nowFmt]
    ];
    sheet.getRange(2, 1, sampleTesti.length, sampleTesti[0].length).setValues(sampleTesti);
  } else if (sheetName === SHEET_NAMES.PENGATURAN) {
    var sampleSettings = [
      ['NamaToko', 'Cila Cakeland', 'Nama resmi toko di halaman utama & struk'],
      ['Tagline', 'Delicious homemade cake', 'Tagline brand di bawah nama toko'],
      ['NoWA', '089607172329', 'Nomor WhatsApp resmi toko (untuk tombol WA & struk)'],
      ['Instagram', '@Cila_Cakeland', 'Akun Instagram resmi toko'],
      ['AlamatToko', 'Alamat Pick Up Cila Cakeland (silakan ubah di Pengaturan Admin)', 'Alamat pengambilan untuk pesanan Pick Up'],
      ['JamOperasional', 'Setiap Hari, 08.00 - 20.00 WIB', 'Jam operasional toko'],
      ['QrisImageURL', '', 'URL gambar QRIS statis toko (upload via Pengaturan Admin)'],
      ['HeroImageURL', '', 'URL foto banner utama (Hero) Home Page (upload via Pengaturan Admin)'],
      ['AboutImageURL', '', 'URL foto lingkaran Tentang Kami di Home Page (upload via Pengaturan Admin)'],
      ['NamaKasirDefault', 'Admin Cila Cakeland', 'Nama default pada kolom Dilayani oleh di Struk'],
      ['CatatanStruk', 'Pesanan kue homemade yang sudah diproses tidak dapat ditukar atau dibatalkan kecuali ada perjanjian.', 'Pesan kaki di bagian bawah Struk Transaksi']
    ];
    sheet.getRange(2, 1, sampleSettings.length, sampleSettings[0].length).setValues(sampleSettings);
  } else if (sheetName === SHEET_NAMES.HARGA_CUSTOM) {
    var sampleRefs = [
      ['REF-001', 'Ukuran', 'Bento Mini 10 cm (1 Layer)', 65000, 'Aktif'],
      ['REF-002', 'Ukuran', 'Diameter 14 cm (2 Layer)', 145000, 'Aktif'],
      ['REF-003', 'Ukuran', 'Diameter 16 cm (2 Layer)', 185000, 'Aktif'],
      ['REF-004', 'Ukuran', 'Diameter 18 cm (2 Layer)', 235000, 'Aktif'],
      ['REF-005', 'Ukuran', 'Diameter 20 cm (2 Layer)', 295000, 'Aktif'],
      ['REF-006', 'Rasa', 'Vanilla Sponge', 0, 'Aktif'],
      ['REF-007', 'Rasa', 'Chocolate Moist', 15000, 'Aktif'],
      ['REF-008', 'Rasa', 'Red Velvet', 20000, 'Aktif'],
      ['REF-009', 'Rasa', 'Strawberry Velvet', 20000, 'Aktif'],
      ['REF-010', 'Isian', 'Whipped Cream Vanilla', 0, 'Aktif'],
      ['REF-011', 'Isian', 'Chocolate Ganache', 15000, 'Aktif'],
      ['REF-012', 'Isian', 'Strawberry Compote & Cream Cheese', 25000, 'Aktif'],
      ['REF-013', 'Isian', 'Oreo Crumble Cream', 15000, 'Aktif'],
      ['REF-014', 'UkuranProduk', 'Diameter 14 cm', 145000, 'Aktif'],
      ['REF-015', 'UkuranProduk', 'Diameter 16 cm', 185000, 'Aktif'],
      ['REF-016', 'UkuranProduk', 'Diameter 18 cm', 235000, 'Aktif'],
      ['REF-017', 'TambahanOpsional', 'Lilin Custom / Angka', 10000, 'Aktif'],
      ['REF-018', 'TambahanOpsional', 'Topping / Tulisan Cokelat', 15000, 'Aktif'],
      ['REF-019', 'TambahanOpsional', 'Kartu Ucapan Custom', 5000, 'Aktif'],
      ['REF-020', 'TambahanOpsional', 'Pita & Kotak Kado Premium', 20000, 'Aktif']
    ];
    sheet.getRange(2, 1, sampleRefs.length, sampleRefs[0].length).setValues(sampleRefs);
  }
}

/**
 * Inisialisasi kredensial awal Admin di Script Properties (aman, bukan di kode frontend).
 * Login awal: username admin, password cila2026 (segera ubah melalui Panel Admin).
 */
function initAdminProperties_() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('AUTH_SECRET')) {
    props.setProperty('AUTH_SECRET', Utilities.getUuid() + '-' + Utilities.getUuid());
  }
  if (!props.getProperty('ADMIN_USER')) {
    props.setProperty('ADMIN_USER', 'admin');
  }
  if (!props.getProperty('ADMIN_PASS_HASH')) {
    props.setProperty('ADMIN_PASS_HASH', hashPassword_('cila2026'));
  }
}

/**
 * Helper manual jika Admin lupa password: ubah lewat editor Apps Script lalu jalankan.
 */
function resetAdminPassword(newUsername, newPlainPassword) {
  var props = PropertiesService.getScriptProperties();
  var user = String(newUsername || 'admin').trim();
  var pass = String(newPlainPassword || 'cila2026').trim();
  if (!pass || pass.length < 4) {
    throw new Error('Password minimal 4 karakter.');
  }
  props.setProperty('ADMIN_USER', user);
  props.setProperty('ADMIN_PASS_HASH', hashPassword_(pass));
  Logger.log('Password Admin berhasil diperbarui untuk username: ' + user);
}

/**
 * Membuat / mengambil folder Google Drive khusus untuk menyimpan foto produk,
 * bukti bayar QRIS, gambar QRIS, dan foto referensi custom cake.
 */
function ensureAssetDriveFolder_() {
  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty('DRIVE_FOLDER_ID');
  if (savedId) {
    try {
      var existing = DriveApp.getFolderById(savedId);
      if (existing && !existing.isTrashed()) {
        return savedId;
      }
    } catch (err) {
      // Folder lama tidak ditemukan, buat baru
    }
  }

  var folderName = 'Cila Cakeland Assets';
  var folders = DriveApp.getFoldersByName(folderName);
  var folder;
  if (folders.hasNext()) {
    folder = folders.next();
  } else {
    folder = DriveApp.createFolder(folderName);
  }

  try {
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    Logger.log('Catatan izin folder Drive: ' + shareErr.message);
  }

  props.setProperty('DRIVE_FOLDER_ID', folder.getId());
  return folder.getId();
}

/**
 * Hash SHA-256 dengan salt dari ScriptProperties.
 */
function hashPassword_(plain) {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('AUTH_SECRET') || 'cila-default-salt';
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    secret + '::' + String(plain),
    Utilities.Charset.UTF_8
  );
  return Utilities.base64Encode(bytes);
}
