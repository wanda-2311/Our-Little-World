# PRD — Cila Cakeland PWA (Toko Kue Homemade & Admin Dashboard)

Dokumen ini adalah spesifikasi resmi dan satu-satunya sumber kebenaran (*Single Source of Truth*) untuk pengembangan aplikasi **Cila Cakeland**, disusun berdasarkan standar rekayasa **ZettBOT**.

---

# ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

## 1. Nama Projek & Problem Statement

- **Nama Aplikasi / Brand:** **Cila Cakeland** (*Delicious homemade cake*)
- **Kontak Resmi Toko:**
  - Instagram: `@Cila_Cakeland`
  - WhatsApp: `089607172329`
- **Masalah yang Diselesaikan (*Problem Statement*):**
  1. Pelanggan membutuhkan katalog digital toko kue yang menarik, cepat diakses dari HP (bisa dipasang di *home screen* layaknya aplikasi via PWA), mudah memilih *Pick Up* atau *Delivery* dengan ongkos kirim transparan per zona, serta mendukung pembayaran **COD** dan **QRIS** (upload bukti transfer).
  2. Pelanggan yang ingin memesan **Custom Cake** membutuhkan formulir terstruktur (ukuran, rasa, isian, tema/tulisan, jadwal, dan upload foto referensi) yang langsung menampilkan estimasi harga dasar tanpa harus bolak-balik chat dari awal, namun tetap memberi fleksibilitas bagi admin untuk menyesuaikan harga final bila desainnya rumit.
  3. Toko membutuhkan **Struk Transaksi digital** yang rapi (memuat logo Cila Cakeland, rincian item, ongkir, metode bayar, dan total) serta dapat langsung dikirim ke WhatsApp, diunduh sebagai PDF, atau dicetak.
  4. Admin toko membutuhkan **Halaman Admin lengkap** untuk mengelola produk (CRUD + foto), memproses pesanan reguler & *custom cake*, memverifikasi bukti bayar QRIS, mengatur zona ongkir, memperbarui gambar QRIS & testimoni, serta memantau ringkasan penjualan—dengan infrastruktur hemat biaya (**Vercel + GitHub** untuk Frontend dan **Google Apps Script + Google Sheets + Google Drive** untuk Backend & Database).

---

## 2. Peran Pengguna

| Peran | Akses & Autentikasi | Hak & Kemampuan Utama |
|---|---|---|
| **Pembeli / Pelanggan** | Publik (tanpa login) | Menjelajah Home Page & Katalog Menu, mencari/memfilter kue, menambah ke keranjang, mengajukan *Request Custom Cake*, melakukan Checkout (*Pick Up* / *Delivery* per zona, pembayaran *COD* / *QRIS* + upload bukti bayar), membuka/mengirim WA/unduh PDF/cetak Struk Transaksi, serta melacak status pesanan via Nomor Order atau Nomor WA. |
| **Admin Cila Cakeland** | Terproteksi Login Admin (Username & Password terenkripsi di `ScriptProperties` GAS + token sesi) | Melihat ringkasan omzet & pesanan, mengelola CRUD Produk (termasuk upload foto & status unggulan), memproses Pesanan Reguler (verifikasi bukti QRIS, ubah status, buka/cetak/kirim struk), memproses Request Custom Cake (menetapkan harga final, ubah status, terbitkan struk, hubungi WA pembeli), mengelola Zona Ongkir, mengelola Testimoni, serta memperbarui Pengaturan Toko (gambar QRIS, alamat pick up, jam buka, nama kasir default). |

---

## 3. Arsitektur & Lingkungan Kerja

### Pilihan Infrastruktur
- **Frontend (PWA):** **Modular Static Web App** (HTML5 + CSS Design System Modular + Vanilla ES6 JavaScript Modules + PWA `manifest.json` + Service Worker `sw.js`).
  - **Alasan Rekomendasi (Modular & Zero-Build):** Lingkungan lokal tidak memerlukan konfigurasi Node.js/build-tools rumit, proses deploy dari **GitHub ke Vercel** selesai otomatis dalam hitungan detik tanpa risiko gagal kompilasi, performa super ringan di HP, dan mematuhi standar pemisahan modul yang rapi.
  - Seluruh file PWA ditempatkan di folder `public/` dengan `vercel.json` di root sehingga Vercel otomatis menayangkan aplikasi PWA tanpa mempublikasikan file backend.
- **Backend API:** **Google Apps Script (GAS)** Web App (`backend/code.gs`, `backend/setup.gs`, `backend/index.html`).
  - Komunikasi Frontend (Vercel) ↔ Backend (GAS) menggunakan `POST` dengan `Content-Type: text/plain;charset=utf-8` (menghindari blokir CORS *preflight* pada GAS) serta `GET` untuk pembacaan publik.
- **Database:** **Google Sheets** (diinisialisasi otomatis oleh `setup.gs` dengan mekanisme **Safe Migration**).
- **Penyimpanan Gambar:** **Google Drive** (folder otomatis `Cila Cakeland Assets` dibuat oleh GAS). Gambar dari browser dikompres otomatis terlebih dahulu (Canvas resize maks. 1000px, JPEG kualitas 0.78) sebelum dikirim agar upload cepat, stabil, dan Google Sheets hanya menyimpan link URL gambarnya.

