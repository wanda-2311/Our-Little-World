# PRD: DompetKu — Aplikasi Pencatat Keuangan Pribadi

---

# ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

## 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** **DompetKu**
- **Masalah yang Diselesaikan:** Mencatat pemasukan, pengeluaran, target tabungan/dana darurat, serta cicilan bulanan secara manual atau terpisah sering menyebabkan saldo tidak akurat, lupa tanggal jatuh tempo cicilan, dan sulit memantau progres tabungan saat berpindah antara HP dan Laptop.
- **Solusi:** Aplikasi keuangan pribadi berbasis Web App Mobile-Friendly (responsif di HP & Laptop) yang terhubung langsung ke Google Sheets. Seluruh data sinkron otomatis antar perangkat, tampilan mengikuti gaya elegan **Dark Ungu** sesuai referensi visual, dan dapat dipasang ke layar utama HP (*Add to Home Screen*) layaknya aplikasi Android (APK).

## 2. Peran Pengguna
- **Pemilik Tunggal (Pribadi):** Akses langsung ke Beranda tanpa layar login/PIN agar pencatatan harian berlangsung cepat dan praktis.

## 3. Arsitektur & Lingkungan Kerja
- **Platform & Hosting:** Google Apps Script (Web App) + Google Sheets sebagai database cloud gratis yang otomatis sinkron di HP dan Laptop.
- **Struktur Kode (Monolith — 3 Berkas Inti):**
  1. `code.gs` — Backend API controller (`doGet`, CRUD Transaksi/Tabungan/Cicilan/Kategori, agregasi Beranda, server-side search/filter/pagination, export CSV, dan proteksi transaksi via `LockService`).
  2. `setup.gs` — Skrip inisialisasi database *Safe Migration* (idempoten & non-destruktif; tidak menghapus data lama saat dijalankan ulang, menambah kolom baru di kanan, dan hanya mengisi data awal jika sheet baru dibuat).
  3. `index.html` — Antarmuka lengkap (HTML + CSS + JS) dengan sistem *client-side routing* 5 halaman terpisah, *in-memory caching* agar pindah menu instan (0 detik loading ulang), dan tombol **Refresh Data** untuk sinkronisasi manual.
- **Target Perangkat (Responsif Penuh):**
  - **HP (Mobile):** Tata letak ramah jempol dengan **Bottom Navigation Bar** 5 menu yang diam (*fixed*) di bagian bawah layar.
  - **Laptop / PC:** Tata letak lebar dengan **Sidebar Navigasi** di sisi kiri dan grid metrik 2–3 kolom yang lapang agar mudah dioperasikan dengan mouse dan keyboard.

## 4. Alur Kerja Aplikasi (User Flow — 5 Halaman Terpisah)
Perpindahan antar menu menggunakan sistem **routing 5 halaman terpisah** (bukan 1 halaman panjang yang di-scroll):

1. **Halaman 1 — Beranda (`/beranda`)**
   - Menampilkan sapaan singkat + tombol Refresh Data & Export CSV cepat.
   - **Kartu Saldo Utama** bergaya kartu elegan gradasi magenta–ungu menampilkan **Saldo Aktif**, **Total Pemasukan**, dan **Total Pengeluaran**.
   - **Grafik Gelombang Pengeluaran Bulanan** (SVG interaktif 6 bulan terakhir + cincin progres rasio pengeluaran bulan ini, terinspirasi langsung dari referensi desain).
   - **Ringkasan Progress Tabungan & Dana Darurat** (grid kartu kompak 2 kolom dengan bar/cincin persentase otomatis + tombol pintas ke halaman Tabungan).
   - **Daftar Cicilan Jatuh Tempo Terdekat** (menampilkan cicilan aktif yang segera jatuh tempo beserta tombol cepat menuju halaman Cicilan).

2. **Halaman 2 — Transaksi (`/transaksi`)**
   - Filter bulan, filter jenis (`Semua` / `Pemasukan` / `Pengeluaran`), filter kategori, dan kolom pencarian instan — dieksekusi di **backend** dengan **pagination (Load More / halaman)** agar tetap ringan saat data ribuan baris.
   - Tombol **+ Tambah Transaksi** (form modal dengan ID otomatis `TRX-YYYYMM-XXX`, jenis, kategori, nominal, tanggal, catatan) serta tombol **Export CSV** sesuai filter aktif.
   - Daftar transaksi rapi (anti-teks terpotong) lengkap dengan tombol **Edit** dan **Hapus** (termasuk konfirmasi aman jika menghapus transaksi hasil setoran tabungan/bayar cicilan agar saldo & progres tetap sinkron).

