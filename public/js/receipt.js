/* Modal Struk Transaksi (Identik Foto Referensi) + Kirim WA + Unduh PDF + Cetak Struk */

import { icon } from './icons.js';
import { esc, formatRupiah, formatDateIndo, formatWaLink, showToast } from './utils.js';
import { getStoreInfo } from './store.js';

/**
 * Normalisasi data pesanan reguler maupun custom cake ke struktur Struk seragam.
 */
export function normalizeReceiptData(order) {
  var store = getStoreInfo();
  if (order.type === 'custom') {
    var finalTotal = Number(order.hargaFinalAdmin) > 0 ? Number(order.hargaFinalAdmin) : Number(order.estimasiHargaDasar);
    var ongkirC = Number(order.ongkir) || 0;
    var cakeSubtotal = Math.max(0, finalTotal - ongkirC);
    var itemLabel = 'Custom Cake (' + order.ukuranKue + ' - ' + order.rasaBase + ')';
    return {
      isCustom: true,
      noStruk: order.noStruk || order.customId,
      orderId: order.customId,
      tanggalWaktu: order.tanggalRequest,
      dilayaniOleh: store.namaKasirDefault,
      namaPelanggan: order.namaPelanggan,
      noWA: order.noWA,
      metodePengiriman: order.metodePengiriman,
      namaZona: order.namaZona,
      jadwal: order.jadwalDibutuhkan,
      items: [
        {
          nama: itemLabel,
          qty: 1,
          harga: cakeSubtotal,
          subdetail: (order.isianKrim && order.isianKrim !== '-') ? (order.isianKrim + ' • ' + order.temaTulisan) : order.temaTulisan
        }
      ],
      subtotal: cakeSubtotal,
      ongkir: ongkirC,
      totalBayar: finalTotal,
      metodeBayar: order.metodeBayar || 'QRIS',
      statusBayar: order.statusBayar || 'Menunggu Penawaran',
      jumlahBayar: order.statusBayar === 'Lunas' ? finalTotal : 0,
      kembalian: 0
    };
  }

  return {
    isCustom: false,
    noStruk: order.noStruk || order.orderId,
    orderId: order.orderId,
    tanggalWaktu: order.tanggalWaktu,
    dilayaniOleh: order.dilayaniOleh || store.namaKasirDefault,
    namaPelanggan: order.namaPelanggan,
    noWA: order.noWA,
    metodePengiriman: order.metodePengiriman,
    namaZona: order.namaZona,
    jadwal: order.jadwalAmbilKirim,
    items: Array.isArray(order.items) ? order.items : [],
    subtotal: Number(order.subtotal) || 0,
    ongkir: Number(order.ongkir) || 0,
    totalBayar: Number(order.totalBayar) || 0,
    metodeBayar: order.metodeBayar || 'COD',
    statusBayar: order.statusBayar || 'Belum Bayar',
    jumlahBayar: Number(order.jumlahBayar) || 0,
    kembalian: Number(order.kembalian) || 0
  };
}

