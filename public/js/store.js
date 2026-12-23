/* Global App State, Cart Persistence, Admin Session & In-Memory Cache */

var CART_KEY = 'cila_cakeland_cart_v1';
var ADMIN_TOKEN_KEY = 'cila_admin_token_v1';
var ADMIN_USER_KEY = 'cila_admin_user_v1';

export var state = {
  route: 'home',
  initialized: false,
  settings: {},
  featuredProducts: [],
  categories: [],
  testimonials: [],
  reviewSummary: { avgRating: 5, totalReviews: 0 },
  zones: [],
  customRefs: { Ukuran: [], Rasa: [], UkuranProduk: [], TambahanOpsional: [] },
  cart: loadCart(),
  adminToken: sessionStorage.getItem(ADMIN_TOKEN_KEY) || '',
  adminUser: sessionStorage.getItem(ADMIN_USER_KEY) || '',
  testimonialIndex: 0
};

var listeners = [];

export function subscribe(fn) {
  listeners.push(fn);
}

export function notifyCartChange() {
  saveCart();
  for (var i = 0; i < listeners.length; i++) {
    listeners[i]('cart');
  }
}

function loadCart() {
  try {
    var raw = localStorage.getItem(CART_KEY);
    var parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveCart() {
  try {
    // Jangan simpan base64 gambar besar ke localStorage (tetap aman di memori selama checkout)
    var lean = state.cart.map(function (it) {
      var copy = Object.assign({}, it);
      delete copy.fotoRefBase64;
      return copy;
    });
    localStorage.setItem(CART_KEY, JSON.stringify(lean));
  } catch (e) {
    // Abaikan jika storage penuh
  }
}

function getItemCartKey(item) {
  return item.cartKey || (item.id + '::' + (item.ukuran || ''));
}

export function addToCart(product, qty, selectedVariant) {
  var addQty = qty || 1;
  var variants = Array.isArray(product.varianUkuran) ? product.varianUkuran : [];
  var activeVar = selectedVariant || (variants.length > 0 ? variants[0] : null);
  var ukuran = activeVar ? String(activeVar.ukuran || '').trim() : '';
  var hargaDasar = Number(product.harga) || 0;
  var harga = activeVar ? (Number(activeVar.harga) || 0) : hargaDasar;
  var key = product.id + '::' + ukuran;

  var found = null;
  for (var i = 0; i < state.cart.length; i++) {
    if (getItemCartKey(state.cart[i]) === key) {
      found = state.cart[i];
      break;
    }
  }
  if (found) {
    var maxStock = Number(product.stok) || 99;
    found.cartKey = key;
    found.harga = harga;
    found.hargaDasar = hargaDasar;
    found.varianUkuran = variants;
    found.qty = Math.min(maxStock, found.qty + addQty);
  } else {
    state.cart.push({
      cartKey: key,
      id: product.id,
      nama: product.nama,
      ukuran: ukuran,
      harga: harga,
      hargaDasar: hargaDasar,
      fotoUrl: product.fotoUrl || '',
      stok: Number(product.stok) || 99,
      tipe: product.tipe || 'Ready Stock',
      varianUkuran: variants,
      rasa: '',
      rasaHarga: 0,
      catatanCustom: '',
      fotoRefBase64: '',
      qty: addQty
    });
  }
  notifyCartChange();
}

export function updateCartItemCustom(cartKey, patch) {
  for (var i = 0; i < state.cart.length; i++) {
    var k = getItemCartKey(state.cart[i]);
    if (k === cartKey || state.cart[i].id === cartKey) {
      Object.assign(state.cart[i], patch || {});
      break;
    }
  }
  notifyCartChange();
}

export function updateCartItemVariant(cartKey, newUkuran, fallbackOptions) {
  var idx = -1;
  for (var i = 0; i < state.cart.length; i++) {
    var k = getItemCartKey(state.cart[i]);
    if (k === cartKey || state.cart[i].id === cartKey) {
      idx = i;
      break;
    }
  }
  if (idx === -1) return;

  var item = state.cart[idx];
  var targetUkuran = String(newUkuran || '').trim();
  var nextPrice = Number(item.hargaDasar || item.harga) || 0;

  if (targetUkuran) {
    var pool = (Array.isArray(item.varianUkuran) && item.varianUkuran.length > 0)
      ? item.varianUkuran
      : (Array.isArray(fallbackOptions) ? fallbackOptions : []);
    var chosen = null;
    for (var v = 0; v < pool.length; v++) {
      if (pool[v].ukuran === targetUkuran) {
        chosen = pool[v];
        break;
      }
    }
    if (!chosen) return;
    nextPrice = Number(chosen.harga) || 0;
  }

  var nextKey = item.id + '::' + targetUkuran;
  // Jika sudah ada baris lain dengan produk & ukuran sama, gabungkan jumlahnya
  for (var j = 0; j < state.cart.length; j++) {
    if (j !== idx && getItemCartKey(state.cart[j]) === nextKey) {
      state.cart[j].qty = Math.min(item.stok || 99, state.cart[j].qty + item.qty);
      state.cart.splice(idx, 1);
      notifyCartChange();
      return;
    }
  }

  if (item.hargaDasar === undefined) {
    item.hargaDasar = Number(item.harga) || 0;
  }
  item.ukuran = targetUkuran;
  item.harga = nextPrice;
  item.cartKey = nextKey;
  notifyCartChange();
}

export function syncCartVariantsFromProducts(products) {
  if (!Array.isArray(products) || products.length === 0) return false;
  var byId = {};
  for (var p = 0; p < products.length; p++) {
    byId[products[p].id] = products[p];
  }
  var changed = false;
  for (var i = 0; i < state.cart.length; i++) {
    var it = state.cart[i];
    var prod = byId[it.id];
    if (!prod) continue;
    if (it.hargaDasar === undefined) {
      it.hargaDasar = Number(prod.harga) || 0;
      changed = true;
    }
    var vars = Array.isArray(prod.varianUkuran) ? prod.varianUkuran : [];
    if (vars.length > 0) {
      it.varianUkuran = vars;
      var matched = null;
      for (var v = 0; v < vars.length; v++) {
        if (vars[v].ukuran === it.ukuran) {
          matched = vars[v];
          break;
        }
      }
      if (!matched) {
        it.ukuran = vars[0].ukuran;
        it.harga = Number(vars[0].harga) || 0;
        it.cartKey = it.id + '::' + it.ukuran;
      } else {
        it.harga = Number(matched.harga) || 0;
        it.cartKey = it.id + '::' + it.ukuran;
      }
      changed = true;
    }
  }
  if (changed) notifyCartChange();
  return changed;
}

export function updateCartQty(cartKey, delta) {
  for (var i = 0; i < state.cart.length; i++) {
    var k = getItemCartKey(state.cart[i]);
    if (k === cartKey || state.cart[i].id === cartKey) {
      var next = state.cart[i].qty + delta;
      if (next <= 0) {
        state.cart.splice(i, 1);
      } else {
        state.cart[i].qty = Math.min(state.cart[i].stok || 99, next);
      }
      break;
    }
  }
  notifyCartChange();
}

export function removeFromCart(cartKey) {
  state.cart = state.cart.filter(function (item) {
    var k = getItemCartKey(item);
    return k !== cartKey && item.id !== cartKey;
  });
  notifyCartChange();
}

export function clearCart() {
  state.cart = [];
  notifyCartChange();
}

export function getCartCount() {
  var total = 0;
  for (var i = 0; i < state.cart.length; i++) {
    total += state.cart[i].qty;
  }
  return total;
}

export function getCartSubtotal() {
  var total = 0;
  for (var i = 0; i < state.cart.length; i++) {
    var unitPrice = (Number(state.cart[i].harga) || 0) + (Number(state.cart[i].rasaHarga) || 0);
    total += unitPrice * state.cart[i].qty;
  }
  return total;
}

export function setAdminSession(token, username) {
  state.adminToken = token || '';
  state.adminUser = username || '';
  if (token) {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    sessionStorage.setItem(ADMIN_USER_KEY, username || 'admin');
  } else {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_USER_KEY);
  }
}

export function getStoreInfo() {
  var cfg = window.CILA_CONFIG || {};
  var s = state.settings || {};
  return {
    namaToko: s.NamaToko || cfg.STORE_NAME || 'Cila Cakeland',
    tagline: s.Tagline || cfg.STORE_TAGLINE || 'Delicious homemade cake',
    noWA: s.NoWA || cfg.DEFAULT_WA || '089607172329',
    instagram: s.Instagram || cfg.DEFAULT_IG || '@Cila_Cakeland',
    alamatToko: s.AlamatToko || 'Toko Cila Cakeland',
    jamOperasional: s.JamOperasional || 'Setiap Hari, 08.00 - 20.00 WIB',
    qrisImageUrl: s.QrisImageURL || '',
    heroImageUrl: s.HeroImageURL || cfg.HERO_IMAGE || '/assets/hero-cake.svg',
    aboutImageUrl: s.AboutImageURL || cfg.ABOUT_IMAGE || '/assets/about-cake.svg',
    namaKasirDefault: s.NamaKasirDefault || 'Admin Cila Cakeland',
    catatanStruk: s.CatatanStruk || 'Pesanan kue homemade yang sudah diproses tidak dapat ditukar atau dibatalkan kecuali ada perjanjian.',
    logoPath: cfg.LOGO_PATH || '/assets/logo.jpg'
  };
}
