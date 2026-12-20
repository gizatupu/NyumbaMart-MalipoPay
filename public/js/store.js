import { productArt } from './art.js';

const productImage = (p, cls = '') => (p.image
  ? `<img class="pimg ${cls}" src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy" decoding="async" />`
  : productArt(p.art, p.tone));
import { money, escapeHtml, api, toast, icon, dateTime, num, statusLabel } from './shared.js';

const view = document.getElementById('view');
const modalRoot = document.getElementById('modal-root');
const cartRoot = document.getElementById('cart-root');
const CART_KEY = 'nyumba.cart';
const CUSTOMER_KEY = 'nyumba.customer';
const WISH_KEY = 'nyumba.wishlist';
const SEEN_KEY = 'nyumba.seen';

const CATEGORY_LABELS = {
  phones: 'Phones & Tablets', 'tv-audio': 'TV & Audio', computing: 'Computing',
  appliances: 'Small Appliances', power: 'Power & Accessories',
  kitchen: 'Kitchen Appliances', cookware: 'Cookware & Dining', cleaning: 'Cleaning',
  laundry: 'Laundry', bedding: 'Bedding & Bath', storage: 'Storage & Home',
};
const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS);
const CATEGORY_ART = {
  kitchen: ['kettle', 'sage'], cookware: ['pot', 'clay'], cleaning: ['spray', 'sky'],
  laundry: ['basket', 'sand'], bedding: ['bedding', 'rose'], storage: ['box', 'slate'],
  phones: ['phone', 'sky'], 'tv-audio': ['tv', 'slate'], computing: ['laptop', 'sand'],
  appliances: ['fan', 'sage'], power: ['powerbank', 'clay'],
};
const STATUS_FLOW = ['pending', 'processing', 'packed', 'shipped', 'delivered'];

const loadList = (key) => {
  try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; }
};
const loadCart = () => loadList(CART_KEY);
const saveCart = () => localStorage.setItem(CART_KEY, JSON.stringify(state.cart));

const state = {
  products: [],
  categories: [],
  cart: loadCart(),
  wishlist: loadList(WISH_KEY),
  seen: loadList(SEEN_KEY),
  config: null,
  q: '',
  category: 'all',
  sort: 'popular',
  loading: true,
  error: null,
  checkout: null,
  receipt: null,
  trackResult: null,
  payMethod: 'card',
};

const product = (id) => state.products.find((p) => p.id === id);
const cartCount = () => state.cart.reduce((sum, item) => sum + item.qty, 0);
const cartSubtotal = () => state.cart.reduce((sum, item) => sum + (product(item.id)?.price || 0) * item.qty, 0);
const deliveryFee = () => (cartSubtotal() >= 500000 ? 0 : 25000);

function visibleProducts() {
  const q = state.q.trim().toLowerCase();
  let list = state.products.filter((p) => {
    const matchesQ = !q || `${p.name} ${p.brand} ${p.description}`.toLowerCase().includes(q);
    const matchesCat = state.category === 'all' || p.category === state.category;
    return matchesQ && matchesCat;
  });
  const sorters = {
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
    popular: (a, b) => b.reviews - a.reviews,
    new: (a, b) => state.products.indexOf(b) - state.products.indexOf(a),
  };
  return list.sort(sorters[state.sort] || sorters.popular);
}

function updateCartCount() {
  const el = document.getElementById('cart-count');
  if (el) el.textContent = cartCount();
  const wish = document.getElementById('wish-count');
  if (wish) {
    wish.textContent = state.wishlist.length;
    wish.classList.toggle('is-empty', state.wishlist.length === 0);
  }
  document.querySelectorAll('[data-action="wish"]').forEach((btn) => {
    btn.classList.toggle('is-on', state.wishlist.includes(btn.dataset.id));
    btn.setAttribute('aria-pressed', state.wishlist.includes(btn.dataset.id));
  });
}

const toggleWish = (id) => {
  const on = state.wishlist.includes(id);
  state.wishlist = on ? state.wishlist.filter((x) => x !== id) : [...state.wishlist, id];
  localStorage.setItem(WISH_KEY, JSON.stringify(state.wishlist));
  updateCartCount();
  if (location.hash.startsWith('#/saved')) renderSaved();
  toast(on ? 'Removed from saved items' : 'Saved for later');
};

const rememberSeen = (id) => {
  state.seen = [id, ...state.seen.filter((x) => x !== id)].slice(0, 8);
  localStorage.setItem(SEEN_KEY, JSON.stringify(state.seen));
};

/* ------------------------------ catalog ------------------------------ */

function renderSkeleton() {
  view.innerHTML = `
    <section class="hero"><div class="hero__copy">
      <span class="eyebrow"><span class="dot"></span> Home &amp; electronics · Nairobi</span>
      <h1>Everything for the house, <em>delivered</em>.</h1>
      <p class="hero__sub">Loading the shelf…</p>
    </div></section>
    <div class="grid">${Array.from({ length: 8 }, () => '<div class="card" style="height:290px;opacity:.5"></div>').join('')}</div>`;
}