export function openReceiptModal(order, options) {
  var opts = options || {};
  var root = document.getElementById('receipt-modal-root');
  if (!root) return;

  var store = getStoreInfo();
  var r = normalizeReceiptData(order);

  var itemsHtml = '';
  for (var i = 0; i < r.items.length; i++) {
    var it = r.items[i];
    var lineTotal = (Number(it.qty) || 1) * (Number(it.harga) || 0);
    itemsHtml += '<div class="receipt-item">';
    itemsHtml += '<div class="receipt-item-name">' + esc(it.nama) + '</div>';
    if (it.subdetail) {
      itemsHtml += '<div style="font-size:11px;color:#7A6B6F;margin-bottom:2px;">' + esc(it.subdetail) + '</div>';
    }
    itemsHtml += '<div class="receipt-item-line">';
    itemsHtml += '<span>' + esc(it.qty) + ' x ' + esc(formatRupiah(it.harga)) + '</span>';
    itemsHtml += '<strong>' + esc(formatRupiah(lineTotal)) + '</strong>';
    itemsHtml += '</div>';
    itemsHtml += '</div>';
  }

  var deliveryInfo = r.metodePengiriman;
  if (r.metodePengiriman === 'Delivery' && r.namaZona && r.namaZona !== '-') {
    deliveryInfo += ' • ' + r.namaZona;
  }

  var paidDisplay = r.jumlahBayar > 0 ? formatRupiah(r.jumlahBayar) : r.statusBayar;
  var ongkirRow = '';
  if (r.ongkir > 0) {
    ongkirRow = '<div class="receipt-total-row"><span>Ongkir Delivery</span><span class="mono">' + esc(formatRupiah(r.ongkir)) + '</span></div>';
  }

  var html = '';
  html += '<div class="modal-backdrop" id="receipt-backdrop">';
  html += '<div class="receipt-modal" role="dialog" aria-modal="true" aria-label="Struk Transaksi">';
  html += '<div class="receipt-modal-head">';
  html += '<span class="receipt-modal-title">Struk Transaksi</span>';
  html += '<button type="button" class="modal-close-btn" id="btn-close-receipt" aria-label="Tutup">' + icon('close', 20) + '</button>';
  html += '</div>';

  html += '<div class="receipt-modal-body">';
  html += '<div class="receipt-paper" id="receipt-printable-area">';
  html += '<div class="receipt-brand">';
  html += '<img src="' + esc(store.logoPath) + '" alt="Logo ' + esc(store.namaToko) + '" class="receipt-logo">';
  html += '<div class="receipt-store-name">' + esc(store.namaToko) + '</div>';
  html += '<div class="receipt-store-wa">WA: ' + esc(store.noWA) + '</div>';
  html += '</div>';

  html += '<hr class="receipt-divider">';
  html += '<div class="receipt-meta">';
  html += '<div class="receipt-row"><span class="receipt-key">No. Struk</span><span class="receipt-val">' + esc(r.noStruk) + '</span></div>';
  html += '<div class="receipt-row"><span class="receipt-key">Waktu</span><span class="receipt-val receipt-val-normal">' + esc(formatDateIndo(r.tanggalWaktu)) + '</span></div>';
  html += '<div class="receipt-row"><span class="receipt-key">Dilayani oleh</span><span class="receipt-val">' + esc(r.dilayaniOleh) + '</span></div>';
  html += '<div class="receipt-row"><span class="receipt-key">Pelanggan</span><span class="receipt-val">' + esc(r.namaPelanggan) + '<br><span style="font-weight:500;color:#6B5C60;">(' + esc(r.orderId) + ')</span></span></div>';
  html += '<div class="receipt-row"><span class="receipt-key">Pengiriman</span><span class="receipt-val">' + esc(deliveryInfo) + '</span></div>';
  html += '<div class="receipt-row"><span class="receipt-key">Jadwal</span><span class="receipt-val receipt-val-normal">' + esc(r.jadwal || 'Secepatnya') + '</span></div>';
  html += '</div>';

  html += '<hr class="receipt-divider">';
  html += '<div class="receipt-items">' + itemsHtml + '</div>';

  html += '<hr class="receipt-divider">';
  html += '<div class="receipt-totals">';
  html += '<div class="receipt-total-row"><span>Subtotal</span><span class="mono">' + esc(formatRupiah(r.subtotal)) + '</span></div>';
  html += ongkirRow;
  html += '<div class="receipt-total-row receipt-grand"><span>Total</span><span class="mono">' + esc(formatRupiah(r.totalBayar)) + '</span></div>';
  html += '<div class="receipt-total-row"><span>Bayar (' + esc(r.metodeBayar) + ')</span><span class="mono">' + esc(paidDisplay) + '</span></div>';
  html += '<div class="receipt-total-row"><span>Kembalian</span><span class="mono receipt-change">' + esc(formatRupiah(r.kembalian)) + '</span></div>';
  html += '</div>';

  html += '<hr class="receipt-divider">';
  html += '<div class="receipt-footer-note">';
  html += '<div class="receipt-thanks">Terima kasih telah berbelanja</div>';
  html += '<div class="receipt-policy">' + esc(store.catatanStruk) + '</div>';
  html += '</div>';
  html += '</div>';
  html += '</div>';

  html += '<div class="receipt-modal-actions">';
  html += '<div class="receipt-action-row">';
  html += '<button type="button" class="btn-wa-receipt" id="btn-receipt-wa">' + icon('whatsapp', 18) + ' Kirim Struk WA</button>';
  html += '<button type="button" class="btn-pdf-receipt" id="btn-receipt-pdf">' + icon('download', 17) + ' Unduh PDF</button>';
  html += '</div>';
  html += '<button type="button" class="btn-print-receipt" id="btn-receipt-print">' + icon('printer', 18) + ' Cetak Struk</button>';
  html += '</div>';
  html += '</div>';
  html += '</div>';

  root.innerHTML = html;

  var closeFn = function () {
    root.innerHTML = '';
  };

  document.getElementById('btn-close-receipt').addEventListener('click', closeFn);
  document.getElementById('receipt-backdrop').addEventListener('click', function (ev) {
    if (ev.target.id === 'receipt-backdrop') closeFn();
  });

  // Kirim Struk via WhatsApp
  document.getElementById('btn-receipt-wa').addEventListener('click', function () {
    var targetPhone = opts.sendToCustomer ? r.noWA : store.noWA;
    var lines = [];
    lines.push('*STRUK TRANSAKSI — ' + store.namaToko.toUpperCase() + '*');
    lines.push('WA Toko: ' + store.noWA);
    lines.push('--------------------------------');
    lines.push('No. Struk : ' + r.noStruk);
    lines.push('Order ID  : ' + r.orderId);
    lines.push('Waktu     : ' + formatDateIndo(r.tanggalWaktu));
    lines.push('Pelanggan : ' + r.namaPelanggan);
    lines.push('Pengiriman: ' + deliveryInfo);
    lines.push('Jadwal    : ' + (r.jadwal || 'Secepatnya'));
    lines.push('--------------------------------');
    for (var j = 0; j < r.items.length; j++) {
      var item = r.items[j];
      lines.push(item.nama);
      if (item.subdetail) lines.push('  (' + item.subdetail + ')');
      lines.push(item.qty + ' x ' + formatRupiah(item.harga) + ' = ' + formatRupiah(item.qty * item.harga));
    }
    lines.push('--------------------------------');
    lines.push('Subtotal  : ' + formatRupiah(r.subtotal));
    if (r.ongkir > 0) lines.push('Ongkir    : ' + formatRupiah(r.ongkir));
    lines.push('*TOTAL    : ' + formatRupiah(r.totalBayar) + '*');
    lines.push('Metode    : ' + r.metodeBayar + ' (' + r.statusBayar + ')');
    lines.push('--------------------------------');
    lines.push('Terima kasih telah berbelanja di ' + store.namaToko + '!');

    window.open(formatWaLink(targetPhone, lines.join('\n')), '_blank', 'noopener');
  });

  // Unduh PDF Struk
  document.getElementById('btn-receipt-pdf').addEventListener('click', function () {
    var el = document.getElementById('receipt-printable-area');
    if (window.html2pdf && el) {
      showToast('Menyiapkan file PDF struk...', '');
      window.html2pdf()
        .set({
          margin: 8,
          filename: 'Struk-' + r.noStruk + '.pdf',
          image: { type: 'jpeg', quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'mm', format: 'a5', orientation: 'portrait' }
        })
        .from(el)
        .save();
    } else {
      showToast('Gunakan opsi "Simpan sebagai PDF" pada dialog cetak.', '');
      window.print();
    }
  });

  // Cetak Struk
  document.getElementById('btn-receipt-print').addEventListener('click', function () {
    window.print();
  });
}
