/* Products page: filter, sort, search and paginate site/data/products.json. State lives in the URL. */
(async () => {
  const PER_PAGE = 24;
  const MARKETS = { diesel: 'Diesel', truck: 'Truck', towing: 'Towing' };
  const PRICES = { u100: ['Under $100', 0, 100], u500: ['$100 to $500', 100, 500], u1000: ['$500 to $1,000', 500, 1000], o1000: ['$1,000 and up', 1000, Infinity] };
  const SORTS = { featured: 'Featured', newest: 'Newest', 'price-asc': 'Price: low to high', 'price-desc': 'Price: high to low', name: 'Name' };
  const $ = (s) => document.querySelector(s);
  // filters start open on wide screens and closed on phones
  if (matchMedia('(min-width: 60.01rem)').matches) $('.filters-wrap').open = true;
  const all = await DH.products();
  const url = new URL(location.href);
  const state = () => Object.fromEntries(['q', 'market', 'cat', 'brand', 'price', 'stock', 'sort', 'page'].map((k) => [k, url.searchParams.get(k) || '']));
  const go = (changes, keepPage = false) => {
    for (const [k, v] of Object.entries(changes)) { if (v) url.searchParams.set(k, v); else url.searchParams.delete(k); }
    if (!keepPage) url.searchParams.delete('page');
    history.replaceState(null, '', url);
    render();
    if (keepPage) $('#results-head').scrollIntoView({ block: 'start' });
  };

  const matches = (p, s, skip) => {
    if (s.q) { const words = s.q.toLowerCase().split(/\s+/).filter(Boolean); const hay = (p.name + ' ' + p.brand + ' ' + p.cat).toLowerCase(); if (!words.every((w) => hay.includes(w))) return false; }
    if (s.market && skip !== 'market' && !p.markets.includes(s.market)) return false;
    if (s.cat && skip !== 'cat' && p.cat !== s.cat) return false;
    if (s.brand && skip !== 'brand' && p.brand !== s.brand) return false;
    if (s.price && skip !== 'price') { const [, lo, hi] = PRICES[s.price] || []; if (p.price == null || !(p.price >= lo && p.price < hi)) return false; }
    if (s.stock && !p.stock) return false;
    return true;
  };
  const countBy = (list, key) => { const m = new Map(); list.forEach((p) => [].concat(key(p)).forEach((k) => m.set(k, (m.get(k) || 0) + 1))); return m; };

  const option = (group, value, label, n, on) => `<li><label class="check"><input type="radio" name="${group}" value="${DH.esc(value)}"${on ? ' checked' : ''}><span>${DH.esc(label)}</span><span class="n">${n}</span></label></li>`;
  const groupHTML = (title, group, entries, current, total) => `<fieldset class="filter"><legend>${title}</legend><ul>
    ${option(group, '', 'All', total, !current)}${entries.map(([v, l, n]) => option(group, v, l, n, current === v)).join('')}</ul></fieldset>`;

  function render() {
    const s = state();
    const list = all.filter((p) => matches(p, s));
    const sorters = {
      featured: (a, b) => (b.stock - a.stock) || (Boolean(b.img) - Boolean(a.img)) || (b.img.startsWith('assets/') - a.img.startsWith('assets/')) || (a.brand === 'Other') - (b.brand === 'Other') || b.added - a.added,
      newest: (a, b) => b.added - a.added, 'price-asc': (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity), 'price-desc': (a, b) => (b.price ?? -1) - (a.price ?? -1), name: (a, b) => a.name.localeCompare(b.name),
    };
    list.sort(sorters[s.sort] || sorters.featured);

    // heading
    const bits = [s.market && MARKETS[s.market], s.cat, s.brand].filter(Boolean);
    $('#results-title').textContent = s.q ? `Results for “${s.q}”` : (bits.join(' ') || 'All parts');
    $('#results-count').textContent = `${list.length.toLocaleString()} ${list.length === 1 ? 'part' : 'parts'}`;
    document.title = `${$('#results-title').textContent}: Diesel Hub USA`;

    // filters (counts reflect the other active filters)
    const mk = countBy(all.filter((p) => matches(p, s, 'market')), (p) => p.markets);
    const ct = countBy(all.filter((p) => matches(p, s, 'cat')), (p) => p.cat);
    const br = countBy(all.filter((p) => matches(p, s, 'brand')), (p) => p.brand);
    const pr = countBy(all.filter((p) => matches(p, s, 'price')), (p) => p.price == null ? [] : Object.keys(PRICES).filter((k) => p.price >= PRICES[k][1] && p.price < PRICES[k][2]));
    const sortByCount = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
    $('#filters').innerHTML =
      groupHTML('Market', 'market', Object.entries(MARKETS).map(([k, l]) => [k, l, mk.get(k) || 0]), s.market, all.filter((p) => matches(p, s, 'market')).length) +
      groupHTML('Category', 'cat', sortByCount(ct).filter(([k]) => k !== 'Other').concat(ct.get('Other') ? [['Other', ct.get('Other')]] : []).map(([k, n]) => [k, k, n]), s.cat, all.filter((p) => matches(p, s, 'cat')).length) +
      groupHTML('Brand', 'brand', sortByCount(br).filter(([k]) => k !== 'Other').slice(0, 18).map(([k, n]) => [k, k, n]), s.brand, all.filter((p) => matches(p, s, 'brand')).length) +
      groupHTML('Price', 'price', Object.entries(PRICES).map(([k, [l]]) => [k, l, pr.get(k) || 0]), s.price, all.filter((p) => matches(p, s, 'price')).length) +
      `<fieldset class="filter"><legend>Availability</legend><label class="check"><input type="checkbox" name="stock" value="1"${s.stock ? ' checked' : ''}><span>In stock only</span></label></fieldset>`;

    // chips for active filters
    const chips = [['q', s.q && `“${s.q}”`], ['market', MARKETS[s.market]], ['cat', s.cat], ['brand', s.brand], ['price', PRICES[s.price]?.[0]], ['stock', s.stock && 'In stock']]
      .filter(([, l]) => l).map(([k, l]) => `<button type="button" class="chip" data-clear="${k}" aria-label="Remove filter ${DH.esc(l)}">${DH.esc(l)} <span aria-hidden="true">×</span></button>`);
    $('#chips').innerHTML = chips.length ? chips.join('') + '<button type="button" class="chip chip-clear" data-clear="all">Clear all</button>' : '';

    // grid and pages
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    const page = Math.min(pages, Math.max(1, Number(s.page) || 1));
    const slice = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    $('#grid').innerHTML = slice.length ? slice.map(DH.card).join('')
      : `<div class="empty"><h2>No parts match these filters</h2><p>Try removing a filter, or talk to a rep at <a class="text-link" href="tel:+19728506242">(972) 850&#8209;6242</a>.</p></div>`;
    const nums = [];
    for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 2) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
    $('#pager').innerHTML = pages < 2 ? '' : `<button type="button" class="pg" data-page="${page - 1}"${page === 1 ? ' aria-disabled="true"' : ''}>Previous</button>` +
      nums.map((n) => n === '…' ? '<span class="pg-gap">…</span>' : `<button type="button" class="pg${n === page ? ' on' : ''}" data-page="${n}"${n === page ? ' aria-current="page"' : ''}>${n}</button>`).join('') +
      `<button type="button" class="pg" data-page="${page + 1}"${page === pages ? ' aria-disabled="true"' : ''}>Next</button>`;
    $('#sort').value = s.sort || 'featured';
    $('#q').value = s.q;
  }

  $('#sort').innerHTML = Object.entries(SORTS).map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  $('#sort').addEventListener('change', (e) => go({ sort: e.target.value === 'featured' ? '' : e.target.value }));
  $('#filters').addEventListener('change', (e) => { const t = e.target; go({ [t.name]: t.type === 'checkbox' ? (t.checked ? '1' : '') : t.value }); });
  $('#chips').addEventListener('click', (e) => { const b = e.target.closest('[data-clear]'); if (!b) return; if (b.dataset.clear === 'all') go({ q: '', market: '', cat: '', brand: '', price: '', stock: '' }); else go({ [b.dataset.clear]: '' }); });
  $('#pager').addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (!b || b.getAttribute('aria-disabled')) return; go({ page: b.dataset.page }, true); });
  $('#shop-search').addEventListener('submit', (e) => { e.preventDefault(); go({ q: $('#q').value.trim() }); });
  render();
})().catch((err) => { console.error(err); DH.fail('#grid'); });
