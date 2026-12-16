# Product Requirements Document (PRD) — Our Little World

---

# ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

## 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** **Our Little World**
- **Masalah yang Diselesaikan:** Pengguna membutuhkan wadah pribadi/komunitas yang aman, praktis, dan estetis untuk menyimpan dan membagikan momen perjalanan (foto dan video) agar mudah diakses baik dari laptop maupun HP, lengkap dengan akses cepat (*pintasan otomatis harian*) untuk setiap momen yang diunggah setiap harinya tanpa harus menggulir galeri panjang.
- **Target Perangkat:** Responsif Penuh (Mobile-First untuk HP sekaligus lebar & proporsional di layar Laptop/Desktop).

## 2. Peran Pengguna (User Roles)
1. **Pengguna Terdaftar (`USER`):**
   - Dapat mendaftar akun baru langsung dari halaman Login (Register) dan masuk (Login) menggunakan Username & Password.
   - Dapat melihat semua galeri momen, mencari/memfilter momen, mengakses Pintasan Hari Ini, dan menandai momen sebagai Favorit.
   - Dapat mengunggah foto & video perjalanan baru.
   - Hanya dapat **menghapus** foto/video yang merupakan miliknya sendiri (`IdUser` pemilik).
2. **Administrator (`ADMIN`) — Opsional via Google Sheets:**
   - Memiliki seluruh hak `USER`, ditambah hak moderasi untuk menghapus postingan siapa saja jika diperlukan (diatur langsung melalui kolom `Role` pada sheet `Users`).

## 3. Arsitektur & Lingkungan Kerja
- **Platform Host:** Google Apps Script (Web App — `HtmlService` dengan `IFRAME` sandbox mode & viewport responsive meta tag).
- **Database:** Google Sheets (terikat/terhubung otomatis dengan Apps Script via `SpreadsheetApp.getActiveSpreadsheet()` atau fallback `PropertiesService`).
- **Penyimpanan Media:** Google Drive (folder khusus otomatis bernama `OurLittleWorld Media` dengan sub-pengelolaan file foto & video).
- **Saran Arsitektur Kode (Modular Apps Script — 5 Berkas):**
  Karena aplikasi mencakup autentikasi (Login/Register), manajemen media Google Drive, kompresi foto di browser, Lightbox preview, dan tata letak responsif bergaya modern, disarankan menggunakan arsitektur **Modular** yang tetap ringkas dipasang di Google Apps Script:
  1. `code.gs` — Controller backend (`doGet`, `include`, API Login/Register/Logout, API Upload/Delete Post, API Search/Filter/Pagination, API Pintasan Harian, API Toggle Favorit).
  2. `setup.gs` — Inisialisasi database Google Sheets & folder Google Drive secara idempoten (*Safe Migration*).
  3. `index.html` — Struktur halaman utama, Halaman Login/Register, Navbar + Mobile Drawer, Hero + Search, Pintasan Hari Ini, 3 Kartu Bento, Featured Showcase, Galeri, Modal Upload, dan Modal Lightbox.
  4. `css.html` — Styling sistem desain **Purple Cosmos** (adaptasi layout referensi), micro-interactions, glassmorphism, dan tata letak responsif HP & Laptop.
  5. `js.html` — Logika frontend, *in-memory caching* per tampilan/filter, kompresi foto otomatis sebelum upload, *lazy loading* galeri, dan manajemen sesi.

## 4. Alur Kerja Aplikasi (User Flow)
1. **Gerbang Autentikasi (Login / Daftar):**
   - Saat aplikasi dibuka, sistem memeriksa token sesi di `localStorage` dan memvalidasinya ke backend (`Sessions` sheet).
   - Jika belum login, pengguna melihat **Halaman Login & Daftar** bernuansa Purple yang bersih (toggle antara tab *Masuk* dan *Daftar Akun Baru*).
   - Setelah berhasil masuk/daftar, halaman langsung beralih ke Dashboard Utama **Our Little World**.
