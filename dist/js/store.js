// store.js — escaparate Alcampo (estilo pedido) + carrito.
// En Fase 2 este módulo se conecta al orderForm real de pedido; la interfaz
// (addToCart / removeFromCart / focus) se mantiene igual.
// MSD (/en/) entra por locale.js; si demo !== 'msd' no cambia nada.

import { isMsd, catalogUrl, nameRules as msdRules, spokenNames as msdSpoken, copy, money } from './locale.js?v=66';

const eur = (n) => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const price = (n) => (isMsd ? money(n) : eur(n));

// Palabras de frase, no de producto. Lo que se parece a un nombre sale del
// propio catálogo (nombre, marca, cómo lo decimos en voz alta).
const SKIP_WORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'uno', 'unos', 'unas', 'de', 'del', 'al',
  'en', 'con', 'por', 'para', 'que', 'muy', 'mas', 'the', 'and', 'with', 'from',
  'for', 'this', 'that', 'your', 'our', 'are', 'was', 'two', 'six', 'ten',
  'pack', 'caja', 'adaptable', 'essential', 'pastel', 'extradura',
]);

export class Store {
  constructor() {
    this.products = new Map();   // id -> product
    this.cart = new Map();       // id -> { product, qty }
    this.el = {
      catalog: document.getElementById('catalog'),
      cartItems: document.getElementById('cartItems'),
      cartEmpty: document.getElementById('cartEmpty'),
      cartTotal: document.getElementById('cartTotal'),
      cartCount: document.getElementById('cartCount'),
      cartBadge: document.getElementById('cartBadge'),
      checkout: document.getElementById('checkoutBtn'),
      toast: document.getElementById('toast'),
    };
  }

  async load() {
    const data = await fetch(catalogUrl).then((r) => r.json());
    this.catalogOrder = [];
    const list = data.items || [...(data.tvs || []), ...(data.accessories || [])];
    list.forEach((p) => {
      this.products.set(p.id, p);
      this.catalogOrder.push(p.id);
    });
    if (!isMsd) await this._overlayCatalog();
    this._renderCatalog();
  }

  // Lee la search pública de pedido (vía proxy) y superpone precio+imagen reales
  // sobre los productos, emparejando por productReference (= nuestro ID/RefId).
  // Si pedido no está disponible, se queda con el catálogo local (robusto para la demo).
  async _overlayCatalog() {
    const v = window.LOVI_CONFIG && window.LOVI_CONFIG.catalogOverlay;
    if (!v || !v.api) return;
    try {
      // sin filtro de categoría (aún no indexada); emparejamos por productReference
      const url = `${v.api}/api/catalog_system/pub/products/search/?_from=0&_to=49`;
      const list = await fetch(url, { headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : []));
      let n = 0;
      for (const vp of list) {
        const p = this.products.get(vp.productReference);
        if (!p) continue;
        const item = (vp.items || [])[0] || {};
        const offer = ((item.sellers || [])[0] || {}).commertialOffer || {};
        if (offer.Price) p.price = offer.Price;
        const img = (item.images || [])[0];
        if (img && img.imageUrl) p.image = img.imageUrl;
        p.fromCatalog = true; n += 1;
      }
      this.catalogLive = n;
      if (n > 0) console.log('[catalog] precios/imágenes en vivo de pedido:', n, 'productos');
    } catch (e) {
      console.warn('[catalog] overlay no disponible, uso catálogo local:', e);
    }
  }

  get(id) { return this.products.get(id); }