### Struktur Direktori Modular
```text
d:\Cila cakeland\
├── ZettBOT.md                  # File aktivasi ZettBOT
├── prd.md                      # Dokumen spesifikasi & Master Context (file ini)
├── vercel.json                 # Konfigurasi routing & header PWA Vercel
├── README.md                   # Panduan lengkap setup GAS, Sheets, GitHub & Vercel
├── public/                     # Frontend PWA (di-deploy otomatis ke Vercel)
│   ├── index.html              # Halaman utama SPA/PWA + modal Struk & Keranjang
│   ├── manifest.json           # Konfigurasi install PWA (nama, ikon, warna pink)
│   ├── sw.js                   # Service Worker (offline shell & asset caching)
│   ├── config.js               # Konfigurasi URL Web App Google Apps Script
│   ├── assets/
│   │   ├── logo.jpg            # Logo resmi Cila Cakeland (dari foto lampiran)
│   │   ├── hero-cake.jpg       # Visual kue estetis bernuansa pink-cokelat-putih
│   │   └── about-cake.jpg      # Visual kue showcase bagian Tentang Kami
│   ├── css/
│   │   ├── tokens.css          # Palet warna resmi (Pink, Putih, Cokelat) & tipografi
│   │   ├── main.css            # Layout Home Page, Katalog, Custom Cake, Checkout, Responsif
│   │   ├── receipt.css         # Desain khusus Modal Struk Transaksi & aturan @media print
│   │   └── admin.css           # Layout Dashboard Admin, Grid Metrik 2-3 kolom, Tabel Fluid
│   └── js/
│       ├── api.js              # Klien HTTP GAS + Client-Side In-Memory Cache + Kompresi Foto
│       ├── utils.js            # Formatter Rupiah, tanggal ID, sanitasi HTML, WA link helper
│       ├── store.js            # State keranjang (localStorage), sesi admin, cache global
│       ├── icons.js            # Kumpulan ikon SVG vektor minimalis seragam (Anti-Emoji)
│       ├── receipt.js          # Renderer Struk Transaksi + Kirim WA + Unduh PDF + Cetak
│       ├── storefront.js       # Logika Home Page, Katalog (pagination backend), Testimoni, Lacak Order
│       ├── checkout.js         # Drawer Keranjang, Pick Up/Delivery, Ongkir Zona, COD/QRIS
│       ├── custom-cake.js      # Form Request Custom Cake + Kalkulator Estimasi Harga Dasar
│       ├── admin.js            # Login Admin + CRUD Produk, Pesanan, Custom, Ongkir, Pengaturan
│       └── app.js              # Router SPA, Navbar Pintar + Overflow Drawer, Registrasi PWA
└── backend/                    # Backend Google Apps Script (copy-paste ke GAS)
    ├── setup.gs                # Inisialisasi Sheet & Safe Migration (tanpa underscore)
    ├── code.gs                 # Controller doGet/doPost, Index Mapping, LockService, Drive Upload
    └── index.html              # Halaman status & diagnostik ringan saat URL GAS dibuka langsung
```

---

## 4. Alur Kerja Aplikasi (User Flow)

### A. Alur Pembeli — Belanja Kue Reguler
1. **Home Page:** Pembeli membuka PWA Cila Cakeland → melihat Hero Section, 4 pilar keunggulan, Tentang Cila Cakeland, **Pilihan Menu Favorit** (dinamis dari produk unggulan di Google Sheets), **Kata Pelanggan** (dinamis dari sheet `Testimoni`), dan Banner CTA.
2. **Katalog Menu:** Pembeli membuka halaman Menu → dapat mencari kue, menyaring kategori, dan berpindah halaman (*search, filter, pagination* dieksekusi di backend GAS).
3. **Keranjang:** Pembeli menambah kue ke keranjang dan menyesuaikan jumlah item.
4. **Checkout:**
   - Mengisi **Nama Lengkap**, **No. WhatsApp**, dan **Catatan Tambahan**.
   - Memilih metode pengambilan:
     - **Pick Up:** Pilih tanggal & jam ambil di toko (ongkir Rp 0).
     - **Delivery:** Pilih **Zona/Wilayah** (ongkir otomatis terisi dari sheet `ZonaOngkir`), isi alamat lengkap, dan pilih tanggal & jam kirim.
   - Memilih metode pembayaran:
     - **COD (Bayar di Tempat):** Pesanan langsung tercatat dengan status bayar `Belum Bayar`.
     - **QRIS:** Tampil gambar QRIS resmi Cila Cakeland (dari `PengaturanToko`), nominal tepat yang harus dibayar, tombol unduh QRIS, dan kotak **Upload Bukti Transfer** (wajib diisi sebelum submit). Status bayar tercatat `Menunggu Verifikasi`.
5. **Simpan & Terbit Struk:** Backend mengunci proses (`LockService`), memvalidasi harga & stok, membuat kode unik `ORD-YYYYMMDD-001` & `INV-YYYYMMDD-001`, menyimpan ke sheet `Pesanan`, mengurangi stok produk, lalu mengembalikan data struk.
6. **Modal Struk Transaksi:** Struk otomatis terbuka dengan tombol **Kirim Struk WA**, **Unduh PDF**, dan **Cetak Struk**.

### B. Alur Pembeli — Request Custom Cake
1. Pembeli membuka halaman **Custom Cake**.
2. Mengisi data diri (Nama & No. WA) serta detail kue:
   - **Ukuran Kue** (pilihan & harga dasar diambil dinamis dari sheet `HargaCustomRef`).
   - **Rasa Base Cake** & **Isian / Krim** (dinamis dari `HargaCustomRef`).
   - **Tema / Warna / Tulisan di Kue** + **Catatan Desain**.
   - **Upload Foto Referensi Desain** (opsional, dikompres otomatis & disimpan ke Google Drive).
   - **Tanggal & Jam Dibutuhkan**, serta pilihan **Pick Up / Delivery (+ Zona Ongkir)**.
   - Pilihan rencana pembayaran (**QRIS / COD**).