2. **Beranda & Pintasan Otomatis Hari Ini:**
   - Bagian atas menampilkan **Navbar** responsif + **Hero Header** ("Our Little World.") dengan bilah pencarian kapsul.
   - Tepat di bawah Hero terdapat bar **Pintasan Hari Ini** yang secara otomatis menampilkan seluruh foto dan video yang diposting pada tanggal hari ini (termasuk tombol cepat pindah ke tanggal postingan terbaru lainnya). Klik item pintasan langsung membuka pratinjau layar penuh (Lightbox).
   - Di bawahnya terdapat **3 Kartu Kategori** (*Foto Perjalanan*, *Video Momen*, *Favorit / Sorotan*) untuk memfilter galeri dalam 1 klik, serta **Kartu Sorotan Utama (Featured Showcase)** di bagian bawah.
3. **Posting Foto / Video Baru:**
   - Pengguna menekan tombol **"+ Posting Momen"** di navbar (atau tombol melayang ramah jempol di HP).
   - Memilih file foto atau video dari galeri/kamera HP atau laptop.
   - Foto otomatis dikompresi ringan di browser (maksimal lebar 1600px) agar unggahan cepat; video divalidasi maksimal **20 MB** agar aman di Google Apps Script.
   - Pengguna mengisi **Judul Momen**, **Lokasi**, dan **Cerita Singkat**, lalu menekan **Publikasikan**.
   - Backend menyimpan file ke Google Drive, mencatat baris ke sheet `Posts` dengan ID unik berurutan, dan item tersebut otomatis langsung muncul di **Pintasan Hari Ini** serta **Galeri**.
4. **Melihat, Memfavoritkan & Menghapus Momen:**
   - Klik kartu foto/video di Galeri atau Pintasan Hari Ini untuk membuka **Lightbox Layar Penuh** (foto tampil tajam, video diputar lancar via Drive Embed Player).
   - Di dalam Lightbox atau kartu galeri, pengguna dapat menekan tombol **Favorit** (ikon hati) atau tombol **Hapus** (khusus milik sendiri / Admin) dengan konfirmasi aman. Saat dihapus, baris di Sheets dan file di Google Drive ikut dibersihkan.

## 5. Desain Basis Data (Google Sheets)
*Seluruh nama sheet bebas dari karakter underscore (`_`) dan pembacaan di backend wajib menggunakan konstanta indeks kolom (0-based).*

### Sheet 1: `Users`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
| :---: | :---: | :--- | :--- | :--- |
| 0 | A | `IdUser` | String (Unique) | `USR-202612-001` |
| 1 | B | `Username` | String (Lowercase) | `rahman` |
| 2 | C | `NamaLengkap` | String | `Rahman Pratama` |
| 3 | D | `PasswordHash` | String (SHA-256) | `a8f5f167f44f4964...` |
| 4 | E | `Salt` | String | `9c3b1e7a` |
| 5 | F | `Role` | String | `USER` |
| 6 | G | `DibuatPada` | String (ISO Date) | `2026-12-07T19:56:06.000Z` |

### Sheet 2: `Sessions`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
| :---: | :---: | :--- | :--- | :--- |
| 0 | A | `Token` | String (UUID) | `550e8400-e29b-41d4...` |
| 1 | B | `IdUser` | String | `USR-202612-001` |
| 2 | C | `ExpiredAt` | String (ISO Date) | `2026-12-14T19:56:06.000Z` |
| 3 | D | `DibuatPada` | String (ISO Date) | `2026-12-07T19:56:06.000Z` |