  _renderCatalog() {
    this.el.catalog.innerHTML = '';
    for (const id of this.catalogOrder) {
      const p = this.products.get(id);
      const card = document.createElement('article');
      card.className = 'card';
      card.dataset.id = id;
      const badgeClass = p.badge && /imprescindible|recomendado|deberes/i.test(p.badge) ? 'card-badge' : 'card-badge alt';
      card.innerHTML = `
        ${p.badge ? `<span class="${badgeClass}">${p.badge}</span>` : ''}
        <img class="card-img" src="${p.image}" alt="${p.name}" loading="lazy" />
        <div class="card-brand">${p.brand}</div>
        <div class="card-name">${p.name}</div>
        <div class="card-specs">${(p.specs || []).slice(0, 3).map((s) => `<span class="spec">${s}</span>`).join('')}</div>
        <div class="card-foot">
          <div class="card-price">${isMsd ? price(p.price) : `${Math.floor(p.price)}<small>,${p.price.toFixed(2).split('.')[1]} €</small>`}</div>
          <button class="add-btn" type="button">${isMsd ? copy.add : 'Añadir'}</button>
        </div>`;
      card.querySelector('.add-btn').addEventListener('click', () => {
        if (this.cart.has(id)) this.removeFromCart(id, { user: true });
        else this.addToCart(id, { user: true });
      });
      this.el.catalog.appendChild(card);
    }
  }

  _card(id) { return this.el.catalog.querySelector(`.card[data-id="${id}"]`); }

  // El lineal sigue lo que se está recomendando: nombra la ciabatta y el
  // catálogo se desplaza ahí, con el resto atenuado y un cursor encima.
  focusFromTalk(text) {
    const id = this.idFromTalk(text);
    if (id) this.focusProduct(id);
    return id;
  }