3. **Halaman 3 — Kalkulator (`/kalkulator`)**
   - Kalkulator penuh bergaya dark-ungu dengan tombol operasi **`+`**, **`-`**, **`×`**, **`÷`**, **`%`**, **`C`**, **`⌫`**, **`=`**, dan format pemisah ribuan Rupiah real-time.
   - **Integrasi Langsung Isi Nominal:** Di bawah layar hasil kalkulator tersedia tombol aksi cepat:
     - **Isi ke Pemasukan** → berpindah ke halaman Transaksi dan otomatis membuka form Pemasukan dengan nominal terisi.
     - **Isi ke Pengeluaran** → berpindah ke halaman Transaksi dan otomatis membuka form Pengeluaran dengan nominal terisi.
     - **Isi ke Setor Tabungan** → berpindah ke halaman Tabungan & Dana Darurat dengan nominal siap setor.
     - **Isi ke Total Cicilan** → berpindah ke halaman Cicilan dengan nominal siap pakai.

4. **Halaman 4 — Tabungan & Dana Darurat (`/tabungan`)**
   - Ringkasan total terkumpul vs total target keseluruhan dalam grid 2 kolom (Tabungan & Dana Darurat).
   - Daftar target dengan **cincin/bar progres % otomatis**, nominal terkumpul, sisa target, dan badge kategori (`Tabungan` atau `Dana Darurat`).
   - Tombol **+ Buat Target Baru**, **Setor Dana** (otomatis menambah `Terkumpul` & mencatat Pengeluaran sehingga memotong Saldo Utama), **Tarik Dana** (otomatis mengurangi `Terkumpul` & mencatat Pemasukan sehingga kembali ke Saldo Utama), **Edit**, dan **Hapus**.

5. **Halaman 5 — Cicilan (`/cicilan`)**
   - Ringkasan total sisa kewajiban cicilan, jumlah cicilan aktif, dan cicilan lunas.
   - Form **+ Tambah Cicilan** dengan input: **Nama Cicilan**, **Total Harga**, **DP**, **Tenor (bulan)**, dan **Tanggal Jatuh Tempo Pertama** → menampilkan pratinjau otomatis **Cicilan/Bulan**.
   - Setiap kartu cicilan menampilkan: Nama, Total, DP, Tenor (`terbayar/tenor`), Cicilan/bulan otomatis, Tanggal jatuh tempo berikutnya, bar progres `%`, badge status (**AKTIF** / **LUNAS**), tombol **Bayar**, serta aksi Edit/Hapus.
   - **Alur Tombol Bayar:** Saat diklik, meminta konfirmasi nominal 1x angsuran → backend otomatis mencatat transaksi **Pengeluaran** (kategori `Cicilan`) yang memotong **Saldo Utama**, menambah progres bayar `+1 bulan`, memajukan tanggal jatuh tempo `+1 bulan`, menghitung ulang persentase `%`, dan otomatis mengubah status menjadi **LUNAS** (tombol Bayar dinonaktifkan) saat seluruh tenor terbayar.

## 5. Desain Basis Data (Google Sheets)
Seluruh nama tab **tanpa karakter underscore (`_`)** dan dibaca di backend berdasarkan **urutan indeks kolom (`COL`)**, bukan nama string header.

### Tab 1: `Transaksi`
| Indeks (`COL`) | Nama Header | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| `0` | `ID` | String (Auto) | `TRX-202612-001` |
| `1` | `Tanggal` | String (`YYYY-MM-DD`) | `2026-12-16` |
| `2` | `Jenis` | String | `Pemasukan` / `Pengeluaran` |
| `3` | `Kategori` | String | `Gaji`, `Makan & Minum`, `Cicilan`, `Tabungan`, `Dana Darurat` |
| `4` | `Nominal` | Number (Rupiah) | `150000` |
| `5` | `Catatan` | String | `Bayar cicilan motor bulan ke-1` |
| `6` | `RefId` | String (Opsional) | `CIC-202612-001` / `TAB-202612-001` / `""` |
| `7` | `DibuatPada` | String (ISO) | `2026-12-16T08:50:00Z` |

### Tab 2: `Tabungan`
| Indeks (`COL`) | Nama Header | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| `0` | `ID` | String (Auto) | `TAB-202612-001` |
| `1` | `Nama` | String | `Dana Darurat 6 Bulan` |
| `2` | `Jenis` | String | `Tabungan` / `Dana Darurat` |
| `3` | `Target` | Number (Rupiah) | `15000000` |
| `4` | `Terkumpul` | Number (Rupiah) | `4500000` |
| `5` | `Catatan` | String | `Target dana aman pribadi` |
| `6` | `DibuatPada` | String (ISO) | `2026-12-16T08:50:00Z` |