### Sheet 3: `Posts`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
| :---: | :---: | :--- | :--- | :--- |
| 0 | A | `IdPost` | String (Unique) | `MOM-20261207-001` |
| 1 | B | `IdUser` | String | `USR-202612-001` |
| 2 | C | `AuthorNama` | String | `Rahman Pratama` |
| 3 | D | `TipeMedia` | String (`PHOTO`/`VIDEO`) | `PHOTO` |
| 4 | E | `Judul` | String | `Senja di Pantai Kuta` |
| 5 | F | `Lokasi` | String | `Bali, Indonesia` |
| 6 | G | `Cerita` | String | `Perjalanan sore bersama melihat matahari terbenam.` |
| 7 | H | `DriveFileId` | String | `1AbCdEfGhIjKlMnOpQrStUv` |
| 8 | I | `MimeType` | String | `image/jpeg` |
| 9 | J | `UkuranBytes` | Number | `485210` |
| 10 | K | `TanggalPosting` | String (`YYYY-MM-DD`) | `2026-12-07` |
| 11 | L | `DibuatPada` | String (ISO Date) | `2026-12-07T12:56:06.000Z` |
| 12 | M | `FavoritOleh` | String (JSON Array) | `["USR-202612-001"]` |

## 6. Aturan Validasi & Logika Khusus
1. **Penomoran Kode Unik Otomatis & Sekuensial (`LockService`):**
   - `IdUser`: `USR-YYYYMM-XXX` (contoh: `USR-202612-001`), dihitung dari nilai urut `MAX + 1` pada bulan berjalan.
   - `IdPost`: `MOM-YYYYMMDD-XXX` (contoh: `MOM-20261207-001`), dihitung dari nilai urut `MAX + 1` pada tanggal berjalan, dilindungi `LockService.getScriptLock()` agar aman saat beberapa user posting bersamaan.
2. **Keamanan & Autentikasi:**
   - Password tidak pernah disimpan polos; di-hash menggunakan `Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + password)`.
   - Username harus huruf/angka/underscore tanpa spasi, minimal 3 karakter; Password minimal 6 karakter.
   - Operasi **Hapus Postingan** memvalidasi token sesi di server dan memastikan `post.IdUser === currentUser.IdUser` (kecuali `Role === 'ADMIN'`).
3. **Penanganan Media di Google Apps Script (Technical Reality Check):**
   - **Foto:** Dikompresi otomatis di sisi browser (Canvas max width 1600px, JPEG quality 0.82) sebelum dikirim base64 ke `code.gs`. Ditampilkan menggunakan URL gambar Google Drive (`https://lh3.googleusercontent.com/d/<FILE_ID>=w1000` dengan fallback thumbnail Drive).
   - **Video:** Dibatasi maksimal **20 MB** per unggahan (divalidasi di frontend sebelum baca base64 dan di backend sebelum simpan ke Drive) untuk menghindari batas payload `google.script.run` (~50MB) dan timeout eksekusi. Video diputar menggunakan iframe embed Drive (`https://drive.google.com/file/d/<FILE_ID>/preview`) di dalam Lightbox agar berjalan normal di HP & Laptop di dalam sandbox Apps Script.
   - **Izin Drive:** File yang diunggah ke folder `OurLittleWorld Media` otomatis dicoba disetel akses lihat (`ANYONE_WITH_LINK` dalam blok `try/catch` agar tetap jalan jika kebijakan domain membatasi).
4. **Search, Filter, Pagination & Pintasan Harian di Backend:**
   - Fungsi `getPosts(params)` menjalankan pencarian teks (`Judul`, `Lokasi`, `Cerita`, `AuthorNama`), filter tipe (`ALL`, `PHOTO`, `VIDEO`, `FAVORITE`), filter tanggal (`YYYY-MM-DD`), serta pemotongan halaman (`limit` & `offset`) murni di backend.
   - Pintasan Harian (`dailyShortcuts`) otomatis dikumpulkan oleh backend untuk tanggal hari ini (`Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')`) beserta daftar tanggal aktif terbaru.