  // "Ya tienes la Acuareles. ¿Te pongo el Oxford?": lo que se enseña es lo que
  // ofrece ahora, que va al final. Se busca de la última frase hacia atrás.
  idFromTalk(text) {
    const parts = String(text || '').split(/[.?!¿¡;]+/).map((s) => s.trim()).filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i--) {
      const id = this._idInClause(parts[i]);
      if (id) return id;
    }
    return null;
  }

  // "Unos lápices Staedtler" empata lápices HB con colores y rotuladores: gana
  // el que tiene en la frase la palabra con la que lo decimos en voz alta.
  _tieBySpoken(text) {
    const t = this._fold(text);
    let best = null, bestAt = -1;
    for (const [id, p] of this.products) {
      const word = this._fold(this.spokenName(p)).replace(/^(el|la|los|las)\s+/, '').split(/\s+/).pop();
      if (!word || word.length < 4 || word === 'alcampo') continue;
      const at = t.lastIndexOf(word);
      if (at > bestAt) { bestAt = at; best = id; }
    }
    return best ? [best] : [];
  }

  _idInClause(text) {
    let ids = this.idsMentioned(text);
    if (!ids.length) ids = this._tieBySpoken(text);
    if (!ids.length) return null;
    const t = String(text || '').toLowerCase();
    const generic = /^(bread|pasta|pizza|crust|sandwich|sandwiches|rolls?|loaf|noodles|mochila)$/;
    let best = null, bestAt = -1, fallback = ids[0], fallbackAt = -1;
    for (const id of ids) {
      const p = this.products.get(id);
      if (!p) continue;
      const blob = `${p.name} ${p.model || ''} ${this.spokenName(p)}`.toLowerCase();
      const tokens = [...new Set(blob.match(/[a-zà-ú]{4,}/gi) || [])];
      for (const tok of tokens) {
        const at = t.lastIndexOf(tok.toLowerCase());
        if (at < 0) continue;
        if (generic.test(tok) || /gluten|free|style|artisan|baker|escolar/.test(tok)) {
          if (at >= fallbackAt) { fallbackAt = at; fallback = id; }
        } else if (at >= bestAt) {
          bestAt = at; best = id;
        }
      }
    }
    return best || fallback;
  }

  focusProduct(id, { silent = false } = {}) {
    const card = this._card(id);
    if (!card) return;
    const same = this._focusedId === id && card.classList.contains('focus');
    if (same) {
      this._ensureVisible(card);
      return;
    }
    this.clearFocus();
    this._focusedId = id;
    this.el.catalog.classList.add('has-focus');
    card.classList.add('focus');
    void card.offsetWidth;
    card.classList.add('focus-pop');
    this._ensureVisible(card);
    this._pointAt(card);
    if (!silent) this._sfx('select');
  }

  _ensureVisible(card) {
    const cat = this.el.catalog;
    const horz = cat && cat.scrollWidth > cat.clientWidth + 12;
    card.scrollIntoView({
      behavior: 'smooth',
      block: horz ? 'nearest' : 'center',
      inline: horz ? 'center' : 'nearest',
    });
  }

  _pointAt(card) {
    let cur = document.getElementById('uiCursor');
    if (!cur) {
      cur = document.createElement('div');
      cur.id = 'uiCursor';
      cur.className = 'ui-cursor';
      cur.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 3.5 24.5 16.2l-8.1 1.7 5.1 10.6-4 1.8-5.1-10.7L5 24.8V3.5z" fill="#1E97FF" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
      document.body.appendChild(cur);
    }
    const place = () => {
      const r = card.getBoundingClientRect();
      cur.style.left = `${r.right - 10}px`;
      cur.style.top = `${r.top + 16}px`;
    };
    if (!cur.classList.contains('show')) {
      const cat = this.el.catalog.getBoundingClientRect();
      cur.style.left = `${cat.left + cat.width * 0.45}px`;
      cur.style.top = `${cat.top + cat.height * 0.4}px`;
    }
    cur.classList.add('show');
    requestAnimationFrame(() => requestAnimationFrame(place));
    clearTimeout(this._cursorTimer);
    this._cursorTimer = setTimeout(place, 420);
    clearTimeout(this._cursorHide);
    this._cursorHide = setTimeout(() => cur.classList.remove('show'), 2400);
  }

  _sfx(kind) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      let ctx = window.__loviAudioCtx;
      if (!ctx || ctx.state === 'closed') {
        ctx = new Ctx();
        window.__loviAudioCtx = ctx;
      }
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.value = 0.22;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      master.connect(lp).connect(ctx.destination);
      const beep = (freq, t0, dur, gain, type = 'sine') => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g).connect(master);
        o.start(t0);
        o.stop(t0 + dur + 0.03);
      };
      if (kind === 'select') {
        beep(880, now, 0.07, 0.55, 'triangle');
        beep(1320, now + 0.055, 0.11, 0.4, 'triangle');
      } else if (kind === 'in') {
        beep(523, now, 0.09, 0.5, 'sine');
        beep(659, now + 0.07, 0.1, 0.45, 'sine');
        beep(784, now + 0.14, 0.16, 0.4, 'triangle');
      } else if (kind === 'out') {
        beep(622, now, 0.09, 0.4, 'triangle');
        beep(392, now + 0.08, 0.14, 0.35, 'sine');
      }
    } catch (e) { /* autoplay bloqueado hasta el gesto */ }
  }

  clearFocus() {
    this._focusedId = null;
    if (this.el.catalog) this.el.catalog.classList.remove('has-focus');
    this.el.catalog.querySelectorAll('.card').forEach((c) => c.classList.remove('focus', 'focus-pop', 'dim'));
  }

  addToCart(id, { silent = false, user = false, qty = 1 } = {}) {
    if (id && /^\d{5,6}$/.test(id) && this.products.has('alc-' + id)) id = 'alc-' + id;
    const p = this.products.get(id);
    if (!p) { console.warn('producto desconocido', id); return; }
    const n = Math.max(1, Math.min(6, Number(qty) || 1));
    if (this.cart.has(id)) {
      this.cart.get(id).qty += n;
    } else {
      this.cart.set(id, { product: p, qty: n });
    }
    this._renderCart();
    const card = this._card(id);
    if (card) {
      card.classList.add('added-flash');
      setTimeout(() => card.classList.remove('added-flash'), 700);
      this._syncCardBtn(id);
      this._flyToCart(card);
    }
    const line = this.cart.get(id);
    const toastQty = line && line.qty > 1 ? `${line.qty} × ` : '';
    if (!silent) {
      this._sfx('in');
      this._toast(`${isMsd ? copy.added : 'Añadido'}: ${toastQty}${this.spokenName(p)}`);
    }
    if (user && this.onUserCartChange) this.onUserCartChange('add', id);
    return p;
  }

  _syncCardBtn(id) {
    const card = this._card(id);
    if (!card) return;
    const btn = card.querySelector('.add-btn');
    const line = this.cart.get(id);
    let badge = card.querySelector('.card-qty');
    if (!line) {
      if (btn) { btn.classList.remove('in-cart'); btn.textContent = isMsd ? copy.add : 'Añadir'; }
      if (badge) badge.remove();
      return;
    }
    if (btn) {
      btn.classList.add('in-cart');
      if (line.qty > 1) {
        btn.textContent = isMsd && copy.inCartN ? copy.inCartN(line.qty) : `✓ ×${line.qty}`;
      } else {
        btn.textContent = isMsd ? copy.inCart : '✓ En la cesta';
      }
    }
    if (line.qty > 1) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'card-qty';
        card.appendChild(badge);
      }
      badge.textContent = `×${line.qty}`;
    } else if (badge) {
      badge.remove();
    }
  }

  // Clona la imagen del producto, la agranda en su sitio y la hace "volar"
  // hasta el icono del carrito. Efecto muy visible de "esto se va a la cesta".
  _flyToCart(card) {
    try {
      const img = card.querySelector('.card-img');
      const cart = document.getElementById('cartPill');
      if (!img || !cart) return;
      const s = img.getBoundingClientRect();
      const d = cart.getBoundingClientRect();
      const clone = img.cloneNode(true);
      clone.className = 'fly-clone';
      clone.style.left = s.left + 'px';
      clone.style.top = s.top + 'px';
      clone.style.width = s.width + 'px';
      clone.style.height = s.height + 'px';
      document.body.appendChild(clone);
      requestAnimationFrame(() => {
        clone.classList.add('grow'); // 1) se agranda en el sitio
        setTimeout(() => {           // 2) vuela y encoge hacia el carrito
          clone.classList.remove('grow');
          clone.classList.add('flying');
          clone.style.left = (d.left + d.width / 2 - 26) + 'px';
          clone.style.top = (d.top + d.height / 2 - 26) + 'px';
          clone.style.width = '52px';
          clone.style.height = '52px';
          clone.style.opacity = '0.12';
        }, 480);
      });
      setTimeout(() => {
        clone.remove();
        cart.classList.add('cart-bump'); // el carrito "rebota" al recibir
        setTimeout(() => cart.classList.remove('cart-bump'), 560);
      }, 1500);
    } catch (e) { /* noop */ }
  }

  // qty baja unidades ("quita dos") y deja la línea si aún quedan. Sin qty, o
  // con qty >= las que hay, se va el artículo entero.
  removeFromCart(id, { user = false, qty = 0 } = {}) {
    const line = this.cart.get(id);
    const n = Math.max(0, Math.floor(Number(qty) || 0));
    if (line && n > 0 && n < line.qty) {
      line.qty -= n;
      this._renderCart();
      if (this._card(id)) this._syncCardBtn(id);
      this._sfx('out');
      this._toast(`${isMsd ? copy.removed : 'Fuera'}: ${n} × ${this.spokenName(line.product)}`);
      if (user && this.onUserCartChange) this.onUserCartChange('remove', id);
      return line.product;
    }
    this.cart.delete(id);
    this._renderCart();
    const card = this._card(id);
    if (card) this._syncCardBtn(id);
    if (line) {
      this._sfx('out');
      this._toast(`${isMsd ? copy.removed : 'Fuera'}: ${this.spokenName(line.product)}`);
    }
    if (user && this.onUserCartChange) this.onUserCartChange('remove', id);
    return line ? line.product : null;
  }

  // "quita los rotuladores / la mochila / todo"
  idsToRemove(text) {
    const t = (text || '').toLowerCase();
    const ids = [...this.cart.keys()];
    if (!ids.length) return [];
    if (isMsd) {
      if (/\b(all|everything|empty|clear)\b/.test(t) && /\b(remove|take|drop|clear|empty)\b/.test(t)) return ids;
    } else if (/\b(todo|todos|vac[ií]a|limpia)\b/.test(t) && /\b(quita|saca|elimina|vac[ií]a|limpia)\b/.test(t)) return ids;
    const hit = this._matchIds(text, { cartOnly: true });
    if (hit.length) return hit;
    if (isMsd && /\b(that|this|the last one|take it (out|off))\b/.test(t)) return [ids[ids.length - 1]];
    if (/\b(eso|este|esta|el último|la última|qu[ií]talo|qu[ií]tala|s[aá]calo|s[aá]cala)\b/.test(t)) return [ids[ids.length - 1]];
    return [];
  }

  // "y méteme el cuaderno": el artículo nombrado que NO está ya en el carrito.
  idsToAdd(text) {
    return this._matchIds(text).filter((id) => !this.cart.has(id));
  }

  // Producto nombrado aunque ya esté en la bolsa (preguntas de sabor, etc.).
  idsMentioned(text) {
    return this._matchIds(text);
  }

  // Casar lo oído con el catálogo: substring, prefijo y una o dos letras de
  // diferencia. Sin listas de alias; las claves salen del nombre, la marca y
  // cómo lo decimos en voz alta.
  _fold(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  }

  _words(s, min = 3) {
    return this._fold(s).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= min && !SKIP_WORDS.has(w));
  }

  _keys(p) {
    if (!p) return [];
    const raw = `${p.name} ${p.brand || ''} ${p.model || ''} ${this.spokenName(p)}`;
    return [...new Set(this._words(raw, 3))];
  }

  _near(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a))) return true;
    if (a.length >= 4 && b.length >= 4 && a.slice(0, 4) === b.slice(0, 4)) return true;
    if (Math.abs(a.length - b.length) > 2) return false;
    const d = Store._editDistance(a, b);
    const limit = Math.min(a.length, b.length) >= 8 ? 2 : 1;
    return d <= limit;
  }

  _score(text, p) {
    const t = this._fold(text);
    const words = this._words(text, 3);
    let best = 0;
    for (const key of this._keys(p)) {
      if (key.length >= 4 && t.includes(key)) best = Math.max(best, key.length + 2);
      for (const w of words) {
        if (this._near(w, key)) best = Math.max(best, Math.min(w.length, key.length));
      }
    }
    return best;
  }

  _matchIds(text, { cartOnly = false } = {}) {
    const pool = cartOnly ? [...this.cart.keys()] : [...this.products.keys()];
    const scored = [];
    for (const id of pool) {
      const p = this.products.get(id);
      if (!p) continue;
      const s = this._score(text, p);
      if (s >= 4) scored.push({ id, s });
    }
    if (!scored.length) return this._ruleIds(text, cartOnly);
    scored.sort((a, b) => b.s - a.s);
    const top = scored[0].s;
    const hits = scored.filter((x) => x.s === top);
    if (hits.length === 1) return [hits[0].id];
    // Empate (dos mochilas, dos cuadernos): gana el que tenga en la frase una
    // clave que los demás no tienen. Si no, es ambiguo y no adivinamos.
    const unique = hits.filter(({ id }) => {
      const keys = this._keys(this.products.get(id)).filter((k) => k.length >= 5);
      return keys.some((k) => this._nearIn(text, k)
        && hits.every((h) => h.id === id || !this._keys(this.products.get(h.id)).includes(k)));
    });
    if (unique.length) return unique.map((x) => x.id);
    return [];
  }

  _ruleIds(text, cartOnly) {
    if (!isMsd || !msdRules) return [];
    const extra = [];
    const raw = String(text || '').toLowerCase();
    for (const [re, id] of msdRules) {
      if (re.test(raw) && this.products.has(id) && (!cartOnly || this.cart.has(id))) extra.push(id);
    }
    return extra;
  }

  _nearIn(text, key) {
    const t = this._fold(text);
    if (key.length >= 4 && t.includes(key)) return true;
    return this._words(text, 3).some((w) => this._near(w, key));
  }

  static _editDistance(a, b) {
    const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let last = prev[0];
      prev[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const cur = prev[j];
        prev[j] = Math.min(
          prev[j] + 1,
          prev[j - 1] + 1,
          last + (a[i - 1] === b[j - 1] ? 0 : 1),
        );
        last = cur;
      }
    }
    return prev[b.length];
  }

  spokenName(p) {
    const MAP = {
      'alc-987733': 'los rotuladores',
      'alc-424734': 'la carpeta',
      'alc-184380': 'los bolis',
      'alc-723308': 'la mochila Acuareles',
      'alc-723318': 'la mochila Renglones',
      'totto-rayol': 'la mochila Rayol',
      'alc-196966': 'la mochila Alcampo',
      'alc-724563': 'la mochila Spiderman',
      'alc-519580': 'el cuaderno',
      'alc-683186': 'el Oxford',
      'alc-426148': 'los folios',
      'alc-476713': 'los lápices',
      'alc-503881': 'los colores',
      'alc-220605': 'el pegamento',
      'alc-649478': 'la tijera',
    };
    if (!p) return isMsd ? 'das Produkt' : 'el artículo';
    if (isMsd && msdSpoken && msdSpoken[p.id]) return msdSpoken[p.id];
    return MAP[p.id] || (p.name || '').replace(/,.*/, '').trim() || (isMsd ? 'das Produkt' : 'el artículo');
  }

  total() {
    let t = 0;
    for (const { product, qty } of this.cart.values()) t += Number(product.price) * qty;
    return Math.round(t * 100) / 100;
  }
  count() {
    let c = 0; for (const { qty } of this.cart.values()) c += qty; return c;
  }

  _renderCart() {
    const items = [...this.cart.values()];
    this.el.cartEmpty.style.display = items.length ? 'none' : '';
    // limpia filas previas (conserva el placeholder vacío)
    this.el.cartItems.querySelectorAll('.cart-row').forEach((r) => r.remove());
    for (const { product: p, qty } of items) {
      const row = document.createElement('div');
      row.className = 'cart-row';
      row.dataset.id = p.id;
      row.innerHTML = `
        <img src="${p.image}" alt="" />
        <div class="cr-info">
          <div class="cr-name">${p.name}${qty > 1 ? ` <span class="cr-qty">×${qty}</span>` : ''}</div>
          <div class="cr-price">${qty > 1 ? qty + ' × ' : ''}${price(p.price)}${qty > 1 ? ` · ${price(p.price * qty)}` : ''}</div>
        </div>
        <button class="cr-del" type="button" title="${isMsd ? copy.remove : 'Quitar'}" aria-label="${isMsd ? copy.remove : 'Quitar'}">${isMsd ? copy.remove : 'Quitar'}</button>`;
      row.querySelector('.cr-del').addEventListener('click', () => this.removeFromCart(p.id, { user: true }));
      this.el.cartItems.appendChild(row);
    }
    const n = this.count();
    this.el.cartTotal.textContent = price(this.total());
    this.el.cartBadge.textContent = isMsd ? copy.items(n) : `${n} art.`;
    this.el.cartCount.textContent = n;
    this.el.cartCount.classList.toggle('show', n > 0);
    this.el.checkout.disabled = n === 0;
  }

  pulseCheckout(on = true) { this.el.checkout.classList.toggle('pulse', on); }

  reset() {
    this.cart.clear();
    this.clearFocus();
    this.el.catalog.querySelectorAll('.add-btn').forEach((b) => { b.classList.remove('in-cart'); b.textContent = isMsd ? copy.add : 'Añadir'; });
    this.el.catalog.querySelectorAll('.card-qty').forEach((b) => b.remove());
    this.pulseCheckout(false);
    this._renderCart();
  }

  _toast(msg) {
    const t = this.el.toast;
    t.innerHTML = `<span class="t-ico"></span><span>${msg}</span>`;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }
}
