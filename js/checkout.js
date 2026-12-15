/* Checkout page: contact, shipping address, billing, payment slot and order summary.

   PAYMENT HOOK (for whoever connects the payment system)
   ------------------------------------------------------
   Card details must never be typed into this page's own fields. Mount the payment provider's
   hosted fields (Stripe Payment Element, Authorize.net Accept.js, Square Web Payments, PayPal...)
   into <div id="payment-element"> and replace DH_PAYMENT below:

     window.DH_PAYMENT = {
       mount(el, order) { ... render the provider's card form into el ... },
       async pay(order) { ... create the charge on your server, return { ok: true, orderNumber } or { ok: false, message } }
     };

   `order` is built by buildOrder(): contact, shipping and billing addresses, line items
   (id, sku-less site id, name, brand, unit price, qty), subtotal and the truck note.
   Prices sent from the browser are for display only: the server must re-price every line
   from its own catalog before charging. Shipping and tax are calculated at payment.
*/
(async () => {
  const $ = (s, r = document) => r.querySelector(s);
  const box = $('#checkout');
  const byId = await DH.items(Object.keys(DH.read()));   // only the parts in the cart, not the full list

  const STATES = [['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'], ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'], ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['PR', 'Puerto Rico'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming']];

  const lines = () => Object.entries(DH.read())
    .map(([id, qty]) => ({ p: byId.get(Number(id)), qty }))
    .filter((l) => l.p && l.p.price != null && l.qty > 0);

  const field = (id, label, attrs = '', hint = '') => `<div class="field">
      <label for="${id}">${label}${/required/.test(attrs) ? '' : ' <span class="opt">(optional)</span>'}</label>
      <input id="${id}" name="${id}" ${attrs}>
      ${hint ? `<p class="hint" id="${id}-hint">${hint}</p>` : ''}
      <p class="err" id="${id}-err" aria-live="polite"></p>
    </div>`;
  const stateSelect = (id) => `<div class="field">
      <label for="${id}">State</label>
      <select id="${id}" name="${id}" required autocomplete="${id.startsWith('bill') ? 'billing' : 'shipping'} address-level1"><option value="">Choose a state</option>${STATES.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <p class="err" id="${id}-err" aria-live="polite"></p>
    </div>`;
  const address = (pre, ac) => `
      <div class="field-row">${field(`${pre}-first`, 'First name', `required autocomplete="${ac} given-name"`)}${field(`${pre}-last`, 'Last name', `required autocomplete="${ac} family-name"`)}</div>
      ${field(`${pre}-company`, 'Company', `autocomplete="${ac} organization"`)}
      ${field(`${pre}-address1`, 'Street address', `required autocomplete="${ac} address-line1"`)}
      ${field(`${pre}-address2`, 'Apartment, suite or unit', `autocomplete="${ac} address-line2"`)}
      <div class="field-row three">${field(`${pre}-city`, 'City', `required autocomplete="${ac} address-level2"`)}${stateSelect(`${pre}-state`)}${field(`${pre}-zip`, 'ZIP code', `required inputmode="numeric" pattern="\\d{5}(-\\d{4})?" maxlength="10" autocomplete="${ac} postal-code"`)}</div>`;

  function summary(ls) {
    const subtotal = ls.reduce((a, l) => a + l.p.price * l.qty, 0);
    return `<aside class="summary checkout-summary" aria-labelledby="sum-head">
      <h2 id="sum-head">Order summary</h2>
      <ul class="sum-lines">${ls.map(({ p, qty }) => `<li>
        <span class="sum-img"><img src="${DH.esc(p.img || DH.PLACEHOLDER)}" alt="" width="64" height="64" loading="lazy"><b class="sum-qty" aria-label="Quantity ${qty}">${qty}</b></span>
        <span class="sum-name">${DH.esc(p.name)}</span>
        <span class="sum-price">${DH.money(p.price * qty)}</span>
      </li>`).join('')}</ul>
      <dl>
        <div><dt>Subtotal</dt><dd>${DH.money(subtotal)}</dd></div>
        <div><dt>Shipping</dt><dd>Calculated at payment</dd></div>
        <div><dt>Sales tax</dt><dd>Calculated at payment</dd></div>
        <div class="sum-total"><dt>Estimated total</dt><dd class="price">${DH.money(subtotal)}</dd></div>
      </dl>
      <a class="text-link" href="cart.html">Edit cart</a>
    </aside>`;
  }

  function render() {
    const ls = lines();
    if (!ls.length) {
      box.innerHTML = `<div class="empty"><h2>Your cart is empty</h2><p>Add parts to your cart, then come back here to check out.</p><a class="btn btn-primary" href="shop.html">Shop all parts</a></div>`;
      return;
    }
    box.innerHTML = `<div class="checkout-grid">
      <form id="checkout-form" class="checkout-form" novalidate>
        <p class="form-error" id="form-error" role="alert" tabindex="-1" hidden></p>

        <fieldset><legend><span class="step">1</span> Contact</legend>
          <div class="field-row">${field('email', 'Email', 'type="email" required autocomplete="email"', 'We send your order confirmation and tracking here.')}${field('phone', 'Phone', 'type="tel" required autocomplete="tel" inputmode="tel"', 'Only used if there is a question about your order.')}</div>
          <label class="check"><input type="checkbox" id="news" name="news"> Email me about new parts and deals</label>
        </fieldset>

        <fieldset><legend><span class="step">2</span> Shipping address</legend>
          ${address('ship', 'shipping')}
          <p class="hint">We ship to the United States. For Canada, call <a class="text-link" href="tel:+19728506242">(972) 850&#8209;6242</a>.</p>
        </fieldset>

        <fieldset><legend><span class="step">3</span> Your truck</legend>
          ${field('truck', 'Year, make, model and engine', 'autocomplete="off" placeholder="2021 Ram 3500 6.7L Cummins"', 'We check fitment on every order before it ships.')}
          <div class="field"><label for="notes">Order notes <span class="opt">(optional)</span></label><textarea id="notes" name="notes" rows="3" maxlength="500"></textarea></div>
        </fieldset>

        <fieldset><legend><span class="step">4</span> Billing address</legend>
          <label class="check"><input type="checkbox" id="same" name="same" checked> Same as shipping address</label>
          <div id="billing" hidden>${address('bill', 'billing')}</div>
        </fieldset>

        <fieldset><legend><span class="step">5</span> Payment</legend>
          <div id="payment-element" class="payment-slot"><p><strong>Secure card payment</strong></p><p class="muted">Card entry is handled by our payment processor. Diesel Hub USA never sees or stores your full card number.</p></div>
        </fieldset>

        <label class="check"><input type="checkbox" id="terms" name="terms" required> I agree to the <a class="text-link" href="terms.html">terms of sale</a>, <a class="text-link" href="about.html#returns">return policy</a> and <a class="text-link" href="privacy.html">privacy policy</a>.</label>
        <p class="err" id="terms-err" aria-live="polite"></p>
        <button class="btn btn-primary place" type="submit" id="place">Place order</button>
        <p class="checkout-note" id="checkout-note" role="status"></p>
      </form>
      ${summary(ls)}
    </div>`;
    wire();
  }

  function wire() {
    const form = $('#checkout-form');
    $('#same').addEventListener('change', (e) => {
      $('#billing').hidden = e.target.checked;
      $('#billing').querySelectorAll('[required], [data-req]').forEach((el) => {
        if (e.target.checked) { el.dataset.req = '1'; el.removeAttribute('required'); } else if (el.dataset.req) el.setAttribute('required', '');
      });
    });
    $('#same').dispatchEvent(new Event('change'));
    form.addEventListener('blur', (e) => { if (e.target.matches('input, select')) check(e.target); }, true);
    form.addEventListener('submit', submit);
    if (window.DH_PAYMENT?.mount) window.DH_PAYMENT.mount($('#payment-element'), buildOrder());
  }

  const MSG = {
    valueMissing: (el) => el.tagName === 'SELECT' ? 'Choose one.' : el.type === 'checkbox' ? 'Please check this box to continue.' : 'Fill this in.',
    typeMismatch: (el) => el.type === 'email' ? 'Enter an email like name@example.com.' : 'Check this entry.',
    patternMismatch: () => 'Enter a 5-digit ZIP code.',
  };
  function check(el) {
    if (el.id === 'phone' && el.value && el.value.replace(/\D/g, '').length < 10) el.setCustomValidity('Enter a 10-digit phone number.');
    else el.setCustomValidity('');
    const err = $(`#${el.id}-err`);
    const v = el.validity;
    const msg = v.valid ? '' : v.customError ? el.validationMessage : (Object.keys(MSG).find((k) => v[k]) ? MSG[Object.keys(MSG).find((k) => v[k])](el) : 'Check this entry.');
    if (err) err.textContent = msg;
    el.setAttribute('aria-invalid', String(!v.valid));
    if (err) el.setAttribute('aria-describedby', [`${el.id}-hint`, `${el.id}-err`].filter((id) => document.getElementById(id)).join(' '));
    return v.valid;
  }

  const val = (id) => ($(`#${id}`)?.value || '').trim();
  const addr = (pre) => ({ first: val(`${pre}-first`), last: val(`${pre}-last`), company: val(`${pre}-company`), address1: val(`${pre}-address1`), address2: val(`${pre}-address2`), city: val(`${pre}-city`), state: val(`${pre}-state`), zip: val(`${pre}-zip`), country: 'US' });
  function buildOrder() {
    const ls = lines();
    const ship = addr('ship');
    return {
      contact: { email: val('email'), phone: val('phone'), marketingOptIn: Boolean($('#news')?.checked) },
      shipping: ship,
      billing: $('#same')?.checked ? ship : addr('bill'),
      truck: val('truck'), notes: val('notes'),
      items: ls.map(({ p, qty }) => ({ id: p.id, name: p.name, brand: p.brand, unitPrice: p.price, qty })),
      subtotal: Math.round(ls.reduce((a, l) => a + l.p.price * l.qty, 0) * 100) / 100,
      currency: 'USD', createdAt: new Date().toISOString(),
    };
  }

  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    const bad = [...form.querySelectorAll('input, select, textarea')].filter((el) => !el.closest('[hidden]') && !check(el));
    const fe = $('#form-error');
    if (bad.length) {
      fe.textContent = `Please fix ${bad.length === 1 ? 'the highlighted field' : `the ${bad.length} highlighted fields`} below.`;
      fe.hidden = false; bad[0].focus(); return;
    }
    fe.hidden = true;
    const order = buildOrder();
    const note = $('#checkout-note');
    const btn = $('#place');
    if (!window.DH_PAYMENT?.pay) {
      // No payment processor is connected yet: nothing is sent or charged, and the cart is kept.
      note.innerHTML = 'Online payment is being connected. Nothing has been charged. To place this order now, call <a class="text-link" href="tel:+19728506242">(972) 850&#8209;6242</a> or email <a class="text-link" href="mailto:sales@dieselhubusa.com">sales@dieselhubusa.com</a>.';
      return;
    }
    btn.disabled = true; btn.textContent = 'Placing order…'; note.textContent = '';
    try {
      const res = await window.DH_PAYMENT.pay(order);
      if (res?.ok) {
        Object.keys(DH.read()).forEach((id) => DH.set(Number(id), 0));
        box.innerHTML = `<div class="empty confirm"><h2>Thanks, your order is in</h2><p>Order number <strong>${DH.esc(res.orderNumber || '')}</strong>. A confirmation is on its way to ${DH.esc(order.contact.email)}.</p><a class="btn btn-primary" href="shop.html">Keep shopping</a></div>`;
        window.scrollTo(0, 0);
      } else {
        note.textContent = res?.message || 'Your payment did not go through. Check your card details and try again.';
      }
    } catch (err) {
      console.error(err);
      note.textContent = 'Something went wrong placing your order. Nothing was charged. Please try again or call us.';
    } finally {
      btn.disabled = false; btn.textContent = 'Place order';
    }
  }

  document.addEventListener('dh:cart', () => { if (!$('#checkout-form')) render(); else $('.checkout-summary').outerHTML = summary(lines()); });
  render();
})().catch((err) => { console.error(err); DH.fail('#checkout'); });
