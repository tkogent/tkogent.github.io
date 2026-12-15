/* Product pages. Each part is pre-built into site/p/<id>.html by data/build_pages.py, so search engines
   can read it. Related parts are built into the page too. This script adds the photo switcher and quantity buttons.
   Old links to product.html?id=<id> are forwarded to p/<id>.html. */
(() => {
  const $ = (s) => document.querySelector(s);
  const main = $('#product');
  const id = Number(main.dataset.id);
  if (!id) {
    const asked = Number(new URL(location.href).searchParams.get('id'));
    if (asked) { location.replace(`p/${asked}.html`); return; }
    main.innerHTML = `<div class="empty"><h1>We couldn't find that part</h1><p>It may have been removed. Search the catalog or talk to a rep at <a class="text-link" href="tel:+19728506242">(972) 850&#8209;6242</a>.</p><a class="btn btn-primary" href="shop.html">Shop all parts</a></div>`;
    return;
  }

  main.addEventListener('click', (e) => {
    const t = e.target.closest('.thumb');
    if (t) { $('#main-img').src = t.dataset.src; main.querySelectorAll('.thumb').forEach((b) => { b.classList.toggle('on', b === t); b.toggleAttribute('aria-current', b === t); }); }
    const st = e.target.closest('[data-step]');
    if (st) { const q = $('#qty'); q.value = Math.min(99, Math.max(1, (Number(q.value) || 1) + Number(st.dataset.step))); }
  });

})();