3. **Estimasi Harga Dasar Real-Time:** Kartu ringkasan otomatis menampilkan estimasi harga dasar (`Ukuran + Rasa + Isian + Ongkir`) dengan keterangan jelas bahwa harga final dapat disesuaikan oleh admin apabila tingkat kerumitan desain membutuhkan tambahan biaya.
4. **Submit Request:** Backend menerbitkan nomor `CST-YYYYMMDD-001` dengan status `Menunggu Penawaran`. Pembeli mendapat kartu konfirmasi & tombol 1-klik untuk mengirim ringkasan request ke WhatsApp Cila Cakeland.

### C. Alur Pembeli — Cek Status Pesanan & Buka Ulang Struk
1. Pembeli membuka menu **Lacak Pesanan** (atau langsung dari banner di Home Page).
2. Memasukkan **Nomor Order (`ORD-...` / `CST-...`)** atau **Nomor WhatsApp**.
3. Sistem menampilkan status terbaru pesanan/custom cake beserta tombol **Lihat Struk** (untuk mengunduh PDF / cetak / kirim WA ulang) dan tombol upload bukti bayar susulan untuk *Custom Cake* yang sudah diberi harga final oleh admin.

### D. Alur Admin — Panel Pengelolaan Lengkap
1. Admin membuka halaman **Admin** (via menu drawer/footer) → login dengan **Username & Password** yang diverifikasi di backend (`ScriptProperties`).
2. **Ringkasan Dashboard (Grid 2–3 Kolom):** Total Omzet (Lunas), Pesanan Reguler Aktif, Request Custom Baru, dan Total Produk Aktif, dilengkapi tombol **Refresh Data**.
3. **Tab Produk (CRUD):**
   - Cari produk, filter kategori, dan navigasi halaman (backend pagination).
   - Tambah / Edit Produk: Nama, Kategori, Harga, Stok, Tipe (`Ready Stock` / `Pre-Order`), Deskripsi, Upload Foto Produk (ke Google Drive), Checkbox `Tampilkan di Home Page (Unggulan)`, Status (`Aktif` / `Nonaktif`).
   - Hapus / Nonaktifkan produk (dengan konfirmasi aman).
4. **Tab Pesanan Reguler:**
   - Cari berdasarkan No. Order/Nama/WA, filter status pesanan, pagination backend.
   - Lihat detail item, alamat/jadwal, dan **Preview Bukti Transfer QRIS**.
   - Aksi cepat: Verifikasi Pembayaran (`Lunas`), ubah Status Pesanan (`Menunggu Konfirmasi` → `Diproses` → `Siap Diambil` / `Dikirim` → `Selesai` / `Dibatalkan`), input nominal bayar tunai (untuk hitung kembalian pada COD), buka **Modal Struk Transaksi**, dan tombol **Chat WA Pembeli**.
5. **Tab Custom Cake:**
   - Lihat detail spesifikasi kue & **Preview Foto Referensi**.
   - Input/ubah **Harga Final Admin** & **Catatan Admin**, ubah status (`Menunggu Penawaran` → `Menunggu Pembayaran` → `Diproses` → `Siap Diambil/Dikirim` → `Selesai` / `Dibatalkan`), verifikasi pembayaran QRIS, terbitkan **Struk Transaksi** (otomatis generate `INV-YYYYMMDD-XXX` jika belum ada), dan tombol 1-klik **Kirim Penawaran Harga ke WA Pembeli**.
6. **Tab Zona Ongkir:** Tambah, Edit, dan Hapus zona/wilayah pengiriman beserta tarif ongkir & estimasi waktu.
7. **Tab Pengaturan & Testimoni:**
   - Perbarui Nama Toko, Tagline, No. WA, Instagram, Alamat Pick Up, Jam Operasional, Nama Kasir Default di Struk, Catatan Kaki Struk, serta **Upload Gambar QRIS Statis** baru ke Google Drive.
   - Kelola daftar **Testimoni** (Tambah, Edit, Aktifkan/Sembunyikan, Hapus) yang tampil di Home Page.
   - Kelola referensi **Harga Dasar Custom Cake** (Ukuran, Rasa, Isian).

---

## 5. Desain Basis Data (Google Sheets)

> **Standar Wajib:** Seluruh nama tab sheet **TIDAK menggunakan karakter underscore (`_`)**. Seluruh pembacaan data di backend menggunakan **indeks posisi kolom 0-based (`const COL = {...}`)** dan inisialisasi memakai **Safe Migration** (idempoten, tidak pernah menghapus data yang sudah ada).

### 1. Sheet `Produk`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
|---|---|---|---|---|
| 0 | A | ProductID | String | `PRD-001` |
| 1 | B | NamaProduk | String | `Strawberry Velvet Cake` |
| 2 | C | Kategori | String | `Birthday Cake` |
| 3 | D | Deskripsi | String | `Sponge lembut dengan krim stroberi segar homemade` |
| 4 | E | Harga | Number | `185000` |
| 5 | F | Stok | Number | `10` |
| 6 | G | TipeKetersediaan | String | `Ready Stock` / `Pre-Order` |
| 7 | H | FotoURL | String | `https://lh3.googleusercontent.com/d/...` |
| 8 | I | Unggulan | Boolean | `TRUE` |
| 9 | J | StatusAktif | String | `Aktif` |
| 10 | K | CreatedAt | String (ISO) | `2026-12-21T10:00:00+07:00` |
| 11 | L | UpdatedAt | String (ISO) | `2026-12-21T10:00:00+07:00` |

