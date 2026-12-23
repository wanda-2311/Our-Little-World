/* Halaman Request Custom Cake (Estimasi Harga Dasar Real-Time + Penyesuaian Harga Admin) */

import { icon } from './icons.js';
import { esc, formatRupiah, formatWaLink, showToast, compressImageFile } from './utils.js';
import { state, getStoreInfo } from './store.js';
import { apiRequest, isApiConfigured } from './api.js';

export function renderCustomCakePage(container, navigate) {
  var store = getStoreInfo();
  var refs = state.customRefs || { Ukuran: [], Rasa: [], Isian: [] };
  var zones = state.zones || [];

  var html = '';
  html += '<div class="page-hero-bar"><div class="container">';
  html += '<div class="eyebrow">CUSTOM HOMEMADE CAKE</div>';
  html += '<h1 class="page-title">Request Custom Cake</h1>';
  html += '<p class="page-sub">Rancang kue ulang tahun, lamaran, atau acara spesial sesuai selera Anda. Estimasi harga dasar tampil otomatis, dan admin akan mengonfirmasi harga final bila desain membutuhkan dekorasi khusus.</p>';
  html += '</div></div>';

  if (!isApiConfigured()) {
    html += '<div class="container"><div class="empty-state">' + icon('sparkles', 36) + '<h3>Backend Belum Terhubung</h3><p>Isi URL Web App Google Apps Script di <code>public/config.js</code> untuk memuat pilihan ukuran, rasa, dan harga dasar custom cake dari Google Sheets.</p></div></div>';
    container.innerHTML = html;
    return;
  }

  var formState = {
    metodePengiriman: 'Pick Up',
    zonaId: zones.length > 0 ? zones[0].id : '',
    metodeBayar: 'QRIS',
    fotoReferensiBase64: ''
  };

  function buildRefOptions(list) {
    if (!list || list.length === 0) return '<option value="">Belum ada pilihan di database</option>';
    var out = '';
    for (var i = 0; i < list.length; i++) {
      var extra = Number(list[i].harga) > 0 ? (' (+' + formatRupiah(list[i].harga) + ')') : ' (Termasuk)';
      if (list[i].tipe === 'Ukuran') extra = ' (' + formatRupiah(list[i].harga) + ')';
      out += '<option value="' + esc(list[i].nama) + '" data-price="' + (Number(list[i].harga) || 0) + '">' + esc(list[i].nama + extra) + '</option>';
    }
    return out;
  }

  var zoneOptions = '';
  for (var z = 0; z < zones.length; z++) {
    zoneOptions += '<option value="' + esc(zones[z].id) + '" data-price="' + (Number(zones[z].tarif) || 0) + '">' + esc(zones[z].nama) + ' — ' + esc(formatRupiah(zones[z].tarif)) + '</option>';
  }

  html += '<div class="container">';
  html += '<div id="custom-success-slot"></div>';
  html += '<form class="two-col-layout" id="custom-cake-form">';

  // KIRI: SPESIFIKASI KUE
  html += '<div style="display:flex;flex-direction:column;gap:20px;">';

  html += '<div class="card">';
  html += '<h2 class="card-title">1. Spesifikasi Kue Impian</h2>';
  html += '<div class="form-grid">';
  html += '<div class="form-group full"><label class="form-label" for="cst-ukuran">Ukuran / Diameter Kue *</label><select id="cst-ukuran" class="form-select" required>' + buildRefOptions(refs.Ukuran) + '</select></div>';
  html += '<div class="form-group full"><label class="form-label" for="cst-rasa">Rasa Base Cake *</label><select id="cst-rasa" class="form-select" required>' + buildRefOptions(refs.Rasa) + '</select></div>';
  html += '<div class="form-group full"><label class="form-label" for="cst-tema">Tema Warna, Tulisan di Kue &amp; Detail Dekorasi *</label><textarea id="cst-tema" class="form-textarea" placeholder="Contoh: Tema pink coquette pakai pita, tulisan di kue: Happy 21st Alya, warna dominan pastel pink & putih." required></textarea></div>';
  html += '<div class="form-group full">';
  html += '<label class="form-label" for="cst-foto">Upload Foto Referensi Desain (Opsional)</label>';
  html += '<label class="upload-drop" for="cst-foto">' + icon('upload', 22) + '<span style="font-size:13px;font-weight:600;">Pilih contoh foto kue yang diinginkan</span><span class="form-hint">JPG/PNG/WebP — otomatis dikompres &amp; disimpan ke Google Drive</span></label>';
  html += '<input type="file" id="cst-foto" accept="image/*" class="sr-only">';
  html += '<img id="cst-foto-preview" class="upload-preview hidden" alt="Preview Referensi Desain">';
  html += '</div>';
  html += '</div>';
  html += '</div>';

  html += '<div class="card">';
  html += '<h2 class="card-title">2. Data Pemesan &amp; Jadwal</h2>';
  html += '<div class="form-grid">';
  html += '<div class="form-group"><label class="form-label" for="cst-nama">Nama Lengkap *</label><input type="text" id="cst-nama" class="form-input" placeholder="Nama pemesan" required></div>';
  html += '<div class="form-group"><label class="form-label" for="cst-wa">Nomor WhatsApp Aktif *</label><input type="tel" id="cst-wa" class="form-input" placeholder="08xxxxxxxxxx" required></div>';
  html += '<div class="form-group"><label class="form-label" for="cst-tgl">Tanggal Dibutuhkan *</label><input type="date" id="cst-tgl" class="form-input" required></div>';
  html += '<div class="form-group"><label class="form-label" for="cst-jam">Jam Ambil / Kirim *</label><input type="time" id="cst-jam" class="form-input" value="10:00" required></div>';
  html += '</div>';

  html += '<div class="form-group"><label class="form-label">Pengambilan / Pengiriman</label>';
  html += '<div class="segment-group">';
  html += '<button type="button" class="segment-option active" data-cship="Pick Up">' + icon('store', 20) + '<div><div class="segment-title">Pick Up</div><div class="segment-sub">Ambil di toko</div></div></button>';
  html += '<button type="button" class="segment-option" data-cship="Delivery">' + icon('truck', 20) + '<div><div class="segment-title">Delivery</div><div class="segment-sub">Kirim sesuai zona</div></div></button>';
  html += '</div></div>';

  html += '<div id="cst-delivery-wrap" class="hidden">';
  html += '<div class="form-group"><label class="form-label" for="cst-zona">Zona Pengiriman *</label><select id="cst-zona" class="form-select">' + zoneOptions + '</select></div>';
  html += '<div class="form-group"><label class="form-label" for="cst-alamat">Alamat Lengkap Pengiriman *</label><textarea id="cst-alamat" class="form-textarea" placeholder="Alamat lengkap beserta patokan..."></textarea></div>';
  html += '</div>';

  html += '<div class="form-group" style="margin-bottom:0;"><label class="form-label">Rencana Metode Pembayaran</label>';
  html += '<div class="segment-group">';
  html += '<button type="button" class="segment-option active" data-cpay="QRIS">' + icon('qr', 20) + '<div><div class="segment-title">QRIS</div><div class="segment-sub">Bayar setelah harga final dikonfirmasi</div></div></button>';
  html += '<button type="button" class="segment-option" data-cpay="COD">' + icon('cash', 20) + '<div><div class="segment-title">COD</div><div class="segment-sub">Bayar tunai saat ambil / kirim</div></div></button>';
  html += '</div></div>';
  html += '</div>';

  html += '</div>';

  // KANAN: ESTIMASI HARGA DASAR REAL-TIME
  html += '<div class="card sticky-card">';
  html += '<h2 class="card-title">Estimasi Harga Dasar</h2>';
  html += '<div class="summary-row"><span>Ukuran Kue</span><span id="est-ukuran">Rp 0</span></div>';
  html += '<div class="summary-row"><span>Rasa Base Cake</span><span id="est-rasa">Rp 0</span></div>';
  html += '<div class="summary-row"><span>Ongkir Delivery</span><span id="est-ongkir">Rp 0</span></div>';
  html += '<div class="summary-row total"><span>Estimasi Dasar</span><span id="est-total" style="color:var(--pink-600);">Rp 0</span></div>';
  html += '<div class="notice-box" style="margin:14px 0;"><strong>Catatan Penentuan Harga:</strong> Angka di atas adalah estimasi dasar berdasarkan ukuran &amp; rasa. Admin Cila Cakeland akan meninjau desain Anda dan mengonfirmasi <strong>Harga Final</strong> via WhatsApp sebelum kue diproses.</div>';
  html += '<button type="submit" class="btn btn-pink btn-block" id="btn-submit-custom">' + icon('sparkles', 17) + ' Kirim Request Custom Cake</button>';
  html += '</div>';

  html += '</form>';
  html += '</div>';

  container.innerHTML = html;

  // Set tanggal minimal besok (H+1 disarankan)
  var tmrw = new Date(Date.now() + 86400000);
  var tStr = tmrw.getFullYear() + '-' + String(tmrw.getMonth() + 1).padStart(2, '0') + '-' + String(tmrw.getDate()).padStart(2, '0');
  document.getElementById('cst-tgl').value = tStr;

  function getSelectedPrice(selectId) {
    var sel = document.getElementById(selectId);
    if (!sel || sel.selectedIndex < 0) return 0;
    var opt = sel.options[sel.selectedIndex];
    return Number(opt.getAttribute('data-price')) || 0;
  }

  function recalcEstimate() {
    var pUk = getSelectedPrice('cst-ukuran');
    var pRa = getSelectedPrice('cst-rasa');
    var pOn = formState.metodePengiriman === 'Delivery' ? getSelectedPrice('cst-zona') : 0;
    var total = pUk + pRa + pOn;

    document.getElementById('est-ukuran').textContent = formatRupiah(pUk);
    document.getElementById('est-rasa').textContent = formatRupiah(pRa);
    document.getElementById('est-ongkir').textContent = formatRupiah(pOn);
    document.getElementById('est-total').textContent = formatRupiah(total);
  }

  recalcEstimate();

  ['cst-ukuran', 'cst-rasa', 'cst-zona'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('change', function (ev) {
      if (id === 'cst-zona') formState.zonaId = ev.target.value;
      recalcEstimate();
    });
  });

  var shipBtns = container.querySelectorAll('[data-cship]');
  for (var s = 0; s < shipBtns.length; s++) {
    shipBtns[s].addEventListener('click', function (ev) {
      formState.metodePengiriman = ev.currentTarget.getAttribute('data-cship');
      for (var k = 0; k < shipBtns.length; k++) {
        shipBtns[k].classList.toggle('active', shipBtns[k].getAttribute('data-cship') === formState.metodePengiriman);
      }
      document.getElementById('cst-delivery-wrap').classList.toggle('hidden', formState.metodePengiriman !== 'Delivery');
      recalcEstimate();
    });
  }

  var payBtns = container.querySelectorAll('[data-cpay]');
  for (var p = 0; p < payBtns.length; p++) {
    payBtns[p].addEventListener('click', function (ev) {
      formState.metodeBayar = ev.currentTarget.getAttribute('data-cpay');
      for (var k = 0; k < payBtns.length; k++) {
        payBtns[k].classList.toggle('active', payBtns[k].getAttribute('data-cpay') === formState.metodeBayar);
      }
    });
  }

  document.getElementById('cst-foto').addEventListener('change', async function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    try {
      showToast('Mengompres foto referensi desain...', '');
      formState.fotoReferensiBase64 = await compressImageFile(file, 1000, 0.78);
      var prev = document.getElementById('cst-foto-preview');
      prev.src = formState.fotoReferensiBase64;
      prev.classList.remove('hidden');
      showToast('Foto referensi siap dikirim.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('custom-cake-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var alamat = document.getElementById('cst-alamat').value.trim();
    if (formState.metodePengiriman === 'Delivery' && (!formState.zonaId || !alamat)) {
      showToast('Lengkapi zona dan alamat pengiriman terlebih dahulu.', 'error');
      return;
    }

    var btn = document.getElementById('btn-submit-custom');
    btn.disabled = true;
    btn.textContent = 'Mengirim request...';

    try {
      var res = await apiRequest('createCustomOrder', {
        namaPelanggan: document.getElementById('cst-nama').value.trim(),
        noWA: document.getElementById('cst-wa').value.trim(),
        ukuranKue: document.getElementById('cst-ukuran').value,
        rasaBase: document.getElementById('cst-rasa').value,
        isianKrim: '-',
        temaTulisan: document.getElementById('cst-tema').value.trim(),
        jadwalDibutuhkan: document.getElementById('cst-tgl').value + ' ' + document.getElementById('cst-jam').value,
        metodePengiriman: formState.metodePengiriman,
        zonaId: formState.zonaId,
        alamatPengiriman: alamat,
        metodeBayar: formState.metodeBayar,
        fotoReferensiBase64: formState.fotoReferensiBase64
      });

      showToast('Request Custom Cake berhasil dikirim!', 'success');

      var waLines = [
        'Halo *' + store.namaToko + '*, saya baru saja mengirim *Request Custom Cake*:',
        'ID Request: ' + res.customId,
        'Nama: ' + res.namaPelanggan,
        'Ukuran: ' + res.ukuranKue,
        'Rasa Base: ' + res.rasaBase,
        'Tema/Tulisan: ' + res.temaTulisan,
        'Jadwal: ' + res.jadwalDibutuhkan + ' (' + res.metodePengiriman + ')',
        'Estimasi Dasar: ' + formatRupiah(res.estimasiHargaDasar),
        'Mohon info penawaran harga finalnya ya, terima kasih!'
      ];

      var successSlot = document.getElementById('custom-success-slot');
      var sHtml = '<div class="card" style="margin-bottom:24px;border:2px solid var(--pink-500);background:var(--white);">';
      sHtml += '<span class="badge badge-success" style="margin-bottom:10px;">Request Diterima</span>';
      sHtml += '<h2 class="card-title" style="margin-bottom:6px;">Nomor Request Anda: <span class="cell-mono">' + esc(res.customId) + '</span></h2>';
      sHtml += '<p class="section-text" style="margin-bottom:14px;">Estimasi harga dasar: <strong>' + esc(formatRupiah(res.estimasiHargaDasar)) + '</strong>. Silakan klik tombol WhatsApp di bawah agar admin segera meninjau desain dan mengonfirmasi harga finalnya.</p>';
      sHtml += '<div style="display:flex;gap:10px;flex-wrap:wrap;">';
      sHtml += '<a class="btn-wa-receipt" target="_blank" rel="noopener" href="' + esc(formatWaLink(store.noWA, waLines.join('\n'))) + '">' + icon('whatsapp', 18) + ' Konfirmasi ke WA Cila Cakeland</a>';
      sHtml += '<button type="button" class="btn btn-cocoa btn-sm" id="btn-track-after-custom">' + icon('search', 15) + ' Pantau di Lacak Pesanan</button>';
      sHtml += '</div>';
      sHtml += '</div>';

      successSlot.innerHTML = sHtml;
      document.getElementById('custom-cake-form').classList.add('hidden');
      document.getElementById('btn-track-after-custom').addEventListener('click', function () {
        navigate('track', { query: res.customId });
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.innerHTML = icon('sparkles', 17) + ' Kirim Request Custom Cake';
    }
  });
}
