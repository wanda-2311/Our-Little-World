/* Keranjang Drawer & Halaman Checkout (Custom per Produk + Tambahan Opsional + Pick Up/Delivery + COD/QRIS) */

import { icon } from './icons.js';
import { esc, formatRupiah, showToast, compressImageFile, getPlaceholderImg } from './utils.js';
import {
  state,
  updateCartQty,
  updateCartItemVariant,
  updateCartItemCustom,
  syncCartVariantsFromProducts,
  removeFromCart,
  clearCart,
  getCartSubtotal,
  getStoreInfo
} from './store.js';
import { apiRequest, apiCached, isApiConfigured, invalidateCache } from './api.js';
import { openReceiptModal } from './receipt.js';

export function openCartDrawer(navigate) {
  var root = document.getElementById('cart-drawer-root');
  if (!root) return;

  function renderDrawer() {
    var items = state.cart;
    var subtotal = getCartSubtotal();

    var bodyHtml = '';
    if (items.length === 0) {
      bodyHtml = '<div class="empty-state" style="border:none;">' + icon('cart', 36) + '<h3>Keranjang Masih Kosong</h3><p>Yuk pilih kue favorit Anda di halaman Menu terlebih dahulu.</p></div>';
    } else {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var itemKey = it.cartKey || (it.id + '::' + (it.ukuran || ''));
        var unitPrice = (Number(it.harga) || 0) + (Number(it.rasaHarga) || 0);
        bodyHtml += '<div class="cart-item">';
        bodyHtml += '<img src="' + esc(it.fotoUrl || getPlaceholderImg()) + '" alt="' + esc(it.nama) + '" class="cart-item-img" onerror="this.src=\'' + esc(getPlaceholderImg()) + '\'">';
        bodyHtml += '<div class="cart-item-info">';
        bodyHtml += '<div style="font-weight:700;font-size:14px;">' + esc(it.nama) + '</div>';
        if (it.ukuran) {
          bodyHtml += '<div style="font-size:12px;color:var(--cocoa-600);margin-top:1px;">Ukuran: <strong>' + esc(it.ukuran) + '</strong></div>';
        }
        if (it.rasa) {
          bodyHtml += '<div style="font-size:12px;color:var(--cocoa-600);">Rasa: ' + esc(it.rasa) + '</div>';
        }
        bodyHtml += '<div style="font-size:13px;color:var(--pink-600);font-weight:700;">' + esc(formatRupiah(unitPrice)) + '</div>';
        bodyHtml += '<div class="cart-qty-ctrl">';
        bodyHtml += '<button type="button" class="qty-btn" data-qty-minus="' + esc(itemKey) + '">' + icon('minus', 14) + '</button>';
        bodyHtml += '<span style="font-weight:700;min-width:22px;text-align:center;">' + it.qty + '</span>';
        bodyHtml += '<button type="button" class="qty-btn" data-qty-plus="' + esc(itemKey) + '">' + icon('plus', 14) + '</button>';
        bodyHtml += '<button type="button" class="qty-btn" style="margin-left:auto;color:var(--danger-text);" data-qty-del="' + esc(itemKey) + '" title="Hapus">' + icon('trash', 14) + '</button>';
        bodyHtml += '</div>';
        bodyHtml += '</div>';
        bodyHtml += '</div>';
      }
    }

    var html = '<div class="drawer-backdrop" id="cart-backdrop">';
    html += '<div class="drawer-panel" role="dialog" aria-modal="true" aria-label="Keranjang Belanja">';
    html += '<div class="drawer-head"><h3 style="font-family:var(--font-display);font-size:21px;">Keranjang Belanja</h3><button type="button" class="modal-close-btn" id="btn-close-cart">' + icon('close', 20) + '</button></div>';
    html += '<div class="drawer-body">' + bodyHtml + '</div>';
    if (items.length > 0) {
      html += '<div class="drawer-foot">';
      html += '<div class="summary-row" style="font-weight:700;color:var(--cocoa-900);font-size:16px;"><span>Subtotal</span><span>' + esc(formatRupiah(subtotal)) + '</span></div>';
      html += '<p class="form-hint" style="margin-bottom:12px;">Custom ukuran, rasa, tulisan, foto desain &amp; tambahan opsional (lilin/cokelat/kartu ucapan) tersedia di halaman Checkout.</p>';
      html += '<button type="button" class="btn btn-cocoa btn-block" id="btn-drawer-checkout">Lanjut ke Checkout ' + icon('arrowRight', 16) + '</button>';
      html += '</div>';
    }
    html += '</div></div>';

    root.innerHTML = html;

    var closeFn = function () { root.innerHTML = ''; };
    document.getElementById('btn-close-cart').addEventListener('click', closeFn);
    document.getElementById('cart-backdrop').addEventListener('click', function (ev) {
      if (ev.target.id === 'cart-backdrop') closeFn();
    });

    var minusBtns = root.querySelectorAll('[data-qty-minus]');
    for (var m = 0; m < minusBtns.length; m++) {
      minusBtns[m].addEventListener('click', function (ev) {
        updateCartQty(ev.currentTarget.getAttribute('data-qty-minus'), -1);
        renderDrawer();
      });
    }
    var plusBtns = root.querySelectorAll('[data-qty-plus]');
    for (var p = 0; p < plusBtns.length; p++) {
      plusBtns[p].addEventListener('click', function (ev) {
        updateCartQty(ev.currentTarget.getAttribute('data-qty-plus'), 1);
        renderDrawer();
      });
    }
    var delBtns = root.querySelectorAll('[data-qty-del]');
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener('click', function (ev) {
        removeFromCart(ev.currentTarget.getAttribute('data-qty-del'));
        renderDrawer();
      });
    }

    var chkBtn = document.getElementById('btn-drawer-checkout');
    if (chkBtn) {
      chkBtn.addEventListener('click', function () {
        closeFn();
        navigate('checkout');
      });
    }
  }

  renderDrawer();
}