### 2. Sheet `Pesanan`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
|---|---|---|---|---|
| 0 | A | OrderID | String | `ORD-20261221-001` |
| 1 | B | NoStruk | String | `INV-20261221-001` |
| 2 | C | TanggalWaktu | String | `2026-12-21 18:30` |
| 3 | D | NamaPelanggan | String | `Nadia Putri` |
| 4 | E | NoWA | String | `081234567890` |
| 5 | F | MetodePengiriman | String | `Delivery` / `Pick Up` |
| 6 | G | ZonaID | String | `ZNA-001` |
| 7 | H | NamaZona | String | `Kecamatan Kota (0-5 km)` |
| 8 | I | AlamatPengiriman | String | `Jl. Melati No. 12 RT 02` |
| 9 | J | JadwalAmbilKirim | String | `2026-12-22 14:00` |
| 10 | K | ItemsJSON | JSON String | `[{"id":"PRD-001","nama":"Strawberry Velvet","qty":1,"harga":185000}]` |
| 11 | L | Subtotal | Number | `185000` |
| 12 | M | Ongkir | Number | `15000` |
| 13 | N | TotalBayar | Number | `200000` |
| 14 | O | MetodeBayar | String | `QRIS` / `COD` |
| 15 | P | StatusBayar | String | `Menunggu Verifikasi` / `Belum Bayar` / `Lunas` |
| 16 | Q | BuktiBayarURL | String | `https://lh3.googleusercontent.com/d/...` |
| 17 | R | StatusPesanan | String | `Menunggu Konfirmasi` |
| 18 | S | DilayaniOleh | String | `Admin Cila Cakeland` |
| 19 | T | Catatan | String | `Tolong tulis HBD Ibu di kartu ucapan` |
| 20 | U | JumlahBayar | Number | `200000` |
| 21 | V | Kembalian | Number | `0` |

### 3. Sheet `CustomCake`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
|---|---|---|---|---|
| 0 | A | CustomID | String | `CST-20261221-001` |
| 1 | B | NoStruk | String | `INV-20261221-002` |
| 2 | C | TanggalRequest | String | `2026-12-21 19:00` |
| 3 | D | NamaPelanggan | String | `Rina Sari` |
| 4 | E | NoWA | String | `085712345678` |
| 5 | F | UkuranKue | String | `Diameter 16 cm (2 Layer)` |
| 6 | G | RasaBase | String | `Chocolate Fudge` |
| 7 | H | IsianKrim | String | `Strawberry Compote & Cream Cheese` |
| 8 | I | TemaTulisan | String | `Tema Pink Coquette - Tulisan: Happy 21st Alya` |
| 9 | J | FotoReferensiURL | String | `https://lh3.googleusercontent.com/d/...` |
| 10 | K | JadwalDibutuhkan | String | `2026-12-25 10:00` |
| 11 | L | MetodePengiriman | String | `Pick Up` |
| 12 | M | NamaZona | String | `-` |
| 13 | N | AlamatPengiriman | String | `-` |
| 14 | O | Ongkir | Number | `0` |
| 15 | P | EstimasiHargaDasar | Number | `235000` |
| 16 | Q | HargaFinalAdmin | Number | `265000` |
| 17 | R | MetodeBayar | String | `QRIS` |
| 18 | S | StatusBayar | String | `Menunggu Penawaran` |
| 19 | T | BuktiBayarURL | String | `` |
| 20 | U | StatusCustom | String | `Menunggu Penawaran` |
| 21 | V | CatatanAdmin | String | `Tambahan pita & figurin fondant +30rb` |

### 4. Sheet `ZonaOngkir`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
|---|---|---|---|---|
| 0 | A | ZonaID | String | `ZNA-001` |
| 1 | B | NamaZona | String | `Area Dekat (0 - 5 km)` |
| 2 | C | TarifOngkir | Number | `10000` |
| 3 | D | EstimasiWaktu | String | `30 - 45 menit` |
| 4 | E | StatusAktif | String | `Aktif` |

### 5. Sheet `Testimoni`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
|---|---|---|---|---|
| 0 | A | TestimoniID | String | `TST-001` |
| 1 | B | NamaPelanggan | String | `Sarah M.` |
| 2 | C | LabelPelanggan | String | `Pelanggan Setia` |
| 3 | D | Rating | Number | `5` |
| 4 | E | IsiUlasan | String | `Kuenya lembut banget, manisnya pas dan desain custom-nya persis contoh!` |
| 5 | F | StatusTampil | String | `Aktif` |

### 6. Sheet `PengaturanToko`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
|---|---|---|---|---|
| 0 | A | Kunci | String | `QrisImageURL` |
| 1 | B | Nilai | String | `https://lh3.googleusercontent.com/d/...` |
| 2 | C | Keterangan | String | `URL gambar QRIS statis Cila Cakeland` |

### 7. Sheet `HargaCustomRef`
| Indeks | Kolom | Nama Header | Tipe Data | Contoh Isi |
|---|---|---|---|---|
| 0 | A | RefID | String | `REF-001` |
| 1 | B | Tipe | String | `Ukuran` / `Rasa` / `Isian` |
| 2 | C | NamaPilihan | String | `Diameter 16 cm (2 Layer)` |
| 3 | D | HargaTambahan | Number | `175000` |
| 4 | E | StatusAktif | String | `Aktif` |

---

## 6. Aturan Validasi & Logika Khusus

1. **Penomoran Sekuensial Anti-Tabrakan (`MAX + 1` + `LockService`):**
   - `ORD-YYYYMMDD-XXX` (Pesanan Reguler), `INV-YYYYMMDD-XXX` (Nomor Struk Gabungan Pesanan & Custom), `CST-YYYYMMDD-XXX` (Custom Cake), `PRD-XXX` (Produk), `ZNA-XXX` (Zona), `TST-XXX` (Testimoni).
   - Backend wajib memindai nomor urut maksimum (`MAX + 1`) pada hari/prefix berjalan dengan `LockService.getScriptLock().waitLock(15000)` untuk mencegah duplikasi saat transaksi bersamaan atau setelah ada baris dihapus.