### Tab 3: `Cicilan`
| Indeks (`COL`) | Nama Header | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| `0` | `ID` | String (Auto) | `CIC-202612-001` |
| `1` | `Nama` | String | `Cicilan Motor` |
| `2` | `TotalHarga` | Number (Rupiah) | `24000000` |
| `3` | `DP` | Number (Rupiah) | `4000000` |
| `4` | `Tenor` | Number (Bulan) | `20` |
| `5` | `CicilanPerBulan` | Number (Otomatis) | `1000000` |
| `6` | `TerbayarBulan` | Number (Integer) | `3` |
| `7` | `TotalTerbayar` | Number (Rupiah) | `3000000` |
| `8` | `JatuhTempo` | String (`YYYY-MM-DD`) | `2027-01-10` |
| `9` | `Status` | String | `AKTIF` / `LUNAS` |
| `10` | `DibuatPada` | String (ISO) | `2026-12-16T08:50:00Z` |

### Tab 4: `Kategori`
| Indeks (`COL`) | Nama Header | Tipe Data | Contoh Isi |
| :---: | :--- | :--- | :--- |
| `0` | `ID` | String (Auto) | `KAT-001` |
| `1` | `Nama` | String | `Makan & Minum` |
| `2` | `Jenis` | String | `Pemasukan` / `Pengeluaran` |
| `3` | `Ikon` | String | `utensils` |

## 6. Aturan Validasi & Logika Khusus
1. **Penomoran ID Otomatis Anti-Tabrakan:**
   - Format `TRX-YYYYMM-XXX`, `TAB-YYYYMM-XXX`, `CIC-YYYYMM-XXX`.
   - Dihitung di backend dengan memindai nomor urut tertinggi (`MAX + 1`) pada periode bulan berjalan dan dilindungi `LockService.getScriptLock()`.
2. **Rumus Akuntansi & Sinkronisasi Saldo:**
   - `Saldo Utama = Total Pemasukan − Total Pengeluaran`.
   - **Setor Tabungan / Dana Darurat:** Menambah `Tabungan.Terkumpul` + otomatis membuat baris `Transaksi` jenis `Pengeluaran` (kategori `Tabungan` atau `Dana Darurat`, dengan `RefId = ID Tabungan`) sehingga Saldo Utama berkurang dan uang tidak terhitung ganda.
   - **Tarik Tabungan / Dana Darurat:** Validasi `nominal <= Terkumpul`; mengurangi `Tabungan.Terkumpul` + otomatis membuat baris `Transaksi` jenis `Pemasukan` (kategori `Tarik Tabungan`, dengan `RefId = ID Tabungan`) sehingga Saldo Utama bertambah kembali.
   - **Rumus Cicilan:**
     - `Pokok Pinjaman = TotalHarga - DP` (validasi: `TotalHarga > 0`, `DP >= 0`, `DP < TotalHarga`, `Tenor >= 1`).
     - `CicilanPerBulan = Math.round(PokokPinjaman / Tenor)`.
     - Pada pembayaran angsuran terakhir (`TerbayarBulan + 1 === Tenor`), nominal otomatis disesuaikan ke sisa pokok (`PokokPinjaman - TotalTerbayar`) agar total terbayar tepat 100% tanpa selisih pembulatan.
     - `Progress % = Math.min(100, Math.round((TerbayarBulan / Tenor) * 100))`.
     - Status otomatis berubah menjadi **`LUNAS`** jika `TerbayarBulan >= Tenor` atau `TotalTerbayar >= PokokPinjaman`.
   - **Integritas Hapus/Edit Transaksi Berelasi (`RefId`):** Jika transaksi dengan `RefId` Tabungan atau Cicilan dihapus, backend otomatis mengembalikan angka `Terkumpul` (Tabungan) atau mengurangi `TerbayarBulan` & `TotalTerbayar` (Cicilan, status kembali `AKTIF` jika belum penuh) agar seluruh data tetap 100% konsisten.
3. **Standar Kode & Keamanan:**
   - **Zero Dummy Hardcode di Frontend:** Seluruh data berasal dari Google Sheets via `google.script.run`.
   - **Anti Nested Template Literals:** Render DOM di `index.html` menggunakan penggabungan string standar dan fungsi `escapeHtml()` untuk keamanan XSS & bebas *SyntaxError*.
   - **Sanitasi Input:** Validasi angka positif, tanggal valid, dan panjang teks di frontend maupun backend.

