/**
 * Konfigurasi Endpoint Backend Google Apps Script (Cila Cakeland)
 *
 * Cara isi:
 * 1. Deploy file backend/code.gs di Google Apps Script sebagai Web App
 *    (Execute as: Me | Who has access: Anyone).
 * 2. Salin URL Web App yang berakhiran "/exec" dan tempel di GAS_API_URL di bawah ini.
 * 3. Simpan lalu push ke GitHub agar Vercel otomatis memperbarui aplikasi Anda.
 */
window.CILA_CONFIG = {
  GAS_API_URL: 'https://script.google.com/macros/s/AKfycbxO9JNhKZrA2X2GJBjjdK9uM_WWn8Bk839aJtPaKBC8aPpuWoq09WRhZw8N9PCm8CSk/exec',
  STORE_NAME: 'Cila Cakeland',
  STORE_TAGLINE: 'Delicious homemade cake',
  DEFAULT_WA: '089607172329',
  DEFAULT_IG: '@Cila_Cakeland',
  LOGO_PATH: '/assets/logo.jpg',
  HERO_IMAGE: '/assets/hero-cake.svg',
  ABOUT_IMAGE: '/assets/about-cake.svg',
  PLACEHOLDER_IMAGE: '/assets/cake-placeholder.svg'
};