5. **Safe Migration (`setup.gs`) & Client-Side Caching:**
   - Menjalankan `setupDatabase()` berkali-kali tidak akan menghapus sheet atau data pengguna yang sudah ada; kolom baru hanya ditambahkan di sebelah kanan jika belum ada.
   - Data galeri yang sudah dimuat disimpan di cache memori browser agar perpindahan antar filter (*Semua*, *Foto*, *Video*, *Favorit*) instan, disertai tombol **Refresh Data**.

## 7. Rencana Antarmuka (UI/UX — Adaptasi Gambar Referensi Berpalet Purple)
Mengadopsi struktur tata letak pada gambar referensi yang diberikan dengan transformasi palet warna **Purple Elegan** (Deep Plum `#0F0A1A`, Royal Violet `#4C1D95` – `#7C3AED`, Lavender Glow `#C4B5FD` – `#E9D5FF`, dengan ikon vektor SVG tajam dan micro-interactions halus):
1. **Halaman Login & Daftar:** Kartu glassmorphic berpusat di atas latar gradien Purple kosmik, tab toggle **Masuk** & **Daftar Akun**, input dengan ikon SVG, validasi ramah pengguna.
2. **Navbar Responsif & Overflow Menu:**
   - Kiri: Logo SVG abstrak + teks **Our Little World**.
   - Tengah (Desktop): Menu *Beranda*, *Pintasan Hari Ini*, *Galeri*.
   - Kanan: Tombol ikon Cari, tombol utama pill putih/lavender **"+ Posting Momen"**, dan tombol menu Overflow/Profil (menampilkan nama user & tombol Keluar, serta menu navigasi ringkas di layar HP).
3. **Hero Section & Capsule Search Bar:**
   - Latar gradien ungu-senja dengan ornamen SVG geometris halus.
   - Judul besar **"Our Little World."** + subjudul singkat.
   - Bilah pencarian berbentuk kapsul berkilau (`Explore what we create` -> *"Cari kenangan, lokasi, atau cerita..."* + tombol gelap *"Jelajahi"*).
4. **Bar Pintasan Otomatis Hari Ini (Daily Shortcuts):**
   - Tampil tepat di bawah Hero: menampilkan chip tanggal hari ini + deretan kartu/thumbnail pintasan cepat untuk setiap foto dan video yang diposting hari ini (plus pil tanggal sebelumnya untuk lompat cepat ke hari lain).
5. **Grid 3 Kartu Utama (Bento Cards — sejajar 3 kolom di laptop, grid kompak di HP):**
   - **Foto Perjalanan** (aksen lavender lembut, total foto, klik untuk filter foto).
   - **Video Momen** (aksen amber-violet hangat, total video, klik untuk filter video).
   - **Favorit / Sorotan** (aksen ungu elektrik, total favorit, klik untuk filter favorit).
6. **Kartu Featured Showcase (Bagian Bawah):**
   - Mengadaptasi kartu *Selected Work* dari referensi: menampilkan 1 momen sorotan terbaru/terfavorit dengan tombol **"Lihat Momen ->"**.
7. **Galeri Momen & Modal:**
   - Kartu galeri responsif (1 kolom lebar di HP kecil / 2-3 kolom di tablet & laptop) dengan badge tipe media, lokasi, tanggal, penulis, tombol Favorit, dan tombol Hapus (hanya muncul untuk pemilik/Admin).
   - Tombol **"Muat Lebih Banyak"** (*Load More* pagination).
   - **Modal Upload Momen** (drag-drop / pilih file dari galeri atau kamera HP, pratinjau langsung, form Judul/Lokasi/Cerita).
   - **Modal Lightbox Layar Penuh** (tampilan foto resolusi tinggi atau pemutar video iframe Drive, detail cerita, tombol Favorit & Hapus).