function renderCatalog() {
  if (state.loading) return renderSkeleton();
  if (state.error) {
    view.innerHTML = `<div class="empty" style="margin-top:60px"><h3>We couldn’t load the shelf</h3>
      <p>${escapeHtml(state.error)}</p><button class="btn btn--sm" style="margin:18px auto 0" data-action="reload">Try again</button></div>`;
    return;
  }
  const heroIds = ['nunix-kettle-18', 'bedding-set-queen', 'spin-mop-360'];
  const heroCards = heroIds.map((id) => product(id)).filter(Boolean);

  view.innerHTML = `
    <section class="hero">
      <div class="hero__copy">
        <span class="eyebrow"><span class="dot"></span> Home &amp; electronics · Nairobi</span>
        <h1>Everything for the house, <em>delivered</em>.</h1>
        <p class="hero__sub">From sufuria sets to smartphones and smart TVs, shop home and electronics deals sourced from Jumia Kenya. Pay with M-Pesa or card, and get refunds handled in minutes.</p>
        <form class="hero__search" data-action="hero-search">
          <input id="hero-search" type="search" placeholder="Search phones, TVs, sufuria…" value="${escapeHtml(state.q)}" aria-label="Search products" />
          <button class="btn btn--sm" type="submit" style="padding:0 22px">Search</button>
        </form>
        <div class="hero__stats">
          <div class="hero__stat"><strong>${state.products.length}</strong><span>products in stock</span></div>
          <div class="hero__stat"><strong>Same-day</strong><span>Nairobi delivery</span></div>
          <div class="hero__stat"><strong>2.5%</strong><span>gateway fee · no surprises</span></div>
        </div>
      </div>
      <div class="hero__art" aria-hidden="true">
        <span class="hero__chip">${icon('shield', 14)} Secured by ${escapeHtml(providerLabel())}</span>
        <span class="hero__chip hero__chip--2">${icon('truck', 14)} Delivered tomorrow</span>
        ${heroCards.map((p, i) => `<figure class="hero__card ${['hero__card--big', 'hero__card--a', 'hero__card--b'][i]}">
            ${productImage(p, i === 0 ? 'pimg--big' : '')}
            <figcaption><b>${escapeHtml(p.name)}</b><span>${money(p.price)}</span></figcaption>
          </figure>`).join('')}
      </div>
    </section>

    <nav class="cat-strip" aria-label="Categories">
      <button class="cat ${state.category === 'all' ? 'is-active' : ''}" data-action="category" data-category="all">
        ${icon('box', 16)} All products <small>${state.products.length}</small>
      </button>
      ${[...state.categories].sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)).map((c) => {
        const [art, tone] = CATEGORY_ART[c.category] || ['box', 'sand'];
        return `<button class="cat ${state.category === c.category ? 'is-active' : ''}" data-action="category" data-category="${c.category}">
          <span class="cat__art">${productArt(art, tone)}</span>${escapeHtml(CATEGORY_LABELS[c.category] || c.category)} <small>${c.count}</small>
        </button>`;
      }).join('')}
    </nav>

    <div class="toolbar">
      <div>
        <div class="toolbar__title">${state.category === 'all' ? 'The whole house' : escapeHtml(CATEGORY_LABELS[state.category])}</div>
        <div class="toolbar__count"><span id="result-count">${visibleProducts().length}</span> products${state.q ? ` for “${escapeHtml(state.q)}”` : ''}</div>
      </div>
      <div class="toolbar__right">
        <select class="select" id="sort-select" aria-label="Sort products">
          <option value="popular" ${state.sort === 'popular' ? 'selected' : ''}>Most popular</option>
          <option value="price_asc" ${state.sort === 'price_asc' ? 'selected' : ''}>Price: low to high</option>
          <option value="price_desc" ${state.sort === 'price_desc' ? 'selected' : ''}>Price: high to low</option>
          <option value="rating" ${state.sort === 'rating' ? 'selected' : ''}>Top rated</option>
          <option value="new" ${state.sort === 'new' ? 'selected' : ''}>Newest</option>
        </select>
      </div>
    </div>
    <div class="grid" id="product-grid">${visibleProducts().map(productCard).join('') || emptyGrid()}</div>

    <section class="trust">
      <div class="trust__item">${icon('truck', 20)}<div><b>Nairobi same-day</b><span>Order before 2pm, delivered by evening. Free over KES 5,000.</span></div></div>
      <div class="trust__item">${icon('shield', 20)}<div><b>Refunds in minutes</b><span>Damaged or wrong item? Full or partial refund from the dashboard.</span></div></div>
      <div class="trust__item">${icon('phone', 20)}<div><b>M-Pesa or card</b><span>STK push to your phone, or Visa and Mastercard checkout.</span></div></div>
    </section>

    ${recentRail()}`;
  updateCartCount();
}

function emptyGrid() {
  return `<div class="empty" style="grid-column:1/-1"><h3>Nothing matches that search</h3>
    <p>Try “kettle”, “sufuria” or browse a category above.</p>
    <button class="btn btn--sm" style="margin:18px auto 0" data-action="reset-filters">Clear filters</button></div>`;
}

function productCard(p) {
  const discount = p.compare_at ? Math.round((1 - p.price / p.compare_at) * 100) : 0;
  const low = p.stock > 0 && p.stock <= 8;
  return `<article class="card" data-action="open-product" data-id="${p.id}" tabindex="0" role="button" aria-label="${escapeHtml(p.name)}">
    <div class="card__media">
      ${productImage(p)}
      ${p.badge ? `<span class="card__badge">${escapeHtml(p.badge)}</span>` : discount >= 10 ? `<span class="card__badge card__badge--sale">-${discount}%</span>` : ''}
      <button class="card__quick" data-action="add" data-id="${p.id}" aria-label="Add ${escapeHtml(p.name)} to cart">${icon('plus', 17)}</button>
      <button class="card__wish ${state.wishlist.includes(p.id) ? 'is-on' : ''}" data-action="wish" data-id="${p.id}"
        aria-label="Save ${escapeHtml(p.name)} for later" aria-pressed="${state.wishlist.includes(p.id)}">${icon('heart', 16)}</button>
    </div>
    <div class="card__body">
      <span class="card__brand">${escapeHtml(p.brand)}</span>
      <h3 class="card__name">${escapeHtml(p.name)}</h3>
      <p class="card__desc">${escapeHtml(p.description)}</p>
      <div class="card__rating"><span class="star">${icon('star', 13)}</span> ${p.rating.toFixed(1)} <span style="color:var(--ink-3)">(${num(p.reviews)})</span></div>
      <div class="card__price"><strong>${money(p.price)}</strong>${p.compare_at ? `<s>${money(p.compare_at)}</s>` : ''}</div>
      <div class="card__stock ${low ? 'low' : ''}">${p.stock > 0 ? (low ? `Only ${p.stock} left` : 'In stock') : 'Out of stock'}</div>
    </div>
  </article>`;
}

function renderGrid() {
  const grid = document.getElementById('product-grid');
  if (!grid) return renderCatalog();
  grid.innerHTML = visibleProducts().map(productCard).join('') || emptyGrid();
  const count = document.getElementById('result-count');
  if (count) count.textContent = visibleProducts().length;
}

/* ------------------------------ product modal ------------------------------ */

function openProduct(id) {
  const p = product(id);
  if (!p) return;
  rememberSeen(id);
  const discount = p.compare_at ? Math.round((1 - p.price / p.compare_at) * 100) : 0;
  modalRoot.innerHTML = `
    <div class="modal-wrap" data-action="close-modal">
      <div class="product-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(p.name)}">
        <div class="product-modal__media">
          <button class="close-btn product-modal__close" data-action="close-modal" aria-label="Close">${icon('close', 18)}</button>
          ${productImage(p)}
          ${p.image_credit ? `<a class="img-credit" href="${p.image_credit.source}" target="_blank" rel="noopener">Photo: ${escapeHtml(p.image_credit.creator)} · ${escapeHtml(p.image_credit.license)}</a>` : ''}
        </div>
        <div class="product-modal__body">
          <span class="card__brand">${escapeHtml(p.brand)} · ${escapeHtml(CATEGORY_LABELS[p.category] || p.category)}</span>
          <h2>${escapeHtml(p.name)}</h2>
          <div class="card__rating"><span class="star">${icon('star', 14)}</span> ${p.rating.toFixed(1)} · ${num(p.reviews)} reviews · SKU ${escapeHtml(p.sku)}</div>
          <div class="price-row">
            <strong>${money(p.price)}</strong>
            ${p.compare_at ? `<s>${money(p.compare_at)}</s><span class="save">Save ${discount}%</span>` : ''}
          </div>
          <p class="modal-desc">${escapeHtml(p.description)}</p>
          <ul class="specs">${p.specs.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
          <div class="modal-buy">
            <div class="qty">
              <button data-action="modal-qty" data-delta="-1" aria-label="Decrease quantity">${icon('minus', 15)}</button>
              <span id="modal-qty">1</span>
              <button data-action="modal-qty" data-delta="1" aria-label="Increase quantity">${icon('plus', 15)}</button>
            </div>
            <button class="btn" data-action="add" data-id="${p.id}" data-qty-from="modal" ${p.stock === 0 ? 'disabled' : ''}>
              ${icon('bag', 17)} ${p.stock === 0 ? 'Out of stock' : 'Add to cart'}
            </button>
          </div>
          <div class="modal-note">${icon('truck', 14)} Delivered in Nairobi tomorrow · ${p.stock} in stock</div>
          <a class="jumia-link" href="${p.jumia_url}" target="_blank" rel="noopener">${icon('external', 13)} Compare this listing on Jumia.co.ke</a>
        </div>
      </div>
    </div>`;
  requestAnimationFrame(() => modalRoot.querySelector('.modal-wrap')?.classList.add('is-open'));
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  const wrap = modalRoot.querySelector('.modal-wrap');
  if (!wrap) return;
  wrap.classList.remove('is-open');
  setTimeout(() => { modalRoot.innerHTML = ''; }, 180);
  if (!cartRoot.querySelector('.drawer.is-open')) document.body.style.overflow = '';
}

