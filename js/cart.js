/* Cart page: lines from the browser cart, quantity changes, totals. Check out goes to checkout.html. */
(async () => {
  const $ = (s) => document.querySelector(s);
  const byId = await DH.items(Object.keys(DH.read()));   // only the parts in the cart, not the full list

  function render() {
    const cart = DH.read();
    const lines = Object.entries(cart).map(([id, qty]) => ({ p: byId.get(Number(id)), qty })).filter((l) => l.p && l.p.price != null);
    const box = $('#cart');
    if (!lines.length) {
      box.innerHTML = `<div class="empty"><h2>Your cart is empty</h2><p>Hitches, steering, bed covers and shop tools are a search away.</p><a class="btn btn-primary" href="shop.html">Shop all parts</a></div>`;
      return;
    }
    const subtotal = lines.reduce((a, l) => a + l.p.price * l.qty, 0);
    const items = lines.reduce((a, l) => a + l.qty, 0);
    box.innerHTML = `<div class="cart-grid">
      <ul class="lines">${lines.map(({ p, qty }) => `<li class="line">
        <a class="line-img" href="p/${p.id}.html" tabindex="-1" aria-hidden="true"><img src="${DH.esc(p.img)}" alt="" width="120" height="120" loading="lazy"></a>
        <div class="line-info"><a class="card-name" href="p/${p.id}.html">${DH.esc(p.name)}</a><span class="card-fit">${DH.esc(p.brand === 'Other' ? p.cat : p.brand)}</span><span class="card-fit">${DH.money(p.price)} each</span></div>
        <div class="qty"><button type="button" data-id="${p.id}" data-step="-1" aria-label="Decrease quantity of ${DH.esc(p.name)}">−</button><input type="number" inputmode="numeric" min="1" max="99" value="${qty}" data-id="${p.id}" aria-label="Quantity of ${DH.esc(p.name)}"><button type="button" data-id="${p.id}" data-step="1" aria-label="Increase quantity of ${DH.esc(p.name)}">+</button></div>
        <span class="line-total price">${DH.money(p.price * qty)}</span>
        <button type="button" class="remove text-link" data-remove="${p.id}">Remove</button>
      </li>`).join('')}</ul>
      <aside class="summary" aria-labelledby="sum-head">
        <h2 id="sum-head">Order summary</h2>
        <dl>
          <div><dt>Items</dt><dd>${items}</dd></div>
          <div><dt>Subtotal</dt><dd class="price">${DH.money(subtotal)}</dd></div>
          <div><dt>Shipping</dt><dd>Calculated at payment</dd></div>
        </dl>
        <a class="btn btn-primary" href="checkout.html">Check out</a>
        <a class="text-link" href="shop.html">Keep shopping</a>
      </aside>
    </div>`;
  }

  $('#cart').addEventListener('click', (e) => {
    const st = e.target.closest('[data-step]');
    if (st) { const id = Number(st.dataset.id); DH.set(id, (DH.read()[id] || 1) + Number(st.dataset.step)); return; }
    const rm = e.target.closest('[data-remove]');
    if (rm) { DH.set(Number(rm.dataset.remove), 0); return; }
  });
  $('#cart').addEventListener('change', (e) => {
    const inp = e.target.closest('input[data-id]');
    if (inp) DH.set(Number(inp.dataset.id), Math.max(0, Math.round(Number(inp.value) || 0)));
  });
  document.addEventListener('dh:cart', render);
  render();
})().catch((err) => { console.error(err); DH.fail('#cart'); });