## 8. Kriteria Pengujian (Checklist Uji Pengguna)
- [ ] Menjalankan fungsi `setupDatabase` di editor Google Apps Script berhasil membuat sheet `Users`, `Sessions`, `Posts` tanpa error dan tanpa karakter `_`.
- [ ] Membuka URL Web App di HP dan Laptop menampilkan **Halaman Login/Daftar** secara responsif (tidak ada teks terpotong atau meluber).
- [ ] Fitur **Daftar Akun Baru** berhasil membuat user di sheet `Users` dengan password terenkripsi, lalu otomatis masuk ke aplikasi.
- [ ] Fitur **Login & Logout** berfungsi normal; sesi tetap tersimpan saat halaman di-refresh.
- [ ] Fitur **Posting Foto** mengompresi foto dan menyimpannya ke folder Google Drive + sheet `Posts` dengan ID `MOM-YYYYMMDD-XXX`.
- [ ] Fitur **Posting Video** (<= 20 MB) berhasil diunggah ke Drive dan dapat diputar di dalam Lightbox baik di Laptop maupun HP.
- [ ] Setiap foto/video yang diposting pada hari ini otomatis muncul di bar **Pintasan Hari Ini** tanpa perlu input tambahan.
- [ ] Fitur **Pencarian** di kapsul Hero, filter **3 Kartu Bento** (*Foto Perjalanan*, *Video Momen*, *Favorit / Sorotan*), dan **Muat Lebih Banyak** bekerja akurat dari backend.
- [ ] Fitur **Hapus Momen** hanya bisa menghapus postingan milik sendiri (atau Admin) dan menghapus file terkait di Google Drive serta baris di Sheets.

---

# ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

- **Status Arsitektur & Lingkungan Aktif:**
  - **Hybrid Vercel + Google Apps Script:**
    - Frontend Statis Vercel (`vercel.json`, `public/index.html`, `public/styles.css`, `public/app.js`, `public/config.js`, `public/api-bridge.js`) — berkomunikasi via `fetch()` `POST text/plain` ke endpoint `doPost(e)` Google Apps Script (bebas error multi-akun Google di HP & bebas iframe sandbox).
    - Versi Apps Script Native tetap aktif (`code.gs`, `setup.gs`, `index.html`, `css.html`, `js.html`).
  - Database: Google Sheets (`Users`, `Sessions`, `Posts`, `Albums`) — diinisialisasi & dimigrasi otomatis secara idempoten via `setupDatabase()` (`setup.gs`).
  - Media Storage: Google Drive folder `OurLittleWorld Media` (ID folder & Spreadsheet disimpan di `ScriptProperties` jika standalone).
- **Skema Kolom Database Terkini:**
  - `Users`: `[0: IdUser, 1: Username, 2: NamaLengkap, 3: PasswordHash, 4: Salt, 5: Role, 6: DibuatPada]`
  - `Sessions`: `[0: Token, 1: IdUser, 2: ExpiredAt, 3: DibuatPada]`
  - `Posts`: `[0: IdPost, 1: IdUser, 2: AuthorNama, 3: TipeMedia, 4: Judul, 5: Lokasi, 6: Cerita, 7: DriveFileId, 8: MimeType, 9: UkuranBytes, 10: TanggalPosting, 11: DibuatPada, 12: FavoritOleh, 13: IdAlbum]`
  - `Albums`: `[0: IdAlbum, 1: IdUser, 2: AuthorNama, 3: NamaAlbum, 4: Deskripsi, 5: DibuatPada]`