export function renderCheckoutPage(container, navigate) {
  if (state.cart.length === 0) {
    container.innerHTML = '<div class="container" style="padding:48px 20px;max-width:620px;"><div class="empty-state">' + icon('cart', 40) + '<h3>Keranjang Belanja Kosong</h3><p style="margin-bottom:18px;">Pilih kue terlebih dahulu di Katalog Menu — setiap kue bisa Anda custom ukuran, rasa, tulisan, hingga aksesoris di halaman Checkout.</p><button type="button" class="btn btn-cocoa" id="chk-back-menu">Lihat Katalog Menu</button></div></div>';
    document.getElementById('chk-back-menu').addEventListener('click', function () { navigate('menu'); });
    return;
  }

  var store = getStoreInfo();
  var zones = state.zones || [];
  var formState = {
    metodePengiriman: 'Pick Up',
    zonaId: zones.length > 0 ? zones[0].id : '',
    metodeBayar: 'COD',
    buktiBayarBase64: '',
    selectedAddons: {} // { addonId: { id, nama, harga, catatan } }
  };

  function getSelectedZone() {
    if (formState.metodePengiriman !== 'Delivery') return null;
    for (var i = 0; i < zones.length; i++) {
      if (zones[i].id === formState.zonaId) return zones[i];
    }
    return null;
  }

  function getSelectedAddonsList() {
    var keys = Object.keys(formState.selectedAddons);
    var out = [];
    for (var i = 0; i < keys.length; i++) {
      out.push(formState.selectedAddons[keys[i]]);
    }
    return out;
  }

  function getAddonsSubtotal() {
    var list = getSelectedAddonsList();
    var sum = 0;
    for (var i = 0; i < list.length; i++) {
      sum += Number(list[i].harga) || 0;
    }
    return sum;
  }

  var zoneOptions = '';
  for (var z = 0; z < zones.length; z++) {
    zoneOptions += '<option value="' + esc(zones[z].id) + '">' + esc(zones[z].nama) + ' — ' + esc(formatRupiah(zones[z].tarif)) + ' (' + esc(zones[z].estimasi) + ')</option>';
  }

  var html = '';
  html += '<div class="page-hero-bar"><div class="container">';
  html += '<h1 class="page-title">Checkout &amp; Custom Pesanan</h1>';
  html += '<p class="page-sub">Atur ukuran, rasa, tulisan/foto custom tiap kue, pilih tambahan opsional, lalu pilih Pick Up / Delivery &amp; COD / QRIS.</p>';
  html += '</div></div>';

  html += '<div class="container">';
  html += '<form class="two-col-layout" id="checkout-form">';

  // KOLOM KIRI: FORMULIR
  html += '<div style="display:flex;flex-direction:column;gap:20px;">';

  // 1. Pesanan & Custom Per Produk
  html += '<div class="card">';
  html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px;">';
  html += '<h2 class="card-title" style="margin:0;">1. Pesanan &amp; Custom Kue</h2>';
  html += '<button type="button" class="mini-btn" id="chk-btn-refresh-sizes">' + icon('refresh', 13) + ' Segarkan Opsi</button>';
  html += '</div>';
  html += '<p class="form-hint" style="margin-bottom:14px;">Setiap kue bisa Anda custom ukuran, rasa, tulisan/tema, dan foto referensi desain.</p>';
  html += '<div id="chk-size-notice"></div>';
  html += '<div id="chk-editable-items"></div>';
  html += '</div>';

  // 2. Tambahan Opsional (Lilin Custom, Cokelat, Kartu Ucapan, dll.)
  html += '<div class="card">';
  html += '<h2 class="card-title">2. Tambahan Opsional</h2>';
  html += '<p class="form-hint" style="margin-top:-8px;margin-bottom:14px;">Centang jika ingin menambahkan lilin custom, cokelat, kartu ucapan, atau perlengkapan lainnya.</p>';
  html += '<div id="chk-addons-slot"></div>';
  html += '</div>';

  // 3. Data Pemesan
  html += '<div class="card">';
  html += '<h2 class="card-title">3. Data Pemesan</h2>';
  html += '<div class="form-grid">';
  html += '<div class="form-group"><label class="form-label" for="chk-nama">Nama Lengkap *</label><input type="text" id="chk-nama" class="form-input" placeholder="Nama penerima pesanan" required></div>';
  html += '<div class="form-group"><label class="form-label" for="chk-wa">Nomor WhatsApp *</label><input type="tel" id="chk-wa" class="form-input" placeholder="08xxxxxxxxxx" required></div>';
  html += '<div class="form-group"><label class="form-label" for="chk-tgl">Tanggal Ambil / Kirim *</label><input type="date" id="chk-tgl" class="form-input" required></div>';
  html += '<div class="form-group"><label class="form-label" for="chk-jam">Jam Diinginkan *</label><input type="time" id="chk-jam" class="form-input" value="14:00" required></div>';
  html += '<div class="form-group full"><label class="form-label" for="chk-catatan">Catatan Tambahan Pesanan (Opsional)</label><textarea id="chk-catatan" class="form-textarea" placeholder="Contoh: Tanpa kacang, kirim sebelum jam 2 siang, dll."></textarea></div>';
  html += '</div>';
  html += '</div>';

  // 4. Pengiriman (Pick Up / Delivery)
  html += '<div class="card">';
  html += '<h2 class="card-title">4. Metode Pengambilan / Pengiriman</h2>';
  html += '<div class="segment-group" style="margin-bottom:16px;">';
  html += '<button type="button" class="segment-option active" data-ship="Pick Up">' + icon('store', 22) + '<div><div class="segment-title">Pick Up di Toko</div><div class="segment-sub">Ambil sendiri • Ongkir Rp 0</div></div></button>';
  html += '<button type="button" class="segment-option" data-ship="Delivery">' + icon('truck', 22) + '<div><div class="segment-title">Delivery Kurir</div><div class="segment-sub">Antar ke alamat • Tarif per zona</div></div></button>';
  html += '</div>';

  html += '<div id="chk-pickup-info" class="notice-box"><strong>Alamat Pick Up:</strong> ' + esc(store.alamatToko) + '<br><strong>Jam Operasional:</strong> ' + esc(store.jamOperasional) + '</div>';

  html += '<div id="chk-delivery-fields" class="hidden">';
  html += '<div class="form-group"><label class="form-label" for="chk-zona">Pilih Zona / Wilayah Pengiriman *</label>';
  html += '<select id="chk-zona" class="form-select">' + (zoneOptions || '<option value="">Belum ada zona aktif</option>') + '</select></div>';
  html += '<div class="form-group"><label class="form-label" for="chk-alamat">Alamat Lengkap &amp; Patokan *</label><textarea id="chk-alamat" class="form-textarea" placeholder="Nama jalan, nomor rumah, RT/RW, patokan terdekat..."></textarea></div>';
  html += '</div>';
  html += '</div>';

  // 5. Pembayaran (COD / QRIS)
  html += '<div class="card">';
  html += '<h2 class="card-title">5. Metode Pembayaran</h2>';
  html += '<div class="segment-group">';
  html += '<button type="button" class="segment-option active" data-pay="COD">' + icon('cash', 22) + '<div><div class="segment-title">COD (Bayar di Tempat)</div><div class="segment-sub">Tunai saat ambil / terima kue</div></div></button>';
  html += '<button type="button" class="segment-option" data-pay="QRIS">' + icon('qr', 22) + '<div><div class="segment-title">QRIS Instan</div><div class="segment-sub">Scan QRIS &amp; upload bukti transfer</div></div></button>';
  html += '</div>';

  html += '<div id="chk-qris-section" class="qris-panel hidden">';
  html += '<div style="font-weight:800;font-size:15px;color:var(--cocoa-900);">Scan QRIS ' + esc(store.namaToko) + '</div>';
  html += '<div style="font-size:13px;color:var(--cocoa-600);margin-top:2px;">Total yang harus ditransfer: <strong id="chk-qris-amount" style="color:var(--pink-600);"></strong></div>';
  if (store.qrisImageUrl) {
    html += '<img src="' + esc(store.qrisImageUrl) + '" alt="QRIS Cila Cakeland" class="qris-img">';
    html += '<div><a href="' + esc(store.qrisImageUrl) + '" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="margin-bottom:14px;">' + icon('download', 15) + ' Buka Gambar QRIS</a></div>';
  } else {
    html += '<div class="notice-box" style="margin:12px 0;">Gambar QRIS belum diunggah di Pengaturan Admin. Hubungi WA <strong>' + esc(store.noWA) + '</strong> untuk meminta kode QRIS.</div>';
  }
  html += '<div class="form-group" style="text-align:left;margin-top:10px;margin-bottom:0;">';
  html += '<label class="form-label">Upload Bukti Transfer QRIS *</label>';
  html += '<label class="upload-drop" style="position:relative;">' + icon('upload', 22) + '<span style="font-size:13px;font-weight:600;">Klik untuk pilih screenshot bukti bayar</span><span class="form-hint">Otomatis dikompres ringan &amp; aman</span><input type="file" id="chk-bukti-file" accept="image/*" style="position:absolute;inset:0;opacity:0;cursor:pointer;"></label>';
  html += '<img id="chk-bukti-preview" class="upload-preview hidden" alt="Preview Bukti QRIS">';
  html += '</div>';
  html += '</div>';
  html += '</div>';

  html += '</div>';

  // KOLOM KANAN: RINGKASAN PESANAN
  html += '<div class="card sticky-card">';
  html += '<h2 class="card-title">Ringkasan Pesanan</h2>';
  html += '<div id="chk-items-list" style="margin-bottom:12px;"></div>';
  html += '<div class="summary-row"><span>Subtotal</span><span id="chk-subtotal"></span></div>';
  html += '<div class="summary-row"><span>Ongkir Delivery</span><span id="chk-ongkir">Rp 0</span></div>';
  html += '<div class="summary-row total"><span>Total Bayar</span><span id="chk-total"></span></div>';
  html += '<button type="submit" class="btn btn-cocoa btn-block" id="btn-submit-order" style="margin-top:16px;">Buat Pesanan &amp; Terbitkan Struk ' + icon('receipt', 17) + '</button>';
  html += '<p class="form-hint" style="text-align:center;margin-top:10px;">Struk Transaksi digital akan langsung muncul setelah pesanan berhasil disimpan.</p>';
  html += '</div>';

  html += '</form>';
  html += '</div>';

  container.innerHTML = html;

  var today = new Date();
  document.getElementById('chk-tgl').value = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');

  var sizeSyncState = { loading: false };

  function getMasterSizes() {
    var list = (state.customRefs && Array.isArray(state.customRefs.UkuranProduk)) ? state.customRefs.UkuranProduk : [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      out.push({ ukuran: list[i].nama, harga: Number(list[i].harga) || 0 });
    }
    return out;
  }

  function getMasterRasa() {
    return (state.customRefs && Array.isArray(state.customRefs.Rasa)) ? state.customRefs.Rasa : [];
  }

  function getMasterAddons() {
    return (state.customRefs && Array.isArray(state.customRefs.TambahanOpsional)) ? state.customRefs.TambahanOpsional : [];
  }

  function renderAddonsSlot() {
    var slot = document.getElementById('chk-addons-slot');
    if (!slot) return;
    var addons = getMasterAddons();
    if (addons.length === 0) {
      slot.innerHTML = '<div class="form-hint">' + (sizeSyncState.loading ? 'Memuat pilihan tambahan opsional...' : 'Belum ada pilihan tambahan opsional yang diaktifkan Admin.') + '</div>';
      return;
    }

    var ah = '<div class="addon-grid">';
    for (var i = 0; i < addons.length; i++) {
      var ad = addons[i];
      var checked = Boolean(formState.selectedAddons[ad.id]);
      var noteVal = checked ? (formState.selectedAddons[ad.id].catatan || '') : '';
      var priceTxt = Number(ad.harga) > 0 ? ('+' + formatRupiah(ad.harga)) : 'Gratis';
      ah += '<div class="addon-card' + (checked ? ' selected' : '') + '" data-addon-wrap="' + esc(ad.id) + '">';
      ah += '<input type="checkbox" class="chk-addon-cb" data-addon-id="' + esc(ad.id) + '"' + (checked ? ' checked' : '') + '>';
      ah += '<div style="flex:1;min-width:0;">';
      ah += '<div class="addon-name">' + esc(ad.nama) + '</div>';
      ah += '<div class="addon-price">' + esc(priceTxt) + '</div>';
      if (checked) {
        ah += '<input type="text" class="form-input chk-addon-note" data-addon-id="' + esc(ad.id) + '" value="' + esc(noteVal) + '" placeholder="Catatan (mis. angka lilin / isi kartu ucapan)" style="margin-top:8px;padding:7px 10px;font-size:12px;">';
      }
      ah += '</div></div>';
    }
    ah += '</div>';
    slot.innerHTML = ah;

    var cbs = slot.querySelectorAll('.chk-addon-cb');
    for (var c = 0; c < cbs.length; c++) {
      cbs[c].addEventListener('change', function (ev) {
        var aid = ev.currentTarget.getAttribute('data-addon-id');
        if (ev.currentTarget.checked) {
          for (var j = 0; j < addons.length; j++) {
            if (addons[j].id === aid) {
              formState.selectedAddons[aid] = { id: addons[j].id, nama: addons[j].nama, harga: Number(addons[j].harga) || 0, catatan: '' };
              break;
            }
          }
        } else {
          delete formState.selectedAddons[aid];
        }
        renderAddonsSlot();
        renderSummary();
      });
    }

    var noteInputs = slot.querySelectorAll('.chk-addon-note');
    for (var n = 0; n < noteInputs.length; n++) {
      noteInputs[n].addEventListener('input', function (ev) {
        var aid = ev.currentTarget.getAttribute('data-addon-id');
        if (formState.selectedAddons[aid]) {
          formState.selectedAddons[aid].catatan = ev.currentTarget.value;
        }
      });
    }
  }

  function renderEditableItems() {
    var slot = document.getElementById('chk-editable-items');
    if (!slot) return;
    if (state.cart.length === 0) {
      renderCheckoutPage(container, navigate);
      return;
    }

    var masterSizes = getMasterSizes();
    var rasaList = getMasterRasa();
    var ih = '';

    for (var i = 0; i < state.cart.length; i++) {
      var it = state.cart[i];
      var key = it.cartKey || (it.id + '::' + (it.ukuran || ''));
      var ownVars = Array.isArray(it.varianUkuran) ? it.varianUkuran : [];
      var useOwn = ownVars.length > 0;
      var sizeList = useOwn ? ownVars : masterSizes;
      var basePrice = it.hargaDasar !== undefined ? Number(it.hargaDasar) : Number(it.harga);
      var unitTotal = (Number(it.harga) || 0) + (Number(it.rasaHarga) || 0);

      ih += '<div class="cart-item" style="align-items:flex-start;">';
      ih += '<img src="' + esc(it.fotoUrl || getPlaceholderImg()) + '" alt="' + esc(it.nama) + '" class="cart-item-img" onerror="this.src=\'' + esc(getPlaceholderImg()) + '\'">';
      ih += '<div class="cart-item-info">';
      ih += '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">';
      ih += '<div style="font-weight:700;font-size:14.5px;color:var(--cocoa-900);">' + esc(it.nama) + '</div>';
      ih += '<div style="font-weight:800;font-size:14px;color:var(--pink-600);white-space:nowrap;">' + esc(formatRupiah(it.qty * unitTotal)) + '</div>';
      ih += '</div>';

      // BLOK CUSTOM PER PRODUK
      ih += '<div class="item-custom-box">';

      // 1. Ukuran / Diameter
      ih += '<div>';
      ih += '<label class="form-label" style="font-size:12px;margin-bottom:4px;display:block;">Ukuran / Diameter Kue *</label>';
      ih += '<select class="form-select chk-size-select" data-cart-key="' + esc(key) + '" style="padding:8px 10px;font-size:13px;">';
      if (!useOwn) {
        var stdSel = !it.ukuran ? ' selected' : '';
        ih += '<option value=""' + stdSel + '>Ukuran Standar Produk (' + esc(formatRupiah(basePrice)) + ')</option>';
      }
      for (var v = 0; v < sizeList.length; v++) {
        var sel = sizeList[v].ukuran === it.ukuran ? ' selected' : '';
        ih += '<option value="' + esc(sizeList[v].ukuran) + '"' + sel + '>' + esc(sizeList[v].ukuran) + ' (' + esc(formatRupiah(sizeList[v].harga)) + ')</option>';
      }
      ih += '</select>';
      ih += '</div>';

      // 2. Rasa Base Cake (Opsional)
      if (rasaList.length > 0) {
        ih += '<div>';
        ih += '<label class="form-label" style="font-size:12px;margin-bottom:4px;display:block;">Pilihan Rasa Base (Opsional)</label>';
        ih += '<select class="form-select chk-rasa-select" data-cart-key="' + esc(key) + '" style="padding:8px 10px;font-size:13px;">';
        ih += '<option value="" data-price="0"' + (!it.rasa ? ' selected' : '') + '>Rasa Standar Kue (Termasuk)</option>';
        for (var r = 0; r < rasaList.length; r++) {
          var rSel = rasaList[r].nama === it.rasa ? ' selected' : '';
          var rExtra = Number(rasaList[r].harga) > 0 ? (' (+' + formatRupiah(rasaList[r].harga) + ')') : ' (Termasuk)';
          ih += '<option value="' + esc(rasaList[r].nama) + '" data-price="' + (Number(rasaList[r].harga) || 0) + '"' + rSel + '>' + esc(rasaList[r].nama + rExtra) + '</option>';
        }
        ih += '</select>';
        ih += '</div>';
      }

      // 3. Custom Tulisan / Tema Warna
      ih += '<div>';
      ih += '<label class="form-label" style="font-size:12px;margin-bottom:4px;display:block;">Custom Tulisan / Tema di Kue (Opsional)</label>';
      ih += '<input type="text" class="form-input chk-custom-note" data-cart-key="' + esc(key) + '" value="' + esc(it.catatanCustom || '') + '" placeholder="Mis. Tulisan: Happy 21st Alya, tema pink pita" style="padding:8px 10px;font-size:13px;">';
      ih += '</div>';

      // 4. Foto Referensi Custom (Opsional)
      ih += '<div>';
      ih += '<label class="upload-drop" style="position:relative;padding:9px 12px;flex-direction:row;justify-content:center;gap:8px;">' + icon('upload', 16) + '<span style="font-size:12px;font-weight:700;">' + (it.fotoRefBase64 ? 'Ganti Foto Referensi Custom' : 'Upload Foto Referensi Custom (Opsional)') + '</span><input type="file" class="chk-ref-file" data-cart-key="' + esc(key) + '" accept="image/*" style="position:absolute;inset:0;opacity:0;cursor:pointer;"></label>';
      if (it.fotoRefBase64) {
        ih += '<img src="' + esc(it.fotoRefBase64) + '" alt="Preview Custom" class="upload-preview" style="max-height:110px;">';
      }
      ih += '</div>';

      ih += '</div>'; // end item-custom-box

      ih += '<div class="cart-qty-ctrl" style="margin-top:10px;">';
      ih += '<button type="button" class="qty-btn chk-qty-minus" data-cart-key="' + esc(key) + '">' + icon('minus', 14) + '</button>';
      ih += '<span style="font-weight:700;min-width:24px;text-align:center;">' + it.qty + '</span>';
      ih += '<button type="button" class="qty-btn chk-qty-plus" data-cart-key="' + esc(key) + '">' + icon('plus', 14) + '</button>';
      ih += '<button type="button" class="qty-btn chk-qty-del" style="margin-left:auto;color:var(--danger-text);" data-cart-key="' + esc(key) + '" title="Hapus item">' + icon('trash', 14) + '</button>';
      ih += '</div>';
      ih += '</div></div>';
    }
    slot.innerHTML = ih;

    var selects = slot.querySelectorAll('.chk-size-select');
    for (var s = 0; s < selects.length; s++) {
      selects[s].addEventListener('change', function (ev) {
        updateCartItemVariant(ev.currentTarget.getAttribute('data-cart-key'), ev.currentTarget.value, masterSizes);
        renderEditableItems();
        renderSummary();
      });
    }

    var rasaSelects = slot.querySelectorAll('.chk-rasa-select');
    for (var rs = 0; rs < rasaSelects.length; rs++) {
      rasaSelects[rs].addEventListener('change', function (ev) {
        var opt = ev.currentTarget.options[ev.currentTarget.selectedIndex];
        var rPrice = opt ? (Number(opt.getAttribute('data-price')) || 0) : 0;
        updateCartItemCustom(ev.currentTarget.getAttribute('data-cart-key'), {
          rasa: ev.currentTarget.value,
          rasaHarga: rPrice
        });
        renderEditableItems();
        renderSummary();
      });
    }

    var customNotes = slot.querySelectorAll('.chk-custom-note');
    for (var cn = 0; cn < customNotes.length; cn++) {
      customNotes[cn].addEventListener('input', function (ev) {
        updateCartItemCustom(ev.currentTarget.getAttribute('data-cart-key'), {
          catatanCustom: ev.currentTarget.value
        });
      });
    }

    var refFiles = slot.querySelectorAll('.chk-ref-file');
    for (var rf = 0; rf < refFiles.length; rf++) {
      refFiles[rf].addEventListener('change', async function (ev) {
        var f = ev.target.files[0];
        if (!f) return;
        var cKey = ev.currentTarget.getAttribute('data-cart-key');
        try {
          showToast('Mengompres foto referensi custom...', '');
          var b64 = await compressImageFile(f, 900, 0.78);
          updateCartItemCustom(cKey, { fotoRefBase64: b64 });
          renderEditableItems();
          showToast('Foto referensi custom siap dikirim.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    var mBtns = slot.querySelectorAll('.chk-qty-minus');
    for (var m = 0; m < mBtns.length; m++) {
      mBtns[m].addEventListener('click', function (ev) {
        updateCartQty(ev.currentTarget.getAttribute('data-cart-key'), -1);
        renderEditableItems();
        renderSummary();
      });
    }
    var pBtns = slot.querySelectorAll('.chk-qty-plus');
    for (var p = 0; p < pBtns.length; p++) {
      pBtns[p].addEventListener('click', function (ev) {
        updateCartQty(ev.currentTarget.getAttribute('data-cart-key'), 1);
        renderEditableItems();
        renderSummary();
      });
    }
    var dBtns = slot.querySelectorAll('.chk-qty-del');
    for (var d = 0; d < dBtns.length; d++) {
      dBtns[d].addEventListener('click', function (ev) {
        removeFromCart(ev.currentTarget.getAttribute('data-cart-key'));
        renderEditableItems();
        renderSummary();
      });
    }
  }

  function renderSummary() {
    var itemsSub = getCartSubtotal();
    var addonsSub = getAddonsSubtotal();
    var subtotal = itemsSub + addonsSub;
    var zone = getSelectedZone();
    var ongkir = zone ? (Number(zone.tarif) || 0) : 0;
    var total = subtotal + ongkir;

    var listHtml = '';
    for (var i = 0; i < state.cart.length; i++) {
      var it = state.cart[i];
      var unitP = (Number(it.harga) || 0) + (Number(it.rasaHarga) || 0);
      var labelNama = it.ukuran ? (it.nama + ' (' + it.ukuran + ')') : it.nama;
      listHtml += '<div style="display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--pink-100);font-size:13.5px;">';
      listHtml += '<div><span><strong>' + it.qty + 'x</strong> ' + esc(labelNama) + '</span>';
      if (it.rasa) listHtml += '<div class="form-hint">Rasa: ' + esc(it.rasa) + '</div>';
      listHtml += '</div>';
      listHtml += '<span style="font-weight:700;white-space:nowrap;">' + esc(formatRupiah(it.qty * unitP)) + '</span>';
      listHtml += '</div>';
    }

    var addonsList = getSelectedAddonsList();
    for (var a = 0; a < addonsList.length; a++) {
      listHtml += '<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--pink-100);font-size:13px;color:var(--cocoa-700);">';
      listHtml += '<span>+ ' + esc(addonsList[a].nama) + '</span>';
      listHtml += '<span style="font-weight:700;white-space:nowrap;">' + esc(formatRupiah(addonsList[a].harga)) + '</span>';
      listHtml += '</div>';
    }

    document.getElementById('chk-items-list').innerHTML = listHtml;
    document.getElementById('chk-subtotal').textContent = formatRupiah(subtotal);
    document.getElementById('chk-ongkir').textContent = formatRupiah(ongkir);
    document.getElementById('chk-total').textContent = formatRupiah(total);
    var qrisAmt = document.getElementById('chk-qris-amount');
    if (qrisAmt) qrisAmt.textContent = formatRupiah(total);
  }

  async function refreshCheckoutOptions(force) {
    if (!isApiConfigured()) return;
    sizeSyncState.loading = true;
    renderEditableItems();
    renderAddonsSlot();
    try {
      var results = await Promise.all([
        apiCached('init', 'getStorefrontInit', {}, force),
        apiCached('products:all-checkout', 'getProducts', { page: 1, limit: 50 }, force)
      ]);
      var initData = results[0];
      var prodData = results[1];
      if (initData && initData.customRefs) {
        state.customRefs = {
          Ukuran: initData.customRefs.Ukuran || [],
          Rasa: initData.customRefs.Rasa || [],
          UkuranProduk: initData.customRefs.UkuranProduk || [],
          TambahanOpsional: initData.customRefs.TambahanOpsional || []
        };
      }
      if (prodData && Array.isArray(prodData.items)) {
        syncCartVariantsFromProducts(prodData.items);
      }
    } catch (err) {
      // Gunakan data lokal
    } finally {
      sizeSyncState.loading = false;
      renderEditableItems();
      renderAddonsSlot();
      renderSummary();
    }
  }

  syncCartVariantsFromProducts(state.featuredProducts || []);
  renderEditableItems();
  renderAddonsSlot();
  renderSummary();

  document.getElementById('chk-btn-refresh-sizes').addEventListener('click', function () {
    invalidateCache('init');
    invalidateCache('products:all-checkout');
    refreshCheckoutOptions(true);
    showToast('Menyegarkan ukuran, rasa, & tambahan opsional...', '');
  });

  if (isApiConfigured() && (getMasterSizes().length === 0 || getMasterAddons().length === 0)) {
    refreshCheckoutOptions(true);
  }

  // Toggle Pick Up / Delivery
  var shipBtns = container.querySelectorAll('[data-ship]');
  for (var s = 0; s < shipBtns.length; s++) {
    shipBtns[s].addEventListener('click', function (ev) {
      formState.metodePengiriman = ev.currentTarget.getAttribute('data-ship');
      for (var k = 0; k < shipBtns.length; k++) {
        shipBtns[k].classList.toggle('active', shipBtns[k].getAttribute('data-ship') === formState.metodePengiriman);
      }
      var isDel = formState.metodePengiriman === 'Delivery';
      document.getElementById('chk-pickup-info').classList.toggle('hidden', isDel);
      document.getElementById('chk-delivery-fields').classList.toggle('hidden', !isDel);
      renderSummary();
    });
  }

  document.getElementById('chk-zona').addEventListener('change', function (ev) {
    formState.zonaId = ev.target.value;
    renderSummary();
  });

  // Toggle COD / QRIS
  var payBtns = container.querySelectorAll('[data-pay]');
  for (var p = 0; p < payBtns.length; p++) {
    payBtns[p].addEventListener('click', function (ev) {
      formState.metodeBayar = ev.currentTarget.getAttribute('data-pay');
      for (var k = 0; k < payBtns.length; k++) {
        payBtns[k].classList.toggle('active', payBtns[k].getAttribute('data-pay') === formState.metodeBayar);
      }
      document.getElementById('chk-qris-section').classList.toggle('hidden', formState.metodeBayar !== 'QRIS');
    });
  }

  // Upload Bukti QRIS
  document.getElementById('chk-bukti-file').addEventListener('change', async function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    try {
      showToast('Mengompres gambar bukti bayar...', '');
      formState.buktiBayarBase64 = await compressImageFile(file, 1000, 0.78);
      var prev = document.getElementById('chk-bukti-preview');
      prev.src = formState.buktiBayarBase64;
      prev.classList.remove('hidden');
      showToast('Bukti transfer siap dikirim.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Submit Checkout
  document.getElementById('checkout-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var nama = document.getElementById('chk-nama').value.trim();
    var noWA = document.getElementById('chk-wa').value.trim();
    var tgl = document.getElementById('chk-tgl').value;
    var jam = document.getElementById('chk-jam').value;
    var catatan = document.getElementById('chk-catatan').value.trim();
    var alamat = document.getElementById('chk-alamat').value.trim();

    if (formState.metodePengiriman === 'Delivery' && (!formState.zonaId || !alamat)) {
      showToast('Pilih zona pengiriman dan isi alamat lengkap terlebih dahulu.', 'error');
      return;
    }
    if (formState.metodeBayar === 'QRIS' && !formState.buktiBayarBase64) {
      showToast('Wajib unggah bukti transfer untuk pembayaran QRIS.', 'error');
      return;
    }

    var btn = document.getElementById('btn-submit-order');
    btn.disabled = true;
    btn.textContent = 'Memproses pesanan...';

    try {
      var orderData = await apiRequest('createOrder', {
        namaPelanggan: nama,
        noWA: noWA,
        metodePengiriman: formState.metodePengiriman,
        zonaId: formState.zonaId,
        alamatPengiriman: alamat,
        jadwalAmbilKirim: tgl + ' ' + jam,
        metodeBayar: formState.metodeBayar,
        buktiBayarBase64: formState.buktiBayarBase64,
        catatan: catatan,
        items: state.cart.map(function (c) {
          return {
            id: c.id,
            ukuran: c.ukuran || '',
            rasa: c.rasa || '',
            catatanCustom: c.catatanCustom || '',
            fotoReferensiBase64: c.fotoRefBase64 || '',
            qty: c.qty
          };
        }),
        addons: getSelectedAddonsList().map(function (ad) {
          return { id: ad.id, nama: ad.nama, catatan: ad.catatan || '' };
        })
      });

      clearCart();
      invalidateCache('products:');
      invalidateCache('init');
      showToast('Pesanan berhasil dibuat! Struk Anda telah terbit.', 'success');
      navigate('track', { query: orderData.orderId });
      openReceiptModal(orderData);
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.innerHTML = 'Buat Pesanan &amp; Terbitkan Struk ' + icon('receipt', 17);
    }
  });
}