2. **Search, Filter & Pagination Murni di Backend:**
   - Daftar Produk (Katalog & Admin), Daftar Pesanan, dan Daftar Custom Cake diproses di GAS (`search`, `category`/`status`, `page`, `limit`) dan mengembalikan metadata `{ items, total, page, totalPages }`.
3. **Client-Side In-Memory Caching:**
   - Hasil fetch per halaman/tab disimpan di cache memori klien (`apiCache`) sehingga berpindah menu antar Beranda, Menu, Custom Cake, dan tab-tab Admin terasa instan (0 detik) tanpa loading ulang.
   - Tersedia tombol **Refresh Data**, dan setiap aksi ubah data (Checkout, CRUD Produk, Update Status, dll.) otomatis menyegarkan cache modul terkait.
4. **Zero Hardcoded Dummy Data di Frontend:**
   - Katalog produk, produk unggulan Home Page, testimoni, zona ongkir, opsi harga custom cake, dan informasi QRIS seluruhnya diambil 100% dinamis dari Google Sheets. (`setup.gs` hanya mengisi sampel awal ke Google Sheets jika sheet baru dibuat dalam keadaan kosong.)
5. **Keamanan Kredensial & Integritas Transaksi:**
   - Kredensial Admin (`ADMIN_USER`, `ADMIN_PASS`, `AUTH_SECRET`) disimpan di `ScriptProperties` GAS (diinisialisasi aman oleh `setup.gs` dengan panduan ubah password), tidak pernah ditanam di kode frontend.
   - Setiap aksi Admin memverifikasi token sesi (`HMAC-SHA256` + masa berlaku 24 jam).
   - Perhitungan Subtotal, Ongkir, Total Bayar, dan Estimasi Harga Custom diverifikasi ulang di backend agar tidak bisa dimanipulasi dari browser.
   - Sanitasi seluruh input teks sebelum ditulis ke Google Sheets (menangkal karakter awal `=`, `+`, `-`, `@` agar bebas *formula injection*).
   - Pengelolaan stok otomatis: stok produk berkurang saat pesanan berhasil disimpan, dan dikembalikan otomatis jika Admin mengubah status pesanan menjadi `Dibatalkan`.
6. **Ketahanan Upload Foto:**
   - Kompresi otomatis di browser (maks. lebar/tinggi 1000px, JPEG 0.78, batas ukuran aman) sebelum dikirim ke GAS → tersimpan di folder Google Drive `Cila Cakeland Assets`.

---

## 7. Rencana Antarmuka (UI/UX Anti-AI & Identitas Visual)

### Palet Warna Resmi Cila Cakeland
- **Primary Pink:**
  - Soft Blush Background: `#FFF5F7` (latar lembut feminin & hangat)
  - Rose Pink Accent: `#E05280` (hover: `#C93E6B`, badge, tombol interaksi, highlight aktif)
  - Pastel Pink Tint: `#FADCE6` (garis batas halus, pill kategori, latar kartu ringan)
- **Secondary Putih:**
  - Pure White: `#FFFFFF` (kartu produk, trust bar, modal struk transaksi, panel form & tabel admin)
- **Accent Cokelat (selaras warna logo Cila Cakeland):**
  - Deep Cocoa: `#4A1C24` (judul editorial serif, tombol CTA utama, banner bawah, teks penekanan)
  - Rich Chocolate: `#5C2A24` (tombol sekunder & navigasi aktif)
  - Warm Mocha: `#7A4E48` (teks deskripsi & label meta)

### Tipografi & Standar Estetika (Human-Crafted / Anti-AI)
- **Display Heading:** `Playfair Display` (serif elegan seperti referensi *SweetBloom*).
- **Body & UI:** `Plus Jakarta Sans` (bersih, modern, angka rapi).
- **Struk Transaksi:** `JetBrains Mono` (tegas & presisi seperti referensi *Struk Transaksi*).
- **Ikonografi:** 100% ikon SVG vektor inline minimalis (tanpa emoji bertebaran di tombol/menu).
- **Micro-Interactions:** Transisi halus `0.2s ease`, elevasi kartu saat *hover*, dan *focus-visible ring* pink lembut.

### Komponen & Halaman Utama
1. **Navbar Pintar (Responsif + Overflow Drawer):**
   - Kiri: Logo bulat **Cila Cakeland** + judul brand.
   - Tengah (Desktop): `Beranda`, `Menu`, `Custom Cake`, `Lacak Pesanan`.
   - Kanan: Tombol Keranjang (dengan badge jumlah), tombol pill Cokelat `Pesan Sekarang →`, dan tombol menu hamburger di kanan untuk layar HP + akses cepat ke **Panel Admin**.
2. **Home Page (mengikuti struktur foto referensi *SweetBloom* dalam palet Pink–Putih–Cokelat):**
   - **Hero Section:** Eyebrow *"FRESHLY BAKED, ALWAYS WITH LOVE"*, headline serif *"Sweet Moments, Baked with Love"*, subjudul, 2 tombol CTA (`Jelajahi Menu →` & `Request Custom Cake`), dan visual kue elegan.
   - **Floating Trust Bar (4 Kolom):** *Bahan Premium*, *Fresh Setiap Hari*, *Pick Up & Delivery*, *Homemade with Love*.
   - **Tentang Cila Cakeland:** Narasi *More Than Just a Bakery* + showcase kue melengkung elegan.
   - **Pilihan Menu Favorit (*A Sweet Selection*):** Kartu produk unggulan dinamis dengan foto, nama, harga Rupiah, dan tombol cepat tambah ke keranjang.
   - **Kata Pelanggan (*What Our Customers Say*):** Kartu testimoni putih bersih dengan rating bintang 5, nama pelanggan, dan navigasi panah kiri/kanan.
   - **Banner CTA Cokelat Pekat (*Stay Sweet with Cila Cakeland*):** Form cepat masukkan Nomor Order untuk langsung lacak status & buka struk.
   - **Footer:** Logo, link navigasi, tautan langsung Instagram `@Cila_Cakeland` & WhatsApp `089607172329`, serta link Login Admin.
