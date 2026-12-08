/**
 * setup.gs — Inisialisasi & Safe Migration Database Our Little World
 * Aturan ZettBOT:
 * - Idempoten & Non-Destruktif (tidak menghapus sheet atau data yang sudah ada)
 * - Nama tab Sheet TANPA karakter underscore (_)
 * - Penambahan kolom baru otomatis ditambahkan di paling kanan
 */

var SETUP_SCHEMA = {
  Users: [
    'IdUser',
    'Username',
    'NamaLengkap',
    'PasswordHash',
    'Salt',
    'Role',
    'DibuatPada'
  ],
  Sessions: [
    'Token',
    'IdUser',
    'ExpiredAt',
    'DibuatPada'
  ],
  Posts: [
    'IdPost',
    'IdUser',
    'AuthorNama',
    'TipeMedia',
    'Judul',
    'Lokasi',
    'Cerita',
    'DriveFileId',
    'MimeType',
    'UkuranBytes',
    'TanggalPosting',
    'DibuatPada',
    'FavoritOleh',
    'IdAlbum'
  ],
  Albums: [
    'IdAlbum',
    'IdUser',
    'AuthorNama',
    'NamaAlbum',
    'Deskripsi',
    'DibuatPada'
  ]
};

/**
 * Mengambil Spreadsheet aktif atau membuatkan Spreadsheet baru secara otomatis
 * jika script berjalan dalam mode standalone.
 * @return {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function getAppSpreadsheet_() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }

  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty('SPREADSHEET_ID');
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (err) {
      // Lanjut buat baru jika file sebelumnya terhapus
    }
  }

  var created = SpreadsheetApp.create('Our Little World Database');
  props.setProperty('SPREADSHEET_ID', created.getId());
  return created;
}

/**
 * Mengambil atau membuat folder khusus media di Google Drive.
 * @return {GoogleAppsScript.Drive.Folder}
 */
function getOrCreateMediaFolder_() {
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty('MEDIA_FOLDER_ID');

  if (folderId) {
    try {
      var existing = DriveApp.getFolderById(folderId);
      if (existing && !existing.isTrashed()) {
        return existing;
      }
    } catch (err) {
      // Lanjut cari berdasarkan nama
    }
  }

  var folders = DriveApp.getFoldersByName('OurLittleWorld Media');
  if (folders.hasNext()) {
    var found = folders.next();
    props.setProperty('MEDIA_FOLDER_ID', found.getId());
    return found;
  }

  var created = DriveApp.createFolder('OurLittleWorld Media');
  props.setProperty('MEDIA_FOLDER_ID', created.getId());
  return created;
}

/**
 * Jalankan fungsi ini satu kali dari Editor Apps Script (atau saat pembaruan versi)
 * untuk menyiapkan seluruh tab Google Sheets dan folder Google Drive secara aman.
 */
function setupDatabase() {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var ss = getAppSpreadsheet_();
    var sheetNames = Object.keys(SETUP_SCHEMA);

    for (var i = 0; i < sheetNames.length; i++) {
      var name = sheetNames[i];
      var expectedHeaders = SETUP_SCHEMA[name];
      ensureSheetWithSafeMigration_(ss, name, expectedHeaders);
    }

    // Hapus sheet bawaan "Sheet1" hanya jika kosong dan sudah ada sheet aplikasi
    var defaultSheet = ss.getSheetByName('Sheet1');
    if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
      ss.deleteSheet(defaultSheet);
    }

    // Seed 1 akun Admin awal hanya jika sheet Users masih benar-benar kosong
    seedInitialAdminIfEmpty_(ss);

    // Pastikan folder penyimpanan foto/video di Google Drive tersedia
    var mediaFolder = getOrCreateMediaFolder_();

    return {
      ok: true,
      spreadsheetUrl: ss.getUrl(),
      mediaFolderUrl: mediaFolder.getUrl(),
      message: 'Setup & Safe Migration berhasil dijalankan.'
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Memastikan sheet tersedia dan melakukan sinkronisasi header baru di paling kanan
 * tanpa menghapus atau menggeser data yang sudah ada.
 */
function ensureSheetWithSafeMigration_(ss, sheetName, expectedHeaders) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
    sheet.getRange(1, 1, 1, expectedHeaders.length)
      .setFontWeight('bold')
      .setBackground('#4C1D95')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    return sheet;
  }

  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
    sheet.getRange(1, 1, 1, expectedHeaders.length)
      .setFontWeight('bold')
      .setBackground('#4C1D95')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    return sheet;
  }

  var currentHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var existingMap = {};
  for (var c = 0; c < currentHeaders.length; c++) {
    existingMap[String(currentHeaders[c]).trim().toLowerCase()] = true;
  }

  var missingHeaders = [];
  for (var h = 0; h < expectedHeaders.length; h++) {
    var target = expectedHeaders[h];
    if (!existingMap[target.toLowerCase()]) {
      missingHeaders.push(target);
    }
  }

  if (missingHeaders.length > 0) {
    var startCol = lastCol + 1;
    sheet.getRange(1, startCol, 1, missingHeaders.length).setValues([missingHeaders]);
    sheet.getRange(1, startCol, 1, missingHeaders.length)
      .setFontWeight('bold')
      .setBackground('#4C1D95')
      .setFontColor('#FFFFFF');
  }

  return sheet;
}

/**
 * Membuat 1 akun Admin bawaan hanya ketika tabel Users masih kosong (0 baris data).
 */
function seedInitialAdminIfEmpty_(ss) {
  var sheet = ss.getSheetByName('Users');
  if (!sheet || sheet.getLastRow() > 1) {
    return;
  }

  var salt = Utilities.getUuid().replace(/-/g, '').substring(0, 12);
  var hash = hashPasswordWithSalt_('admin123', salt);
  var nowIso = new Date().toISOString();

  sheet.appendRow([
    'USR-' + getYearMonthStr_() + '-001',
    'admin',
    'Admin Our Little World',
    hash,
    salt,
    'ADMIN',
    nowIso
  ]);
}