- **Logika Bisnis & Aturan Berlaku:**
  - Registrasi akun baru terbuka langsung di halaman Login; login menggunakan token sesi 7 hari di sheet `Sessions`; hapus postingan diizinkan hanya untuk pemilik postingan (`IdUser`) atau `ADMIN`.
  - Fitur Album Perjalanan: setiap user dapat membuat album (`ALB-YYYYMM-XXX`) via `createAlbum()`, mengunggah 1 atau banyak foto/video sekaligus ke album saat upload (antrean berurutan `createPost` dengan pratinjau grid & progres batch), atau mencentang banyak foto & video miliknya sekaligus lewat modal *Pilih dari Galeri* (`assignPostsToAlbumBatch()` & `getMyMomentsForAlbumPicker()` hingga 100 momen) maupun Lightbox (`assignPostToAlbum()`). Mengklik thumbnail/kartu album (atau chip nama album) membuka **Modal Galeri Album** (`#albumGalleryModal`) dengan grid momen, filter tipe, upload/pilih ke album, pagination, serta **Lightbox** berlapis di atasnya tanpa menggulir halaman ke bawah. Menghapus album (`deleteAlbum()`) oleh pembuat/ADMIN hanya melepas kaitan `IdAlbum` tanpa menghapus file foto/video.
  - Pintasan otomatis harian (`dailyShortcuts`) dikompilasi real-time di backend dari `Posts` berdasarkan `TanggalPosting` hari berjalan, lengkap dengan pemilih tanggal aktif terbaru.
  - Kompresi foto di client-side (Canvas max 1600px, JPEG 0.82); batas upload video maksimal 20 MB; fallback gambar otomatis via `getPhotoFallbackDataUrl()` (dengan guard `image/*`) jika CDN Drive dibatasi, dan placeholder ungu otomatis untuk thumbnail `VIDEO` yang belum selesai diproses Drive.
  - Pemutaran video di Lightbox menggunakan `<video>` native HTML5 (`controls playsinline webkit-playsinline preload="auto"`) berbasis *chunked blob stream* (`getVideoStreamChunk` 1.5 MB/chunk, maks 2 MB + cache Blob URL di memori browser) agar aman dari batas RPC `google.script.run` dan lancar di browser HP & Laptop, dengan *fallback* ke `/preview` Drive, tombol **Muat Ulang**, dan **Buka di Drive / Tab Baru** serta scroll penuh Lightbox di HP.
  - Penomoran ID sekuensial (`USR-YYYYMM-XXX`, `MOM-YYYYMMDD-XXX`, `ALB-YYYYMM-XXX`) dilindungi `LockService.getScriptLock()`; Search, Filter (termasuk `filterAlbumId`) & Pagination berjalan murni di backend dengan *in-memory caching* di browser.