/* ------------------------------ cart ------------------------------ */

function addToCart(id, qty = 1) {
  const p = product(id);
  if (!p || p.stock === 0) return;
  const line = state.cart.find((item) => item.id === id);
  const nextQty = (line?.qty || 0) + qty;
  if (nextQty > p.stock) {
    toast(`Only ${p.stock} left in stock`, 'error');
    return;
  }
  if (line) line.qty = nextQty; else state.cart.push({ id, qty });
  saveCart();
  updateCartCount();
  toast(`${p.name} added to cart`);
  if (cartRoot.querySelector('.drawer.is-open')) renderCart(true);
}

function setQty(id, qty) {
  const p = product(id);
  const line = state.cart.find((item) => item.id === id);
  if (!line) return;
  if (qty <= 0) return removeFromCart(id);
  line.qty = Math.min(qty, p?.stock || 99);
  saveCart();
  updateCartCount();
  renderCart(true);
}

function removeFromCart(id) {
  state.cart = state.cart.filter((item) => item.id !== id);
  saveCart();
  updateCartCount();
  renderCart(true);
}

function openCart() {
  renderCart();
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  const backdrop = cartRoot.querySelector('.backdrop');
  const drawer = cartRoot.querySelector('.drawer');
  backdrop?.classList.remove('is-open');
  drawer?.classList.remove('is-open');
  setTimeout(() => { cartRoot.innerHTML = ''; }, 300);
  if (!modalRoot.querySelector('.modal-wrap')) document.body.style.overflow = '';
}

