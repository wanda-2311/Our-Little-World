/* Utilitas Format, Sanitasi, WhatsApp, Toast, dan Kompresi Gambar */

export function esc(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatRupiah(num) {
  var n = Number(num) || 0;
  var sign = n < 0 ? '-' : '';
  var absStr = Math.round(Math.abs(n)).toString();
  var formatted = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return sign + 'Rp ' + formatted;
}

export function formatDateIndo(str) {
  if (!str) return '-';
  var months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var m = String(str).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (m) {
    var yr = m[1];
    var mo = months[parseInt(m[2], 10) - 1] || m[2];
    var dy = parseInt(m[3], 10);
    var tm = m[4] ? (', ' + m[4] + '.' + m[5]) : '';
    return dy + ' ' + mo + ' ' + yr + tm;
  }
  return String(str);
}

export function formatWaLink(rawPhone, message) {
  var digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  if (digits.indexOf('0') === 0) {
    digits = '62' + digits.substring(1);
  }
  var encoded = encodeURIComponent(message || '');
  return 'https://wa.me/' + digits + (encoded ? ('?text=' + encoded) : '');
}

export function getInitials(name) {
  var parts = String(name || 'CC').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

export function statusBadgeClass(status) {
  var s = String(status || '').toLowerCase();
  if (s.indexOf('lunas') !== -1 || s.indexOf('selesai') !== -1 || s.indexOf('aktif') !== -1 && s.indexOf('non') === -1) {
    return 'badge-success';
  }
  if (s.indexOf('batal') !== -1 || s.indexOf('nonaktif') !== -1 || s.indexOf('habis') !== -1) {
    return 'badge-danger';
  }
  if (s.indexOf('proses') !== -1 || s.indexOf('kirim') !== -1 || s.indexOf('siap') !== -1) {
    return 'badge-info';
  }
  return 'badge-warning';
}

export function showToast(message, type) {
  var root = document.getElementById('toast-root');
  if (!root) return;
  var el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.textContent = message;
  root.appendChild(el);
  setTimeout(function () {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 220);
  }, 3200);
}

/**
 * Kompresi foto otomatis di sisi browser (maksimal 1000px, JPEG 0.78)
 * agar upload ke Google Apps Script / Google Drive cepat & ringan.
 */
export function compressImageFile(file, maxDim, quality) {
  var limit = maxDim || 1000;
  var q = quality || 0.78;
  return new Promise(function (resolve, reject) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) {
      reject(new Error('File harus berupa gambar (JPG/PNG/WebP).'));
      return;
    }
    var reader = new FileReader();
    reader.onerror = function () { reject(new Error('Gagal membaca file gambar.')); };
    reader.onload = function (ev) {
      var img = new Image();
      img.onerror = function () { reject(new Error('Gambar tidak valid.')); };
      img.onload = function () {
        var w = img.width;
        var h = img.height;
        if (w > limit || h > limit) {
          if (w > h) {
            h = Math.round((h * limit) / w);
            w = limit;
          } else {
            w = Math.round((w * limit) / h);
            h = limit;
          }
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', q));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

export function getPlaceholderImg() {
  var cfg = window.CILA_CONFIG || {};
  return cfg.PLACEHOLDER_IMAGE || '/assets/cake-placeholder.svg';
}