## 7. Rencana Antarmuka (Desain Dark Ungu Sesuai Referensi)
- **Palet Warna (Mengikuti Referensi Visual yang Diunggah):**
  - Latar Utama: `#0E0E18` (Obsidian Deep Dark)
  - Permukaan Kartu: `#191928` & `#222236` dengan border halus `rgba(167, 139, 250, 0.14)`
  - Kartu Saldo Utama: Gradasi mewah Magenta–Ungu (`#D946EF` → `#7C3AED` → `#4C1D95`) dengan aksen pola garis melingkar halus
  - Aksen Aktif & Cincin Progres: `#A855F7` → `#C084FC`
  - Semantik Keuangan: Hijau lembut `#34D399` (Pemasukan / LUNAS), Merah koral `#FB7185` (Pengeluaran / Jatuh Tempo), Kuning lembut `#FBBF24` (Peringatan jatuh tempo dekat)
- **Tipografi & Ikon:** Font bersih modern (`Plus Jakarta Sans`), hierarki angka saldo tegas dengan `tabular-nums`, ikon 100% **SVG Vektor inline** yang seragam, micro-interactions halus (`transition: 0.2s ease`, efek hover/active, focus ring).
- **Navigasi & Layout:**
  - **Mobile (< 768px):** Fixed Bottom Navigation Bar melayang gelap (`#161625`) diam di bawah dengan 5 menu (Beranda, Transaksi, Kalkulator, Tabungan, Cicilan) + sorotan ungu pada tab aktif.
  - **Laptop / Desktop (≥ 768px):** Sidebar kiri tetap (*fixed*) dengan 5 menu yang sama + area konten utama responsif hingga `1120px` bergaya grid 2–3 kolom agar nyaman dilihat tanpa harus menumpuk vertikal.

## 8. Kriteria Pengujian (Checklist Verifikasi)
- [ ] Menjalankan `setupDatabase()` di `setup.gs` membuat 4 tab (`Transaksi`, `Tabungan`, `Cicilan`, `Kategori`) tanpa karakter `_` dan aman jika dijalankan ulang 2x (data tidak hilang/duplikat).
- [ ] Membuka Web App di HP menampilkan Bottom Nav diam di bawah; membuka di Laptop menampilkan Sidebar & layout grid lega.
- [ ] Pindah antar 5 halaman (Beranda, Transaksi, Kalkulator, Tabungan, Cicilan) berpindah layar penuh secara instan (bukan 1 halaman scroll panjang) dan memanfaatkan *in-memory cache*.
- [ ] Tambah, Edit, Hapus, Cari, Filter, dan Pagination transaksi berjalan dari backend + Export CSV berhasil diunduh.
- [ ] Kalkulator (`+ - × ÷ %`) menghitung akurat dan tombol "Isi ke..." langsung mengisi nominal pada form tujuan.
- [ ] Setor & Tarik Tabungan/Dana Darurat mengubah progres `%` otomatis sekaligus menyinkronkan Saldo Utama di Beranda.
- [ ] Tambah Cicilan menghitung angsuran/bulan otomatis; klik **Bayar** otomatis mencatat Pengeluaran, mengurangi Saldo Utama, menambah progres `%`, memajukan jatuh tempo, dan berubah menjadi **LUNAS** saat tenor terpenuhi.

---

# ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

## Status Arsitektur & Lingkungan Aktif
- **Status:** Implementasi v1.2.2 Siap Deploy ke Vercel (Static PWA Langsung ke Google Sheets, Tanpa `/api` & Tanpa API Key).
- **Platform:** Frontend Static PWA di **Vercel** (`index.html`, `manifest.json`, `icon.svg`, `vercel.json`) ↔ Backend **Google Apps Script** (`code.gs`, `setup.gs`) ↔ Database **Google Sheets**.
- **Koneksi Data:** Dual-Mode di `index.html` (`google.script.run` saat di GAS, atau `fetch(GAS_WEBAPP_URL)` langsung dengan `Content-Type: text/plain;charset=utf-8` saat di Vercel — tanpa folder `/api`, tanpa API Key, tanpa Environment Variable Vercel).
- **Routing:** Client-Side 5 Halaman Terpisah (`beranda`, `transaksi`, `kalkulator`, `tabungan`, `cicilan`) + In-Memory Cache + Server-Side Search/Filter/Pagination.
- **Viewport:** Responsif Penuh (Mobile Fixed Bottom Nav + Desktop Left Sidebar).