3. **Modal Struk Transaksi (identik foto referensi *Struk Transaksi*):**
   - Header: `Struk Transaksi` + tombol tutup (`X`).
   - Kartu Kertas Struk Putih: Logo bulat Cila Cakeland di tengah atas, teks tebal **Cila Cakeland**, `WA: 089607172329`, garis putus-putus, blok info monospace (`No. Struk`, `Waktu`, `Dilayani oleh`, `Pelanggan` + `OrderID`, `Pengiriman` Pick Up/Delivery + Zona & Jadwal), daftar item (`Nama Produk`, `Qty x Rp Harga`, subtotal baris), `Subtotal`, `Ongkir` (jika Delivery), **Total** (tebal besar), `Bayar (QRIS / COD)`, `Kembalian` / `Status Bayar`, dan footer *"Terima kasih telah berbelanja — Pesanan kue homemade tidak dapat ditukar atau dibatalkan setelah diproses kecuali ada perjanjian."*
   - Footer Aksi (3 tombol sesuai referensi): **Kirim Struk WA** (outline hijau lembut), **Unduh PDF** (outline + ikon download), dan **Cetak Struk** (tombol solid aksen + ikon printer).
4. **Halaman Admin (Mobile-Friendly & Desktop-Ready):**
   - **Grid Metrik 2–3 Kolom** (anti tumpuk vertikal ke bawah).
   - **Navigasi Tab Ringkas** (`Produk`, `Pesanan`, `Custom Cake`, `Zona Ongkir`, `Pengaturan & Testimoni`).
   - **Tabel Responsif & Fluid Typography:** Teks sel menyesuaikan resolusi HP secara proporsional; ID pesanan, tanggal, dan nominal tampil utuh (wrap rapi tanpa dipotong ellipsis `...`).

---

## 8. Kriteria Pengujian (Checklist Verifikasi Pengguna)

- [ ] **Inisialisasi Database:** Menjalankan `setupDatabase()` di `setup.gs` berhasil membuat 7 tab sheet tanpa underscore (`Produk`, `Pesanan`, `CustomCake`, `ZonaOngkir`, `Testimoni`, `PengaturanToko`, `HargaCustomRef`) lengkap dengan data awal; saat dijalankan kedua kalinya data lama tetap utuh (*Safe Migration*).
- [ ] **Deploy Backend GAS:** Web App GAS dapat diakses dan mengembalikan data produk/pengaturan dalam format JSON.
- [ ] **Deploy Frontend Vercel & PWA:** Repositori GitHub ter-deploy ke Vercel, tampil rapi di HP & PC dalam palet Pink–Putih–Cokelat, dan muncul opsi **Install App / Tambahkan ke Layar Utama (PWA)**.
- [ ] **Order Reguler (Pick Up + COD):** Pembeli bisa menambah kue ke keranjang, pilih Pick Up + COD, submit pesanan, stok berkurang di Google Sheets, dan Modal Struk Transaksi langsung muncul.
- [ ] **Order Reguler (Delivery + QRIS):** Memilih zona otomatis menambahkan tarif ongkir, gambar QRIS tampil, upload bukti transfer tersimpan di Google Drive, dan link gambar tercatat di sheet `Pesanan`.
- [ ] **Fitur Struk Transaksi:** Tombol **Kirim Struk WA** membuka WhatsApp dengan teks struk rapi, **Unduh PDF** mengunduh file PDF struk, dan **Cetak Struk** mencetak layout struk secara presisi.
- [ ] **Request Custom Cake:** Pembeli mengisi ukuran, rasa, isian, tulisan, dan foto referensi; estimasi harga dasar tampil otomatis; masuk ke sheet `CustomCake` dengan ID `CST-YYYYMMDD-001`.
- [ ] **Halaman Admin Lengkap:** Login berhasil menggunakan kredensial `ScriptProperties`; Admin bisa Tambah/Edit/Hapus Produk (dengan foto), memverifikasi QRIS & mengubah status Pesanan, menetapkan Harga Final Custom Cake & menerbitkan struknya, mengelola Zona Ongkir, serta mengubah gambar QRIS & Testimoni.

---

# ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

> Zona ini adalah sumber kebenaran aktif (*Living Context*) yang selalu diperbarui saat ada revisi. Aturan lama yang diganti wajib dihapus agar tidak tumpang tindih.

## Status Arsitektur & Lingkungan Aktif
- **Versi:** `v1.2.0` (Custom Per Produk + Tambahan Opsional Checkout + Fitur Review Pelanggan)
- **Frontend:** Modular Static PWA (`public/` — HTML5, CSS Modular, ES6 Modules, `manifest.json`, `manifest-admin.json`, `sw.js` cache `cila-cakeland-v16`, logo resmi `/assets/logo.jpg`, visual editorial `/assets/hero-cake.svg`, `/assets/about-cake.svg`, `/assets/cake-placeholder.svg`), target deploy **Vercel via GitHub** via `vercel.json`.
- **Backend:** Google Apps Script (`backend/code.gs`, `backend/setup.gs`, `backend/index.html`) — komunikasi lintas-origin via `POST text/plain` & `GET`.
- **Database & Media:** Google Sheets (7 sheet tanpa underscore) + Google Drive (`Cila Cakeland Assets`).
- **Perangkat Target:** Responsif Keduanya (HP & PC), dilengkapi Mobile Bottom Dock & Portal Admin Mandiri (`/admin`).
- **Palet Warna Aktif:** Primary Pink (`#FFF5F7`, `#E05280`, `#FADCE6`), Secondary Putih (`#FFFFFF`), Accent Cokelat (`#4A1C24`, `#5C2A24`, `#7A4E48`).

