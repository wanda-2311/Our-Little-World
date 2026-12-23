# Cila Cakeland — PWA Toko Kue Homemade

Aplikasi **Progressive Web App (PWA)** untuk **Cila Cakeland** (*Delicious homemade cake*) dengan Frontend yang siap deploy ke **Vercel via GitHub**, Backend **Google Apps Script**, serta Database **Google Sheets** & penyimpanan foto otomatis ke **Google Drive**.

---

## Panduan Pemasangan & Deploy (Langkah demi Langkah)

### Langkah 1 — Siapkan Google Sheets & Backend Google Apps Script
1. Buat Google Sheets baru di Google Drive (misal beri nama: **Database Cila Cakeland**).
2. Buka menu **Extensions → Apps Script**.
3. Di editor Apps Script, buat 3 file berikut (salin dari folder `backend/` di repositori ini):
   - `code.gs` (timpa isi bawaan `Code.gs` dengan isi [backend/code.gs](backend/code.gs))
   - `setup.gs` (klik tanda `+` → Script → beri nama `setup`, tempel isi [backend/setup.gs](backend/setup.gs))
   - `index.html` (klik tanda `+` → HTML → beri nama `index`, tempel isi [backend/index.html](backend/index.html))
4. Simpan semua file (`Ctrl + S`).
5. Pilih fungsi **`setupDatabase`** di dropdown atas editor Apps Script, lalu klik **Run**.
   - Saat diminta izin (*Authorization Required*), klik **Review Permissions → pilih akun Google Anda → Advanced → Go to ... (unsafe) → Allow**.
   - Script otomatis membuat 7 tab sheet (`Produk`, `Pesanan`, `CustomCake`, `ZonaOngkir`, `Testimoni`, `PengaturanToko`, `HargaCustomRef`), mengisi data awal, menyiapkan folder Google Drive **Cila Cakeland Assets**, dan menyetel akun Admin awal.

### Langkah 2 — Deploy Web App Google Apps Script
1. Di kanan atas editor Apps Script, klik **Deploy → New deployment**.
2. Pilih tipe **Web app** (ikon gerigi).
3. Atur konfigurasi wajib berikut:
   - **Execute as:** `Me` (akun Google Anda)
   - **Who has access:** `Anyone`
4. Klik **Deploy**, lalu **salin URL Web App** yang berakhiran `/exec`.

### Langkah 3 — Hubungkan URL Backend ke Frontend
1. Buka file [public/config.js](public/config.js).
2. Tempel URL `/exec` tadi ke dalam `GAS_API_URL`:
   ```js
   window.CILA_CONFIG = {
     GAS_API_URL: 'https://script.google.com/macros/s/AKfycb.../exec',
     ...
   };
   ```
3. Simpan perubahan.

### Langkah 4 — Push ke GitHub & Deploy ke Vercel
1. Inisialisasi Git dan push folder projek ini ke repositori GitHub Anda:
   ```bash
   git init
   git add .
   git commit -m "Initial release Cila Cakeland PWA"
   git branch -M main
   git remote add origin https://github.com/USERNAME/cila-cakeland.git
   git push -u origin main
   ```
2. Buka [vercel.com](https://vercel.com), login dengan GitHub, klik **Add New → Project**, pilih repositori **cila-cakeland**.
3. Biarkan pengaturan default (`vercel.json` sudah otomatis mengarahkan ke folder `public/`), lalu klik **Deploy**.
4. Dalam hitungan detik, PWA Cila Cakeland sudah aktif dan bisa di-install langsung ke layar utama HP!

### Langkah 5 — Login Admin & Upload QRIS Toko
1. Buka menu garis tiga (pojok kanan atas) → pilih **Panel Admin Toko** (atau buka `/#/admin`).
2. Login menggunakan akun awal:
   - **Username:** `admin`
   - **Password:** `cila2026`
3. Masuk ke tab **Pengaturan & Testimoni**:
   - **Segera ubah password admin** pada bagian *Keamanan Akun Admin*.
   - **Upload Gambar QRIS statis** Cila Cakeland dan lengkapi alamat *Pick Up* toko.
   - Mulai tambah/edit produk kue beserta fotonya pada tab **Produk**!
