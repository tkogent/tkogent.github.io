/* Diesel Hub USA storefront script: cart (kept in this browser), product data, shared card markup.
   The cart is real for this prototype (it lives in localStorage). Checkout is not connected yet. */
const DH = (() => {
  const KEY = 'dh-cart';
  const CHUNKS = 32;
  const PLACEHOLDER = 'assets/brand/photo-placeholder.svg';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const write = (cart) => { localStorage.setItem(KEY, JSON.stringify(cart)); badge(); document.dispatchEvent(new CustomEvent('dh:cart')); };
  const count = () => Object.values(read()).reduce((a, b) => a + b, 0);
  const add = (id, qty = 1) => { const c = read(); c[id] = Math.min(99, (c[id] || 0) + qty); write(c); };
  const set = (id, qty) => { const c = read(); if (qty <= 0) delete c[id]; else c[id] = Math.min(99, qty); write(c); };
  const badge = () => document.querySelectorAll('[data-cart-count]').forEach((el) => { const n = count(); el.textContent = n ? ` (${n})` : ''; });
  const money = (v) => '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Data loads as <script> files (data/products.js, data/detail/<n>.js) rather than fetch(),
  // so the mock works from a web server and when the HTML is opened straight from disk.
  const loaded = {};
  const loadScript = (src) => loaded[src] || (loaded[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve;
    s.onerror = () => { delete loaded[src]; reject(new Error(`Could not load ${src}`)); };
    document.head.append(s);
  }));
  const products = async () => { if (!window.DH_PRODUCTS) await loadScript('data/products.js'); return window.DH_PRODUCTS; };
  // A few parts by id (cart, checkout): loads only the small bundles they live in, not the full list.
  const items = async (ids) => {
    ids = [...new Set([].concat(ids).map(Number).filter(Boolean))];
    if (window.DH_PRODUCTS) { const all = new Map(window.DH_PRODUCTS.map((p) => [p.id, p])); return new Map(ids.filter((i) => all.has(i)).map((i) => [i, all.get(i)])); }
    await Promise.all([...new Set(ids.map((i) => i % CHUNKS))].map((n) => (window.DH_ITEMS && window.DH_ITEMS[n]) || loadScript(`data/items/${n}.js`)));
    return new Map(ids.filter((i) => window.DH_ITEMS[i % CHUNKS][i]).map((i) => [i, window.DH_ITEMS[i % CHUNKS][i]]));
  };
  const detail = async (id) => {
    const n = id % CHUNKS;
    if (!(window.DH_DETAIL && window.DH_DETAIL[n])) await loadScript(`data/detail/${n}.js`);
    return window.DH_DETAIL[n][id];
  };
  const fail = (where) => {
    const el = document.querySelector(where);
    if (el) el.innerHTML = `<div class="empty"><h2>The parts list didn't load</h2><p>Refresh the page. If it keeps happening, talk to a rep at <a class="text-link" href="tel:+19728506242">(972) 850&#8209;6242</a>.</p></div>`;
  };

  const card = (p) => `<article class="card">
  <a class="card-img" href="p/${p.id}.html" tabindex="-1" aria-hidden="true"><img src="${esc(p.img || PLACEHOLDER)}" alt="" loading="lazy" width="800" height="800"></a>
  <div class="card-body"><a class="card-name" href="p/${p.id}.html">${esc(p.name)}</a><span class="card-fit">${esc(p.brand === 'Other' ? p.cat : p.brand)}</span></div>
  <div class="card-buy">${p.price == null
    ? `<span class="price-wrap"><span class="list-label">Price not available</span></span><a class="btn btn-line btn-sm" href="tel:+19728506242">Ask a rep</a>`
    : `<span class="price-wrap">${p.was ? `<span class="list-label"><s>${money(p.was)}</s></span>` : ''}<span class="price">${money(p.price)}</span></span>${p.stock
    ? `<button class="btn btn-line btn-sm" type="button" data-add="${p.id}" aria-label="Add ${esc(p.name)} to cart">Add to cart</button>`
    : `<a class="btn btn-line btn-sm" href="tel:+19728506242">Out of stock, talk to a rep</a>`}`}</div>
</article>`;

  const status = () => {
    let s = document.getElementById('dh-status');
    if (!s) { s = document.createElement('p'); s.id = 'dh-status'; s.className = 'toast'; s.setAttribute('role', 'status'); document.body.append(s); }
    return s;
  };
  let timer;
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-add]');
    if (!b) return;
    ev.preventDefault();
    const qty = Number(b.dataset.qty || (b.dataset.qtyFrom && document.querySelector(b.dataset.qtyFrom)?.value) || 1);
    const ids = String(b.dataset.add).split(',').map(Number).filter(Boolean);   // a kit passes several ids
    ids.forEach((id) => add(id, Math.max(1, qty)));
    const s = status();
    s.innerHTML = `${ids.length > 1 ? `Added all ${ids.length} parts` : 'Added'} to your cart. <a href="cart.html">View cart${esc(count() ? ` (${count()})` : '')}</a>`;
    s.classList.add('show');
    clearTimeout(timer); timer = setTimeout(() => s.classList.remove('show'), 4000);
  });

  // header: mobile menu
  document.addEventListener('DOMContentLoaded', () => {
    badge();
    const toggle = document.querySelector('.nav-toggle');
    const links = document.getElementById('nav-links');
    if (toggle && links) {
      toggle.addEventListener('click', () => {
        const open = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(!open));
        links.classList.toggle('open', !open);
      });
      links.addEventListener('click', (e) => { if (e.target.closest('a')) { toggle.setAttribute('aria-expanded', 'false'); links.classList.remove('open'); } });
    }

    // Diesel, Truck and Towing dropdowns: hover opens them on desktop (CSS); the arrow button opens them by click, tap or keyboard
    const menus = [...document.querySelectorAll('.has-menu')];
    const closeAll = (except) => menus.forEach((m) => { if (m !== except) { m.classList.remove('open'); m.querySelector('.sub-toggle').setAttribute('aria-expanded', 'false'); } });
    menus.forEach((m) => {
      const b = m.querySelector('.sub-toggle');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = !m.classList.contains('open');
        closeAll(m);
        m.classList.toggle('open', open);
        b.setAttribute('aria-expanded', String(open));
      });
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.has-menu')) closeAll(); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const open = menus.find((m) => m.classList.contains('open') || m.contains(document.activeElement));
      closeAll();
      if (open) open.querySelector('.sub-toggle').focus();
    });

    // mark the menu item for the page you're on
    if (/shop\.html$/.test(location.pathname)) {
      const market = new URL(location.href).searchParams.get('market');
      const li = document.querySelector(market ? `.nav-links [data-nav="${market}"]` : '.nav-links [data-nav="all"]');
      (li && li.closest('li'))?.classList.add('current');
    }
  });

  return { read, add, set, count, money, esc, products, items, detail, card, badge, fail, PLACEHOLDER };
})();