## Skema Kolom Database Terkini (0-Based Index)
- `Produk`: `0:ProductID, 1:NamaProduk, 2:Kategori, 3:Deskripsi, 4:Harga, 5:Stok, 6:TipeKetersediaan, 7:FotoURL, 8:Unggulan, 9:StatusAktif, 10:CreatedAt, 11:UpdatedAt, 12:VarianUkuranJSON`
- `Pesanan`: `0:OrderID, 1:NoStruk, 2:TanggalWaktu, 3:NamaPelanggan, 4:NoWA, 5:MetodePengiriman, 6:ZonaID, 7:NamaZona, 8:AlamatPengiriman, 9:JadwalAmbilKirim, 10:ItemsJSON, 11:Subtotal, 12:Ongkir, 13:TotalBayar, 14:MetodeBayar, 15:StatusBayar, 16:BuktiBayarURL, 17:StatusPesanan, 18:DilayaniOleh, 19:Catatan, 20:JumlahBayar, 21:Kembalian`
  - *Catatan `ItemsJSON`:* Setiap item kue menyimpan `{ id, nama, qty, harga, subdetail, fotoReferensiUrl }` (ukuran, rasa base, tulisan/tema custom, link foto referensi Google Drive), ditambah baris item opsional `{ id, nama, qty, harga, subdetail, isAddon: true }` untuk aksesoris Checkout.
- `CustomCake`: `0:CustomID, 1:NoStruk, 2:TanggalRequest, 3:NamaPelanggan, 4:NoWA, 5:UkuranKue, 6:RasaBase, 7:IsianKrim, 8:TemaTulisan, 9:FotoReferensiURL, 10:JadwalDibutuhkan, 11:MetodePengiriman, 12:NamaZona, 13:AlamatPengiriman, 14:Ongkir, 15:EstimasiHargaDasar, 16:HargaFinalAdmin, 17:MetodeBayar, 18:StatusBayar, 19:BuktiBayarURL, 20:StatusCustom, 21:CatatanAdmin` *(Dipertahankan non-destruktif untuk arsip & pelacakan pesanan lama `CST-...`)*
- `ZonaOngkir`: `0:ZonaID, 1:NamaZona, 2:TarifOngkir, 3:EstimasiWaktu, 4:StatusAktif`
- `Testimoni`: `0:TestimoniID, 1:NamaPelanggan, 2:LabelPelanggan, 3:Rating, 4:IsiUlasan, 5:StatusTampil, 6:FotoURL, 7:TanggalReview`
- `PengaturanToko`: `0:Kunci, 1:Nilai, 2:Keterangan`
- `HargaCustomRef`: `0:RefID, 1:Tipe, 2:NamaPilihan, 3:HargaTambahan, 4:StatusAktif` *(Tipe aktif untuk Checkout: `UkuranProduk`, `Rasa`, `TambahanOpsional`)*

## Logika Bisnis & Formula Hitung Aktif
- **Penomoran Otomatis (`LockService` + `MAX + 1`):** `ORD-YYYYMMDD-XXX`, `INV-YYYYMMDD-XXX`, `PRD-XXX`, `ZNA-XXX`, `TST-XXX`, `REF-XXX`.
- **Custom Per Produk di Checkout:** Setiap produk di katalog dapat langsung di-custom di halaman Checkout (Ukuran, Rasa Base Cake, Tulisan/Tema Custom, dan Foto Referensi Custom ke Google Drive). Menu `Custom Cake` terpisah dihapus dari navigasi utama dan Sidebar Admin.
- **Harga Satuan Item:** $\text{HargaProdukAtauUkuran} + \text{BiayaTambahanRasa}$ (seluruhnya divalidasi ulang di backend dari `Produk` & `HargaCustomRef`).
- **Tambahan Opsional Checkout:** Pembeli dapat mencentang aksesoris opsional (`TambahanOpsional` dari `HargaCustomRef`: Lilin Custom, Cokelat, Kartu Ucapan, Pita/Kotak Kado, dll.) beserta catatan opsional; otomatis masuk ke Subtotal, Total, QRIS, dan tercetak di Struk Transaksi.
- **Total Bayar Pesanan:** $\sum (\text{HargaSatuanItem} \times \text{Qty}) + \sum \text{HargaTambahanOpsional} + \text{OngkirZona}$.
- **Review Pelanggan:** Publik dapat mengirim ulasan (`submitReview`: rating 1–5 bintang, nama, produk, deskripsi, foto opsional ke Google Drive) dan melihat galeri ulasan dengan filter bintang & pagination murni di backend (`getReviews`); Admin dapat memoderasi (`Aktif`/`Nonaktif`/Hapus) via Portal Admin.
- **Stok Produk:** Dikurangi otomatis saat pesanan masuk; dikembalikan otomatis saat status pesanan berubah menjadi `Dibatalkan`.
- **Query & Caching:** Search, filter, dan pagination berjalan di backend GAS; frontend menerapkan *In-Memory Caching* per modul + invalidasi otomatis saat mutasi.