function renderCart(keepOpen = false) {
  if (state.cart.length === 0) {
    cartRoot.innerHTML = `
      <div class="backdrop is-open" data-action="close-cart"></div>
      <aside class="drawer is-open" aria-label="Shopping cart">
        <div class="drawer__head"><h3>Your cart</h3><button class="close-btn" data-action="close-cart" aria-label="Close">${icon('close', 18)}</button></div>
        <div class="drawer__body">
          <div class="empty" style="margin-top:40px">
            <h3>Your cart is empty</h3><p>Add a kettle, a sufuria set or a spin mop to get started.</p>
            <button class="btn btn--sm" style="margin:18px auto 0" data-action="close-cart">Browse products</button>
          </div>
        </div>
      </aside>`;
    return;
  }

  const subtotal = cartSubtotal();
  const shipping = deliveryFee();
  const remaining = 500000 - subtotal;
  const progress = Math.min(100, (subtotal / 500000) * 100);

  cartRoot.innerHTML = `
    <div class="backdrop is-open" data-action="close-cart"></div>
    <aside class="drawer is-open" aria-label="Shopping cart">
      <div class="drawer__head">
        <h3>Your cart <span style="font-family:var(--sans);font-size:13px;color:var(--ink-3);font-weight:400">· ${cartCount()} item${cartCount() === 1 ? '' : 's'}</span></h3>
        <button class="close-btn" data-action="close-cart" aria-label="Close">${icon('close', 18)}</button>
      </div>
      <div class="drawer__body">
        ${remaining > 0
          ? `<div class="ship-meter">Add <b>${money(remaining)}</b> more for free Nairobi delivery
               <div class="ship-meter__bar"><i style="width:${progress}%"></i></div></div>`
          : `<div class="ship-meter">${icon('check', 13)} Free Nairobi delivery unlocked</div>`}
        ${state.cart.map((item) => {
          const p = product(item.id);
          if (!p) return '';
          return `<div class="line-item">
            <div class="line-item__art">${productImage(p)}</div>
            <div class="line-item__body">
              <b>${escapeHtml(p.name)}</b>
              <div class="line-item__meta">${escapeHtml(p.brand)} · ${money(p.price)} each</div>
              <div class="line-item__row">
                <div class="qty">
                  <button data-action="qty" data-id="${p.id}" data-delta="-1" aria-label="Decrease">${icon('minus', 14)}</button>
                  <span>${item.qty}</span>
                  <button data-action="qty" data-id="${p.id}" data-delta="1" aria-label="Increase">${icon('plus', 14)}</button>
                </div>
                <span class="line-item__price">${money(p.price * item.qty)}</span>
              </div>
              <button class="link-btn" data-action="remove" data-id="${p.id}" style="margin-top:8px">Remove</button>
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="drawer__foot">
        <div class="totals">
          <div><span>Subtotal</span><span>${money(subtotal)}</span></div>
          <div><span>Delivery (Nairobi)</span><span>${shipping === 0 ? 'Free' : money(shipping)}</span></div>
          <div class="total"><span>Total</span><span>${money(subtotal + shipping)}</span></div>
        </div>
        <button class="btn" data-action="checkout">${icon('lock', 16)} Checkout · ${money(subtotal + shipping)}</button>
        <div class="secure-note">${icon('shield', 13)} Secured by Malipo Pay · M-Pesa & card</div>
      </div>
    </aside>`;
  if (!keepOpen) requestAnimationFrame(() => {
    cartRoot.querySelector('.backdrop')?.classList.add('is-open');
    cartRoot.querySelector('.drawer')?.classList.add('is-open');
  });
}

/* ------------------------------ checkout ------------------------------ */

function savedCustomer() {
  try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || '{}'); } catch { return {}; }
}

function renderCheckout() {
  if (state.cart.length === 0) {
    view.innerHTML = `<div class="empty" style="margin-top:60px"><h3>Your cart is empty</h3>
      <p>Add a few essentials before checking out.</p>
      <a class="btn btn--sm" href="#/" style="margin:18px auto 0">Browse products</a></div>`;
    return;
  }
  const c = savedCustomer();
  const subtotal = cartSubtotal();
  const shipping = deliveryFee();
  const total = subtotal + shipping;

  view.innerHTML = `
    <div class="checkout">
      <div class="checkout__head">
        <a class="icon-btn" href="#/" aria-label="Back to shop">${icon('arrow', 16)}</a>
        <div><h1>Checkout</h1><p>Two minutes to a tidier house. Secure payment by ${escapeHtml(providerLabel())}.</p></div>
      </div>
      <form class="checkout__grid" id="checkout-form" novalidate>
        <div>
          <section class="panel">
            <div class="panel__head"><span class="panel__num">1</span><h3>Contact & delivery</h3></div>
            <div class="field-grid">
              <div class="field field--full"><label for="f-name">Full name</label><input id="f-name" name="name" value="${escapeHtml(c.name || '')}" placeholder="Wanjiku Kamau" autocomplete="name" /></div>
              <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" value="${escapeHtml(c.email || '')}" placeholder="you@example.com" autocomplete="email" /></div>
              <div class="field"><label for="f-phone">Phone</label><input id="f-phone" name="phone" value="${escapeHtml(c.phone || '')}" placeholder="0712 345 678" autocomplete="tel" /></div>
              <div class="field"><label for="f-county">County</label>
                <select id="f-county" name="county">
                  ${['Nairobi', 'Kiambu', 'Machakos', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Nyeri', 'Thika', 'Malindi']
                    .map((x) => `<option ${c.county === x ? 'selected' : ''}>${x}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label for="f-address">Delivery address</label><input id="f-address" name="address" value="${escapeHtml(c.address || '')}" placeholder="Estate, street, house no." /></div>
              <div class="field field--full"><label for="f-notes">Delivery notes <span style="color:var(--ink-3);font-weight:400">(optional)</span></label><input id="f-notes" name="notes" placeholder="Call on arrival, gate code…" /></div>
            </div>
          </section>

          <section class="panel" id="payment-section">
            <div class="panel__head"><span class="panel__num">2</span><h3>Payment</h3></div>
            <div class="pay-tabs">
              <button type="button" class="pay-tab ${state.payMethod === 'card' ? 'is-active' : ''}" data-action="pay-tab" data-method="card">
                ${icon('card', 19)}<span>Card<small>Visa · Mastercard</small></span>
              </button>
              <button type="button" class="pay-tab ${state.payMethod === 'mpesa' ? 'is-active' : ''}" data-action="pay-tab" data-method="mpesa">
                ${icon('phone', 19)}<span>M-Pesa<small>STK push to your phone</small></span>
              </button>
            </div>

            <div id="pay-card" style="display:${state.payMethod === 'card' ? 'block' : 'none'}">
              <div class="card-preview">
                <div class="card-preview__top"><span>Malipo Pay</span><span id="preview-brand">Card</span></div>
                <div class="card-preview__num" id="preview-number">•••• •••• •••• ••••</div>
                <div class="card-preview__bottom"><span id="preview-name">Your name</span><span id="preview-exp">MM/YY</span></div>
              </div>
              <div class="field-grid">
                <div class="field field--full"><label for="card-number">Card number</label><input id="card-number" inputmode="numeric" autocomplete="cc-number" placeholder="4242 4242 4242 4242" /></div>
                <div class="field"><label for="card-exp">Expiry</label><input id="card-exp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" maxlength="5" /></div>
                <div class="field"><label for="card-cvc">CVC</label><input id="card-cvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="4" /></div>
                <div class="field field--full"><label for="card-name">Name on card</label><input id="card-name" autocomplete="cc-name" placeholder="WANJIKU KAMAU" /></div>
              </div>
              <div class="test-cards">
                <b>Demo cards</b> — no real money moves. Try
                <button type="button" data-action="fill-card" data-number="4242424242424242">4242 4242 4242 4242</button> (succeeds),
                <button type="button" data-action="fill-card" data-number="4000000000003220">4000 0000 0000 3220</button> (3-D Secure),
                <button type="button" data-action="fill-card" data-number="4000000000000002">4000 0000 0000 0002</button> (declined).
              </div>
            </div>

            <div id="pay-mpesa" style="display:${state.payMethod === 'mpesa' ? 'block' : 'none'}">
              <div class="field">
                <label for="mpesa-phone">M-Pesa phone number</label>
                <input id="mpesa-phone" inputmode="tel" value="${escapeHtml(c.phone || '')}" placeholder="0712 345 678" />
                <span class="hint">We will send an STK push. Enter your M-Pesa PIN on the prompt to authorise ${money(total)}.</span>
              </div>
              <div class="test-cards" style="margin-top:14px">${icon('phone', 13)} In this demo the phone prompt is simulated — press <b>Enter PIN</b> in the pop-up to authorise.</div>
            </div>

            <div class="form-error" id="form-error" role="alert">${icon('alert', 15)}<span id="form-error-text"></span></div>
            <button class="btn" type="submit" id="pay-button" style="margin-top:16px">
              ${icon('lock', 16)} Pay ${money(total)} with ${state.payMethod === 'card' ? 'card' : 'M-Pesa'}
            </button>
            <div class="secure-note">${icon('shield', 13)} 256-bit encryption · Refunds handled by ${escapeHtml(providerLabel())}</div>
          </section>
        </div>

        <aside class="panel summary">
          <div class="panel__head"><h3 style="font-family:var(--serif);font-size:20px">Order summary</h3></div>
          <div class="summary__items">
            ${state.cart.map((item) => {
              const p = product(item.id);
              return `<div class="summary__item">
                <span class="thumb">${productImage(p)}</span>
                <div><b>${escapeHtml(p.name)}</b><small>${escapeHtml(p.brand)} · Qty ${item.qty}</small></div>
                <span class="amt">${money(p.price * item.qty)}</span>
              </div>`;
            }).join('')}
          </div>
          <div class="totals">
            <div><span>Subtotal</span><span>${money(subtotal)}</span></div>
            <div><span>Delivery</span><span>${shipping === 0 ? 'Free' : money(shipping)}</span></div>
            <div><span>VAT (16%, included)</span><span>${money(Math.round(total - total / 1.16))}</span></div>
            <div class="total"><span>Total</span><span>${money(total)}</span></div>
          </div>
          <div class="secure-note" style="justify-content:flex-start">${icon('truck', 13)} Delivered to ${escapeHtml(c.county || 'Nairobi')} in 1–2 days</div>
        </aside>
      </form>
    </div>`;

  bindCheckout();
}

const providerLabel = () => state.config?.payment?.label || 'Malipo Pay';

function applyHostedPayment() {
  const section = document.getElementById('payment-section');
  if (!section) return;
  const total = cartSubtotal() + deliveryFee();
  const payment = state.config.payment;
  const modeNote = payment.mode === 'live'
    ? 'Live keys are active: this charges a real card or M-Pesa wallet.'
    : 'Test keys are active: Paystack test cards only, no real money moves.';

  section.innerHTML = `
    <div class="panel__head"><span class="panel__num">2</span><h3>Payment</h3></div>
    <div class="hosted-pay">
      <div class="hosted-pay__brand">
        <span class="hosted-pay__mark">${icon('lock', 15)}</span>
        <b>${escapeHtml(payment.label)}</b>
        <span class="hosted-pay__tag">Hosted checkout</span>
      </div>
      <p>Pressing pay sends you to Paystack to settle <b>${money(total)}</b> with a card, M-Pesa or bank transfer. Card details are entered on Paystack's page — NyumbaMart never stores them.</p>
      <ul class="hosted-pay__list">
        <li>${icon('check', 14)} 3-D Secure and the M-Pesa STK push are handled by Paystack</li>
        <li>${icon('check', 14)} Refunds are sent back through Paystack and land on your statement</li>
        <li>${icon('check', 14)} ${escapeHtml(modeNote)}</li>
      </ul>
    </div>
    <div class="form-error" id="form-error" role="alert">${icon('alert', 15)}<span id="form-error-text"></span></div>
    <button class="btn" type="submit" id="pay-button" style="margin-top:16px">
      ${icon('lock', 16)} Pay ${money(total)} with ${escapeHtml(payment.label)}
    </button>
    <div class="secure-note">${icon('shield', 13)} PCI-DSS compliant checkout · webhook-confirmed payments</div>`;
}

function bindCheckout() {
  if (state.config?.payment?.hosted_checkout) applyHostedPayment();
  const number = document.getElementById('card-number');
  const exp = document.getElementById('card-exp');
  const cvc = document.getElementById('card-cvc');
  const name = document.getElementById('card-name');

  number?.addEventListener('input', () => {
    const digits = number.value.replace(/\D/g, '').slice(0, 19);
    number.value = digits.replace(/(.{4})/g, '$1 ').trim();
    document.getElementById('preview-number').textContent = (digits.replace(/(.{4})/g, '$1 ').trim() || '•••• •••• •••• ••••');
    document.getElementById('preview-brand').textContent =
      /^4/.test(digits) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(digits) ? 'Mastercard' : /^3[47]/.test(digits) ? 'Amex' : 'Card';
  });
  exp?.addEventListener('input', () => {
    let v = exp.value.replace(/\D/g, '').slice(0, 4);
    if (v.length >= 3) v = `${v.slice(0, 2)}/${v.slice(2)}`;
    exp.value = v;
    document.getElementById('preview-exp').textContent = v || 'MM/YY';
  });
  cvc?.addEventListener('input', () => { cvc.value = cvc.value.replace(/\D/g, '').slice(0, 4); });
  name?.addEventListener('input', () => {
    document.getElementById('preview-name').textContent = name.value.toUpperCase() || 'Your name';
  });
  document.getElementById('checkout-form')?.addEventListener('submit', submitOrder);
}

function showError(message) {
  const box = document.getElementById('form-error');
  const text = document.getElementById('form-error-text');
  if (!box || !text) return toast(message, 'error');
  text.textContent = message;
  box.classList.add('is-visible');
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function showProcessing(title, sub) {
  const node = document.createElement('div');
  node.className = 'processing';
  node.id = 'processing';
  node.innerHTML = `<div class="processing__box"><div class="spinner"></div><b>${escapeHtml(title)}</b><span>${escapeHtml(sub)}</span></div>`;
  document.body.appendChild(node);
}
const hideProcessing = () => document.getElementById('processing')?.remove();

const readCard = () => {
  const [mm, yy] = (document.getElementById('card-exp')?.value || '').split('/');
  return {
    number: document.getElementById('card-number')?.value || '',
    exp_month: Number(mm || 0),
    exp_year: Number(yy || 0),
    cvc: document.getElementById('card-cvc')?.value || '',
    name: document.getElementById('card-name')?.value || '',
  };
};

async function submitOrder(event) {
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  const phone = (data.phone || '').replace(/\s/g, '');
  if (!data.name || data.name.trim().length < 2) return showError('Enter the recipient’s full name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email || '')) return showError('Enter a valid email address.');
  if (!/^(\+?254|0)[17]\d{8}$/.test(phone)) return showError('Enter a valid Kenyan phone number, e.g. 0712 345 678.');
  if (!data.address || data.address.trim().length < 4) return showError('Add a delivery address so the rider can find you.');
  const hosted = Boolean(state.config?.payment?.hosted_checkout);
  if (!hosted && state.payMethod === 'card') {
    const card = readCard();
    if (card.number.replace(/\D/g, '').length < 12) return showError('Enter a valid card number, or use a demo card below.');
    if (!card.exp_month || !card.exp_year) return showError('Enter the card expiry as MM/YY.');
    if (card.cvc.length < 3) return showError('Enter the 3-digit CVC on the back of the card.');
  }

  localStorage.setItem(CUSTOMER_KEY, JSON.stringify({
    name: data.name, email: data.email, phone: data.phone, county: data.county, address: data.address,
  }));

  const button = document.getElementById('pay-button');
  const brand = hosted ? providerLabel() : 'Malipo Pay';
  if (button) { button.disabled = true; button.textContent = `Contacting ${brand}…`; }
  showProcessing('Confirming your order', `Creating a payment with ${brand}…`);

  try {
    let order = state.checkout?.order;
    let payment;
    if (order && ['pending', 'failed'].includes(order.status)) {
      const res = await api(`/api/orders/${order.id}/payment`, { method: 'POST', body: { method: state.payMethod } });
      payment = res.payment;
      order = res.order;
    } else {
      const res = await api('/api/checkout', {
        method: 'POST',
        body: {
          customer: { name: data.name, email: data.email, phone: data.phone },
          items: state.cart,
          county: data.county,
          address: data.address,
          notes: data.notes,
          method: state.payMethod,
        },
      });
      order = res.order;
      payment = res.payment;
    }
    state.checkout = { order, payment };

    if (hosted) {
      if (!payment.checkout_url) throw new Error('The payment provider did not return a checkout link. Try again.');
      sessionStorage.setItem('nyumba.pendingOrder', JSON.stringify({
        paymentId: payment.id, number: order.number, email: order.email,
      }));
      window.location.assign(payment.checkout_url);
      return;
    }

    if (state.payMethod === 'card') await payWithCard(payment.id);
    else await startMpesa(payment.id, data.phone);
  } catch (error) {
    hideProcessing();
    if (button) { button.disabled = false; button.innerHTML = `${icon('lock', 16)} Try payment again`; }
    showError(error.message);
  }
}

async function payWithCard(paymentId) {
  const card = readCard();
  const result = await api(`/api/payments/${paymentId}/confirm-card`, { method: 'POST', body: { card } });
  if (result.requires_action) {
    hideProcessing();
    open3ds(result.payment, result.requires_action);
    return;
  }
  if (result.declined) {
    hideProcessing();
    resetPayButton();
    showError(result.payment.failure_message || 'The card was declined.');
    return;
  }
  await completeOrder(result.payment);
}

function resetPayButton() {
  const button = document.getElementById('pay-button');
  if (!button) return;
  button.disabled = false;
  const total = cartSubtotal() + deliveryFee();
  button.innerHTML = `${icon('lock', 16)} Pay ${money(total)} with ${state.payMethod === 'card' ? 'card' : 'M-Pesa'}`;
}

function open3ds(payment, action) {
  modalRoot.innerHTML = `
    <div class="modal-wrap">
      <div class="sheet" role="dialog" aria-modal="true" aria-label="3-D Secure authentication">
        <div class="sheet__brand">${icon('shield', 14)} Malipo Pay · 3-D Secure</div>
        <h3>Verify your card</h3>
        <p>Your bank wants to confirm this payment of <b>${money(payment.amount)}</b> with your ${escapeHtml(action.brand)} ending ${escapeHtml(action.last4)}.</p>
        <div style="margin:20px auto;max-width:260px;background:#fbf7ee;border:1px dashed var(--line);border-radius:12px;padding:14px;font-size:12px;color:var(--ink-2)">
          A one-time code was sent to the phone registered to this card. In this demo, choose the outcome below.
        </div>
        <div class="sheet__actions">
          <button class="btn" data-action="3ds" data-success="1" data-id="${payment.id}">${icon('check', 16)} Authorise payment</button>
          <button class="btn btn--danger" data-action="3ds" data-success="0" data-id="${payment.id}">Fail authentication</button>
        </div>
      </div>
    </div>`;
  requestAnimationFrame(() => modalRoot.querySelector('.modal-wrap')?.classList.add('is-open'));
  document.body.style.overflow = 'hidden';
}

async function resolve3ds(id, success) {
  showProcessing(success ? 'Authorising payment' : 'Authentication failed', 'Waiting for the bank…');
  try {
    const result = await api(`/api/payments/${id}/3ds`, { method: 'POST', body: { success } });
    if (success && result.payment.status === 'succeeded') {
      closeModal();
      await completeOrder(result.payment);
    } else {
      hideProcessing();
      closeModal();
      resetPayButton();
      showError(result.payment?.failure_message || 'Authentication failed. Try another card.');
    }
  } catch (error) {
    hideProcessing();
    closeModal();
    showError(error.message);
  }
}

async function startMpesa(paymentId, phone) {
  let result;
  try {
    result = await api(`/api/payments/${paymentId}/mpesa`, { method: 'POST', body: { phone } });
  } catch (error) {
    hideProcessing();
    resetPayButton();
    showError(error.message);
    return;
  }
  hideProcessing();
  openStk(result.payment, result.next_action);
}

function openStk(payment, action) {
  modalRoot.innerHTML = `
    <div class="modal-wrap">
      <div class="sheet" role="dialog" aria-modal="true" aria-label="M-Pesa STK push">
        <div class="sheet__brand">${icon('phone', 14)} Malipo Pay · M-Pesa</div>
        <h3>Check your phone</h3>
        <p>An M-Pesa request for <b>${money(payment.amount)}</b> was sent to <b>${escapeHtml(action.phone)}</b>.</p>
        <div class="phone">
          <div class="phone__screen">
            <span class="phone__top">M-PESA · Safaricom</span>
            <span class="phone__title">NyumbaMart</span>
            <span class="phone__msg">Pay KES ${(payment.amount / 100).toLocaleString('en-KE')} to NyumbaMart Ltd, Paybill 247247, Account 88021?</span>
            <div class="pin-dots" id="pin-dots"><i></i><i></i><i></i><i></i></div>
            <button class="phone__btn" data-action="stk-enter" data-id="${payment.id}">Enter M-Pesa PIN</button>
            <button class="phone__cancel" data-action="stk-cancel">Cancel</button>
            <span class="stk-status" id="stk-status">Request expires in 60 seconds</span>
          </div>
        </div>
        <div class="sheet__actions">
          <button class="btn btn--ghost" data-action="stk-cancel">I’ll pay later</button>
        </div>
      </div>
    </div>`;
  requestAnimationFrame(() => modalRoot.querySelector('.modal-wrap')?.classList.add('is-open'));
  document.body.style.overflow = 'hidden';
}

async function enterMpesaPin(id) {
  const dots = document.querySelectorAll('#pin-dots i');
  const status = document.getElementById('stk-status');
  const button = document.querySelector('[data-action="stk-enter"]');
  if (button) button.disabled = true;
  for (let i = 0; i < dots.length; i++) {
    await new Promise((r) => setTimeout(r, 220));
    dots[i].classList.add('on');
    if (status) status.textContent = 'Sending…';
  }
  showProcessing('Confirming M-Pesa payment', 'Waiting for the Safaricom confirmation…');
  try {
    const result = await api(`/api/payments/${id}/mpesa/complete`, { method: 'POST' });
    closeModal();
    await completeOrder(result.payment);
  } catch (error) {
    hideProcessing();
    closeModal();
    resetPayButton();
    showError(error.message);
  }
}

function cancelStk() {
  closeModal();
  hideProcessing();
  resetPayButton();
  showError('M-Pesa payment was not completed. Press pay again to retry.');
}

async function completeOrder(payment) {
  hideProcessing();
  const order = state.checkout?.order;
  if (!order) return;
  state.cart = [];
  saveCart();
  updateCartCount();

  let receipt = null;
  try {
    const res = await api(`/api/orders/${order.number}?email=${encodeURIComponent(order.email)}`);
    receipt = res.order;
  } catch { /* fall back to the checkout response */ }
  state.receipt = receipt || {
    ...order, payment: { ...payment, status: 'succeeded' }, items: [], total: payment.amount,
  };
  sessionStorage.setItem('nyumba.lastOrder', JSON.stringify({ number: order.number, email: order.email }));
  state.checkout = null;
  state.trackResult = null;
  location.hash = `#/order/${order.number}`;
  toast('Payment received — thank you!');
}

/* ------------------------------ receipt & tracking ------------------------------ */

async function renderOrder(number) {
  let receipt = state.receipt?.number === number ? state.receipt : null;
  if (!receipt) {
    try {
      const last = JSON.parse(sessionStorage.getItem('nyumba.lastOrder') || 'null');
      if (last?.number === number) {
        const res = await api(`/api/orders/${number}?email=${encodeURIComponent(last.email)}`);
        receipt = res.order;
        state.receipt = receipt;
      }
    } catch { /* ignore */ }
  }
  if (!receipt) {
    view.innerHTML = `<div class="track">
      <h1>Find your receipt</h1>
      <p>Enter the order number and the email you used at checkout.</p>
      ${trackForm(number, '')}
    </div>`;
    bindTrackForm();
    return;
  }

  const payment = receipt.payment || {};
  const methodLabel = payment.method === 'mpesa'
    ? `M-Pesa · ${escapeHtml(payment.mpesa_receipt || '')}`
    : `${escapeHtml(payment.card_brand || 'Card')} ···· ${escapeHtml(payment.card_last4 || '')}`;

  view.innerHTML = `
    <div class="success">
      <div class="success__hero">
        <div class="success__tick">${icon('check', 30)}</div>
        <h1>Payment received</h1>
        <p>Thank you, ${escapeHtml((receipt.customer_name || '').split(' ')[0] || 'friend')}. We’re packing order <b>${escapeHtml(receipt.number)}</b> for delivery to ${escapeHtml(receipt.county || 'Nairobi')}.</p>
      </div>
      <div class="receipt">
        <div class="receipt__head">
          <div><small>Order</small><b>${escapeHtml(receipt.number)}</b></div>
          <div><small>Payment</small><b>${methodLabel}</b></div>
          <div><small>Status</small><b><span class="pill">${escapeHtml(statusLabel(payment.status || receipt.status))}</span></b></div>
          <div><small>Date</small><b>${escapeHtml(dateTime(receipt.created_at))}</b></div>
        </div>
        <div class="receipt__body">
          ${(receipt.items || []).map((item) => `<div class="receipt__item">
            <span class="thumb">${item.image ? `<img class="pimg" src="${item.image}" alt="${escapeHtml(item.name)}" loading="lazy" />` : productArt(item.art, item.tone)}</span>
            <div><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.brand)} · Qty ${item.qty}</small></div>
            <span class="amt">${money(item.price * item.qty)}</span>
          </div>`).join('')}
          <div class="receipt__row" style="margin-top:10px"><span>Subtotal</span><span>${money(receipt.subtotal)}</span></div>
          <div class="receipt__row"><span>Delivery</span><span>${receipt.shipping === 0 ? 'Free' : money(receipt.shipping)}</span></div>
          <div class="receipt__row total"><span>Total paid</span><span>${money(receipt.total)}</span></div>
          <div class="receipt__row"><span>Payment reference</span><span style="font-family:ui-monospace,monospace;font-size:12px">${escapeHtml(payment.id || '—')}</span></div>
          <div class="receipt__row"><span>Deliver to</span><span>${escapeHtml(receipt.address || '')}, ${escapeHtml(receipt.county || '')}</span></div>
          ${payment.refunded_amount ? `<div class="receipt__row"><span>Refunded</span><span style="color:var(--clay);font-weight:600">${money(payment.refunded_amount)}</span></div>` : ''}
        </div>
      </div>
      <div class="success__actions">
        <a class="btn" href="#/">Continue shopping</a>
        <a class="btn btn--ghost" href="#/track" data-action="prefill-track" data-number="${escapeHtml(receipt.number)}" data-email="${escapeHtml(receipt.email)}">${icon('truck', 16)} Track this order</a>
        <button class="btn btn--ghost" data-action="print-receipt">${icon('download', 16)} Print receipt</button>
      </div>
    </div>`;
}

function trackForm(number = '', email = '') {
  return `<form class="panel" id="track-form" style="max-width:520px">
    <div class="field"><label for="t-number">Order number</label><input id="t-number" name="number" value="${escapeHtml(number)}" placeholder="NYM-260214-1234" /></div>
    <div class="field" style="margin-top:12px"><label for="t-email">Email used at checkout</label><input id="t-email" name="email" type="email" value="${escapeHtml(email)}" placeholder="you@example.com" /></div>
    <div class="form-error" id="form-error" role="alert">${icon('alert', 15)}<span id="form-error-text"></span></div>
    <button class="btn" type="submit" style="margin-top:16px">${icon('search', 16)} Find my order</button>
  </form>`;
}

function renderTrack() {
  const last = (() => { try { return JSON.parse(sessionStorage.getItem('nyumba.lastOrder') || 'null'); } catch { return null; } })();
  view.innerHTML = `
    <div class="track">
      <h1>Track your order</h1>
      <p>Enter your order number and email to see delivery progress and payment status.</p>
      ${trackForm(state.trackResult?.number || last?.number || '', last?.email || '')}
      <div id="track-result">${state.trackResult ? trackResultHtml(state.trackResult) : ''}</div>
    </div>`;
  bindTrackForm();
}

function bindTrackForm() {
  document.getElementById('track-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    try {
      const res = await api(`/api/orders/${encodeURIComponent(data.number.trim())}?email=${encodeURIComponent(data.email.trim())}`);
      state.trackResult = res.order;
      const holder = document.getElementById('track-result');
      if (holder) holder.innerHTML = trackResultHtml(res.order);
      else renderTrack();
    } catch (error) {
      const box = document.getElementById('form-error');
      if (box) {
        document.getElementById('form-error-text').textContent = error.message;
        box.classList.add('is-visible');
      } else toast(error.message, 'error');
    }
  });
}

function trackResultHtml(order) {
  const payment = order.payment || {};
  const flow = ['pending', 'processing', 'packed', 'shipped', 'delivered'];
  const current = flow.indexOf(order.status);
  const closed = ['cancelled', 'refunded'].includes(order.status);
  return `<div class="panel" style="margin-top:22px">
    <div class="panel__head" style="justify-content:space-between">
      <div><h3 style="font-family:var(--serif);font-size:20px">${escapeHtml(order.number)}</h3>
        <span style="font-size:12.5px;color:var(--ink-3)">Placed ${escapeHtml(dateTime(order.created_at))} · ${money(order.total)}</span></div>
      <span class="pill ${closed ? 'pill--amber' : ''}">${escapeHtml(statusLabel(order.status))}</span>
    </div>
    ${closed ? `<div class="form-error is-visible" style="display:flex">${icon('alert', 15)}<span>This order is ${escapeHtml(order.status)}. ${payment.refunded_amount ? `Refunded ${money(payment.refunded_amount)} to your ${payment.method === 'mpesa' ? 'M-Pesa' : 'card'}.` : ''}</span></div>` : ''}
    <ul class="timeline">
      ${flow.map((step, i) => {
        const done = i <= current;
        const stateClass = i < current ? 'done' : i === current ? 'current' : '';
        return `<li class="${stateClass}">
          <span class="timeline__dot">${done ? icon('check', 13) : ''}</span>
          <div><b>${escapeHtml(statusLabel(step))}</b><span>${i === 0 ? `Order placed ${dateTime(order.created_at)}` : i === current ? `Updated ${dateTime(order.updated_at)}` : 'Pending'}</span></div>
        </li>`;
      }).join('')}
    </ul>
    <div class="receipt__row" style="border-top:1px solid var(--line);padding-top:12px">
      <span>Payment</span><span>${payment.method === 'mpesa' ? 'M-Pesa' : `${escapeHtml(payment.card_brand || 'Card')} ···· ${escapeHtml(payment.card_last4 || '')}`} · ${escapeHtml(statusLabel(payment.status || 'pending'))}</span>
    </div>
    <div class="receipt__row"><span>Delivering to</span><span>${escapeHtml(order.address || '')}, ${escapeHtml(order.county || '')}</span></div>
  </div>`;
}

/* ------------------------------ saved & recently viewed ------------------------------ */

function renderSaved() {
  const items = state.wishlist.map(product).filter(Boolean);
  view.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Saved for later</h1>
        <p>${items.length ? `${items.length} ${items.length === 1 ? 'item' : 'items'} kept aside. They stay on this device until you remove them.` : 'Tap the heart on any product to keep it here.'}</p>
      </div>
      ${items.length ? `<button class="btn btn--ghost btn--sm" data-action="wish-clear">${icon('trash', 14)} Clear list</button>` : ''}
    </div>
    ${items.length
      ? `<div class="grid">${items.map(productCard).join('')}</div>`
      : `<div class="empty" style="margin-top:40px"><h3>Nothing saved yet</h3>
          <p>Browse the shelves and tap the heart on anything you are thinking about.</p>
          <a class="btn btn--sm" href="#/" style="margin:18px auto 0">Browse products</a></div>`}`;
  updateCartCount();
}

function recentRail() {
  const items = state.seen.map(product).filter(Boolean);
  if (items.length < 2) return '';
  return `<section class="rail" aria-label="Recently viewed">
    <div class="rail__head">
      <h2>Pick up where you left off</h2>
      <span>Recently viewed</span>
    </div>
    <div class="rail__track">
      ${items.map((p) => `<button class="rail__item" data-action="open-product" data-id="${p.id}">
        <span class="rail__media">${productImage(p)}</span>
        <b>${escapeHtml(p.name)}</b>
        <span class="rail__price">${money(p.price)}</span>
      </button>`).join('')}
    </div>
  </section>`;
}

/* ------------------------------ provider return ------------------------------ */

function renderPayReturn() {
  const query = location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?') + 1) : '';
  const params = new URLSearchParams(query);
  const reference = params.get('reference') || params.get('trxref') || '';
  let pending = null;
  try { pending = JSON.parse(sessionStorage.getItem('nyumba.pendingOrder') || 'null'); } catch { /* ignore */ }

  const shell = (inner) => `<div class="pay-return"><div class="pay-return__card">${inner}</div></div>`;
  view.innerHTML = shell(`
    <span class="pay-return__spinner" aria-hidden="true"></span>
    <h1>Checking your payment</h1>
    <p>Confirming ${reference ? `reference <b>${escapeHtml(reference)}</b>` : 'the transaction'} with ${escapeHtml(providerLabel())}…</p>`);

  const failed = (title, message) => {
    view.innerHTML = shell(`
      <span class="pay-return__icon pay-return__icon--bad">${icon('alert', 22)}</span>
      <h1>${escapeHtml(title)}</h1>
      <p>${message}</p>
      <div class="pay-return__actions">
        <a class="btn btn--sm" href="#/checkout">Try payment again</a>
        <a class="btn btn--ghost btn--sm" href="#/track">Track an order</a>
      </div>`);
  };

  if (!pending) {
    return failed('We lost track of this order',
      'This browser has no pending order. Use the order number and email on the receipt to track it.');
  }

  api(`/api/payments/${pending.paymentId}/verify`, { method: 'POST' })
    .then((res) => {
      if (res.payment?.status === 'succeeded') {
        sessionStorage.removeItem('nyumba.pendingOrder');
        history.replaceState(null, '', `${location.pathname}${location.hash.split('?')[0]}`);
        state.checkout = { order: { number: pending.number, email: pending.email } };
        return completeOrder(res.payment);
      }
      if (res.payment?.status === 'failed') {
        return failed('The payment did not go through',
          escapeHtml(res.payment.failure_message || 'Your bank declined the charge. No money left your account.'));
      }
      return failed('Payment still pending',
        'Paystack has not confirmed the charge yet. If you completed it, it will appear in your account shortly — keep the order number for tracking.');
    })
    .catch((error) => failed('We could not confirm the payment', escapeHtml(error.message)));
}

/* ------------------------------ events ------------------------------ */

function closeModalAndReset() {
  closeModal();
}

function goCheckout() {
  closeCart();
  state.checkout = null;
  location.hash = '#/checkout';
}

document.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  const id = target.dataset.id;

  switch (action) {
    case 'open-product': addProductClick(target); break;
    case 'print-receipt': window.print(); break;
    case 'close-modal': if (event.target === target) closeModalAndReset(); break;
    case 'wish': {
      event.stopPropagation();
      toggleWish(id);
      break;
    }
    case 'wish-move': {
      addToCart(id, 1);
      toggleWish(id);
      break;
    }
    case 'wish-clear': {
      state.wishlist = [];
      localStorage.setItem(WISH_KEY, '[]');
      updateCartCount();
      renderSaved();
      break;
    }
    case 'add': {
      event.stopPropagation();
      const qty = target.dataset.qtyFrom === 'modal'
        ? Number(document.getElementById('modal-qty')?.textContent || 1) : 1;
      addToCart(id, qty);
      if (target.dataset.qtyFrom === 'modal') closeModal();
      break;
    }
    case 'modal-qty': {
      const el = document.getElementById('modal-qty');
      if (el) el.textContent = Math.max(1, Math.min(20, Number(el.textContent) + Number(target.dataset.delta)));
      break;
    }
    case 'open-cart': openCart(); break;
    case 'close-cart': closeCart(); break;
    case 'qty': {
      const line = state.cart.find((item) => item.id === id);
      setQty(id, (line?.qty || 0) + Number(target.dataset.delta));
      break;
    }
    case 'remove': removeFromCart(id); break;
    case 'checkout': goCheckout(); break;
    case 'category': {
      state.category = target.dataset.category;
      if (location.hash !== '#/' && location.hash !== '') location.hash = '#/';
      renderCatalog();
      window.scrollTo({ top: 260, behavior: 'smooth' });
      break;
    }
    case 'reset-filters': {
      state.q = ''; state.category = 'all';
      const input = document.getElementById('header-search');
      if (input) input.value = '';
      renderCatalog();
      break;
    }
    case 'pay-tab': {
      state.payMethod = target.dataset.method;
      document.querySelectorAll('.pay-tab').forEach((el) => el.classList.toggle('is-active', el.dataset.method === state.payMethod));
      document.getElementById('pay-card').style.display = state.payMethod === 'card' ? 'block' : 'none';
      document.getElementById('pay-mpesa').style.display = state.payMethod === 'mpesa' ? 'block' : 'none';
      resetPayButton();
      break;
    }
    case 'fill-card': {
      const input = document.getElementById('card-number');
      if (input) {
        input.value = target.dataset.number;
        input.dispatchEvent(new Event('input'));
        document.getElementById('card-exp').value = '12/30';
        document.getElementById('card-exp').dispatchEvent(new Event('input'));
        document.getElementById('card-cvc').value = '123';
        const name = document.getElementById('card-name');
        if (!name.value) { name.value = 'WANJIKU KAMAU'; name.dispatchEvent(new Event('input')); }
      }
      break;
    }
    case '3ds': await resolve3ds(id, target.dataset.success === '1'); break;
    case 'stk-enter': await enterMpesaPin(id); break;
    case 'stk-cancel': cancelStk(); break;
    case 'prefill-track': {
      sessionStorage.setItem('nyumba.lastOrder', JSON.stringify({ number: target.dataset.number, email: target.dataset.email }));
      break;
    }
    case 'reload': location.reload(); break;
    default: break;
  }
});

function addProductClick(target) {
  if (target.dataset.action === 'open-product') openProduct(target.dataset.id);
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (modalRoot.querySelector('.modal-wrap')) closeModal();
    else if (cartRoot.querySelector('.drawer')) closeCart();
  }
  if (event.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    event.preventDefault();
    document.getElementById('header-search')?.focus();
  }
  if ((event.key === 'Enter' || event.key === ' ') && document.activeElement?.dataset?.action === 'open-product') {
    document.activeElement.click();
  }
});

document.getElementById('header-search')?.addEventListener('input', (event) => {
  state.q = event.target.value;
  const hero = document.getElementById('hero-search');
  if (hero) hero.value = state.q;
  if (!location.hash.startsWith('#/checkout') && !location.hash.startsWith('#/order') && !location.hash.startsWith('#/track')) {
    if (location.hash && location.hash !== '#/') location.hash = '#/';
    renderCatalog();
  }
});

document.addEventListener('submit', (event) => {
  if (event.target.dataset.action === 'hero-search') {
    event.preventDefault();
    state.q = document.getElementById('hero-search')?.value || '';
    document.getElementById('header-search').value = state.q;
    renderCatalog();
  }
});

document.addEventListener('change', (event) => {
  if (event.target.id === 'sort-select') {
    state.sort = event.target.value;
    renderGrid();
  }
});

window.addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#/checkout')) state.checkout = null;
  render();
  window.scrollTo({ top: 0 });
});

function render() {
  const hash = location.hash || '#/';
  if (hash.startsWith('#/checkout')) return renderCheckout();
  if (hash.startsWith('#/order/')) return renderOrder(hash.split('/')[2]);
  if (hash.startsWith('#/track')) return renderTrack();
  if (hash.startsWith('#/saved')) return renderSaved();
  if (hash.startsWith('#/pay/return')) return renderPayReturn();
  return renderCatalog();
}

(async function init() {
  renderSkeleton();
  try {
    const [productsRes, categories, config] = await Promise.all([
      api('/api/products'), api('/api/categories'), api('/api/config').catch(() => null),
    ]);
    state.products = productsRes.products;
    state.categories = categories;
    state.config = config;
  } catch (error) {
    state.error = error.message;
  }
  state.loading = false;
  updateCartCount();
  render();
})();