## Skema Kolom Database Terkini (0-Based Index Mapping)
- **Sheet `Transaksi`:** `ID:0, TANGGAL:1, JENIS:2, KATEGORI:3, NOMINAL:4, CATATAN:5, REF_ID:6, DIBUAT_PADA:7`
- **Sheet `Tabungan`:** `ID:0, NAMA:1, JENIS:2, TARGET:3, TERKUMPUL:4, CATATAN:5, DIBUAT_PADA:6`
- **Sheet `Cicilan`:** `ID:0, NAMA:1, TOTAL_HARGA:2, DP:3, TENOR:4, CICILAN_PER_BULAN:5, TERBAYAR_BULAN:6, TOTAL_TERBAYAR:7, JATUH_TEMPO:8, STATUS:9, DIBUAT_PADA:10`
- **Sheet `Kategori`:** `ID:0, NAMA:1, JENIS:2, IKON:3`

## Logika Bisnis & Formula Hitung Aktif
- **Saldo Utama:** `SUM(Transaksi.Pemasukan) - SUM(Transaksi.Pengeluaran)`
- **Setor Tabungan/Dana Darurat:** `Tabungan.Terkumpul += Nominal` + Auto-insert `Transaksi` (`Pengeluaran`, `RefId = TAB-...`)
- **Tarik Tabungan/Dana Darurat:** `Tabungan.Terkumpul -= Nominal` + Auto-insert `Transaksi` (`Pemasukan`, `RefId = TAB-...`)
- **Progress Tabungan:** `Math.min(100, Math.round((Terkumpul / Target) * 100))`
- **Cicilan Per Bulan:** `Math.round((TotalHarga - DP) / Tenor)`
- **Bayar Cicilan (Nominal Fleksibel):** Mendukung 3 pilihan (`1x Angsuran`, `Lunasi Sisa`, atau `Nominal Bebas` dengan validasi `0 < NominalBayar <= SisaBayar`), pilih tanggal bayar, serta opsi `majukanJatuhTempo` (+1 bulan). Auto-insert `Transaksi` (`Pengeluaran`, kategori `Cicilan`, `RefId = CIC-...`) + `TerbayarBulan += 1` + `TotalTerbayar += NominalBayar` + `Status = (TotalTerbayar >= PokokPinjaman ? 'LUNAS' : 'AKTIF')`.
- **Progress Cicilan:** `PokokPinjaman > 0 ? Math.min(100, Math.round((TotalTerbayar / PokokPinjaman) * 100)) : 100` (berbasis Rupiah riil, anti-LUNAS prematur).

## Log Pembaruan Resmi
- **v1.2.2 (2026-12-16):** Penghapusan total folder `/api` (`api/gas.js`), koneksi langsung dari `index.html` ke URL Web App Google Apps Script (CORS-safe `text/plain`, tanpa API Key & tanpa Environment Variable Vercel), serta perbaikan bug `ReferenceError: isEdit` di `openMutasiTabunganModal` dan `openConfirmModal`.
- **v1.2.1 (2026-12-16):** Penghapusan kewajiban `DOMPETKU_API_KEY` di `code.gs`.
- **v1.2.0 (2026-12-16):** Persiapan deploy **Vercel** dengan arsitektur Hybrid PWA + Serverless Proxy (`api/gas.js`, `vercel.json`, `manifest.json`, `icon.svg`, `.gitignore`), endpoint JSON `doPost(e)` di `code.gs`, serta Dual-Mode `runServer()` di `index.html`.
- **v1.1.0 (2026-12-16):** Penambahan pilihan nominal pembayaran cicilan (`1x Angsuran`, `Lunasi Sisa`, `Nominal Bebas`) beserta input tanggal bayar, opsi majukan jatuh tempo, pratinjau sisa & progres langsung, validasi anti-kelebihan bayar, serta pembaruan rumus Progress % & status `LUNAS` berbasis Rupiah (`TotalTerbayar / PokokPinjaman`).
- **v1.0.0 (2026-12-16):** Implementasi penuh DompetKu (Monolith 3 file: `setup.gs`, `code.gs`, `index.html`) — 5 halaman terpisah (`Beranda`, `Transaksi`, `Kalkulator`, `Tabungan & Dana Darurat`, `Cicilan`), tema Dark Ungu responsif HP + Laptop, Safe Migration, Index-Based Mapping, LockService MAX+1 ID, server-side search/filter/pagination, export CSV, dan sinkronisasi penuh Saldo/Tabungan/Cicilan.