## Log Pembaruan Resmi
- **v1.0.0 (2026-12-21):** Penyusunan Blueprint Awal (`prd.md`) & implementasi penuh PWA Cila Cakeland (Vercel Frontend + Google Apps Script Backend + Google Sheets & Drive).
- **v1.0.1 (2026-12-21):** Perbaikan layout Flexbox scroll pada seluruh modal form Admin (`.dialog-modal > form` di `public/css/receipt.css`), peningkatan UX area upload foto produk ke Google Drive di `public/js/admin.js`, dan pembaruan cache Service Worker ke `cila-cakeland-v2`.
- **v1.0.2 (2026-12-21):** Penambahan **Mobile Bottom Dock** floating 5 tombol (`Beranda`, `Menu`, `Custom`, `Lacak`, `Keranjang` + badge jumlah real-time) khusus layar `<= 860px` dengan safe-area inset & penyesuaian posisi footer/toast (`public/index.html`, `public/css/main.css`, `public/js/app.js`, cache `cila-cakeland-v3`).
- **v1.0.3 (2026-12-21):** Penghapusan pilihan **Isian & Krim** dari form Request Custom Cake, estimasi harga, Struk, Lacak Pesanan, dan Panel Admin secara non-destruktif (kolom `IsianKrim` tetap dipertahankan dengan nilai default `'-'`; cache `cila-cakeland-v4`).
- **v1.0.4 (2026-12-21):** Penambahan **Pilihan Ukuran dengan Harga Berbeda** pada Produk (kolom baru `12:VarianUkuranJSON` via Safe Migration di `setup.gs` & `code.gs`, builder varian di Admin Produk, Modal Pilih Ukuran di Storefront, `cartKey` per ukuran di Keranjang/Checkout, validasi harga varian di backend, dan cache `cila-cakeland-v5`).
- **v1.0.5 (2026-12-21):** Penambahan kartu **1. Pesanan & Pilihan Ukuran** langsung di halaman Checkout (`public/js/checkout.js` & `public/js/store.js`) untuk memilih/mengganti ukuran & jumlah secara real-time (termasuk sinkronisasi otomatis item keranjang lama), dan cache `cila-cakeland-v6`.
- **v1.0.6 (2026-12-21):** Integrasi **Master Ukuran & Harga** (sheet `HargaCustomRef` tipe `Ukuran`) ke dropdown `Ukuran / Diameter Kue *` di halaman Checkout (persis seperti Menu Custom), penambahan tab khusus **Ukuran & Harga** di Panel Admin (`public/js/admin.js`), validasi harga Master Ukuran di `backend/code.gs` (`createOrder_`), dan cache `cila-cakeland-v7`.
- **v1.0.7 (2026-12-22):** Pemisahan total daftar Ukuran & Harga antara **Produk Biasa (Checkout)** (`tipe = UkuranProduk`) dan **Custom Cake** (`tipe = Ukuran`) pada `HargaCustomRef`, Tab Admin **Ukuran & Harga** dipecah menjadi 2 kartu terpisah, validasi terpisah di `backend/code.gs`, dan cache `cila-cakeland-v8`.
- **v1.0.8 (2026-12-22):** Dropdown `Ukuran / Diameter Kue *` selalu tampil di Checkout dengan sinkronisasi otomatis (`getStorefrontInit` + `getProducts`), tombol **Segarkan Ukuran**, deteksi versi deployment GAS, sinkronisasi langsung state Admin → Checkout (`public/js/admin.js`, `public/js/checkout.js`, `backend/code.gs`, cache `cila-cakeland-v9`).
- **v1.1.0 (2026-12-22):** Pemisahan total **Portal Admin Standalone** ke rute khusus `/admin` (`public/admin.html`, `public/js/admin-app.js`, `vercel.json`) dengan redesign tampilan ala *BakeryFlow Pro* (Sidebar Deep Cocoa `#4A1C24`, pill aktif Rose Pink `#E05280`, Topbar pencarian cepat & notifikasi QRIS, Dashboard Overview dengan 4 KPI cards, grafik pendapatan SVG 7 hari, pesanan terbaru, jadwal produksi, produk terlaris, pantauan stok, donut chart Pick Up/Delivery/Custom, dan kartu Ringkasan Hari Ini — 100% data riil dari `adminGetDashboard_` di `backend/code.gs`; cache `cila-cakeland-v11`).
- **v1.1.1 (2026-12-22):** Penambahan fitur upload **Foto Banner Utama (Hero)** & **Foto Lingkaran Tentang Kami** langsung dari **Portal Admin → Pengaturan** (disimpan ke Google Drive & `PengaturanToko`: `HeroImageURL`, `AboutImageURL`; cache `cila-cakeland-v12`).
- **v1.1.2 (2026-12-22):** Penambahan **Pintu Rahasia Admin (ketuk logo Cila Cakeland 5x cepat)** pada halaman utama (`public/js/app.js`) dan **PWA Mandiri Khusus Admin** (`public/manifest-admin.json`, `public/admin.html`, `public/js/admin-app.js`, tombol install di Topbar Admin, `vercel.json`; cache `cila-cakeland-v13`).
- **v1.1.3 (2026-12-22):** Penyempurnaan upload **Foto Hero & Tentang Kami** menjadi auto-upload 1 langkah langsung ke Google Drive dengan verifikasi ketat response backend, input file tertanam penuh di dalam `<label>` untuk kompatibilitas HP/PC, dan cache `cila-cakeland-v14`.
- **v1.2.0 (2026-12-23):** Penghapusan menu Custom Cake terpisah agar **setiap produk bisa langsung di-custom** di Checkout (Ukuran, Rasa Base, Tulisan/Tema, Foto Referensi Custom ke Drive); penambahan kartu **Tambahan Opsional Checkout** (Lilin Custom, Cokelat, Kartu Ucapan, dll. dari `HargaCustomRef` tipe `TambahanOpsional`) yang otomatis masuk Total, QRIS & Struk; penambahan **Fitur Review Pelanggan** (bintang 1–5 interaktif, deskripsi, upload foto ke Drive) pada halaman khusus `#/reviews` & Home Page dengan Safe Migration `Testimoni` (`6:FotoURL`, `7:TanggalReview`), filter bintang & pagination backend, serta pembaruan penuh Portal Admin (Dashboard Rating, Ukuran/Rasa/Tambahan Opsional, dan Moderasi Ulasan); cache `cila-cakeland-v16`.