- **Log Pembaruan Resmi:**
  - `2026-12-07`: Implementasi awal penuh 5 berkas Google Apps Script (`setup.gs`, `code.gs`, `index.html`, `css.html`, `js.html`) untuk aplikasi **Our Little World**.
  - `2026-12-07 (Revisi 1)`: Pemutar video Lightbox HTML5 *chunked stream* (`getVideoStreamChunk`) + perbaikan guard thumbnail video (`getPhotoFallbackDataUrl()` & `handleMediaImgError()`).
  - `2026-12-07 (Revisi 2)`: Optimasi pemutaran video di HP (chunk `1.5 MB`, atribut `webkit-playsinline` & `preload="auto"` tanpa paksa `autoplay`, tombol `Muat Ulang` & `Buka di Drive`, serta perbaikan tinggi/scroll Lightbox mobile).
  - `2026-12-08 (Revisi 3)`: Penambahan fitur **Album Perjalanan** (sheet `Albums`, kolom `Posts.IdAlbum`, API `createAlbum`/`assignPostToAlbum`/`getMyMomentsForAlbumPicker`/`deleteAlbum`, UI kartu album, banner album aktif, pilihan album di modal Upload & Lightbox, serta modal *Pilih dari Galeri*).
  - `2026-12-08 (Revisi 4)`: Dukungan tambah sekaligus banyak foto/video ke album via multi-upload antrean (`multiple` di `#uploadModal` + progres batch) dan multi-pilih checkbox (`assignPostsToAlbumBatch()` di `#pickMediaModal`).
  - `2026-12-08 (Revisi 5)`: Dukungan deploy ke **Vercel** melalui arsitektur Hybrid (`doPost(e)` JSON API router di `code.gs` + berkas statis di `public/` dan `vercel.json`).
  - `2026-12-08 (Revisi 6)`: Mengubah klik kartu/chip album menjadi **Modal Galeri Album** (`#albumGalleryModal`) tanpa scroll ke bawah, dengan helper kartu bersama `buildMomentCardHtml()` dan sinkronisasi penuh ke versi Vercel (`public/`).
  - `2026-12-08 (Revisi 7)`: Penambahan animasi loading bergaya 12 titik melingkar + bilah progres tersegmentasi + `LOADING...` (`.olw-loader-wrap`, `buildLoadingStateHtml()`) bernuansa Purple di `#albumGalleryModal`, `#bootScreen`, `#sectionGaleri`, dan `#pickMediaModal` (Apps Script & Vercel).
  - `2026-12-08 (Revisi 8)`: Perbaikan tombol & fungsi upload ke Google Drive (hapus `hidden` dengan overlay `.file-input-overlay`, deteksi ekstensi + Drag & Drop, fallback decode gambar & `onerror`, scroll/toast error jelas dengan detail `res.message`/`err.message`, serta sanitasi `base64Decode` di `code.gs`).
  - `2026-12-09 (Revisi 9)`: Pemulihan fungsi `populateAlbumSelects()` pada `js.html` dan `public/app.js` agar `openUploadModal()`, `applyDashboardPayload()`, dan dropdown album di Lightbox berjalan normal tanpa `ReferenceError`.
  - `2026-12-14 (Revisi 10)`: Perbaikan gambar tidak muncul di Home Page (`drive.google.com/thumbnail?sz=w1000` sebagai `photoUrl` primer, `referrerpolicy="no-referrer"` via `buildMediaImgTag()`, antrean fallback terdeduplikasi maks 3 paralel pada `handleMediaImgError()`, dan pemulihan izin `ANYONE_WITH_LINK` di `getPhotoFallbackDataUrl()`).
  - `2026-12-14 (Revisi 11)`: Mengubah klik 3 kartu kategori (*Foto Perjalanan*, *Video Momen*, *Favorit / Sorotan*), Hero Search, dan menu *Galeri* menjadi **Modal Galeri** (`openCollectionModal()`), menghapus `#sectionGaleri` dari bagian bawah Home Page, mengganti *Pintasan Otomatis Hari Ini* menjadi **Sorotan**, dan menambahkan rotasi harian otomatis dari momen yang sudah ada (`buildDailySorotanItems_()` di `code.gs`) pada Apps Script & Vercel.
  - `2026-12-15 (Revisi 12)`: Menjadikan aplikasi Vercel sebagai **Installable PWA** (`public/manifest.webmanifest`, `public/sw.js`, ikon PNG `public/icons/icon-192.png` & `public/icons/icon-512.png`, meta PWA & `viewport-fit=cover`), menambahkan **PWA Install Banner** responsif auto-fit layar HP (`#pwaInstallBanner`, dukungan `beforeinstallprompt` Android/Desktop & panduan iOS Safari, tombol `#pwaInstallMenuBtn` di menu overflow), serta menambahkan **Bottom Dock Mobile Menu** (`#mobileBottomDock`: Beranda, Sorotan, `+ Posting`, Album, Galeri) pada Apps Script & Vercel yang menggantikan `.mobile-fab` di breakpoint mobile (`<= 768px`).
  - `2026-12-16 (Revisi 13)`: Mengubah navigasi utama (**Beranda**, **Sorotan**, **Album**, **Galeri**) dari lompat section menjadi **halaman individu** (`navigateToPage()`, `[data-page-view]`, `.hero-stage.is-subpage`, serta halaman `#pageGaleri` dengan `appState.galleryPage` + `appState.galleryPageCache` tanpa mengubah backend `code.gs`), sementara klik 3 kartu kategori Bento & kartu album tetap membuka `#albumGalleryModal`, disinkronkan penuh ke Apps Script dan Vercel (`public/`).
