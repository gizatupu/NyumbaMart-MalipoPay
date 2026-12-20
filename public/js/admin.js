import {
  money, moneyShort, num, dateTime, dateShort, timeAgo, statusLabel,
  escapeHtml, api, token, toast, icon,
} from './shared.js';

const app = document.getElementById('app');

const state = {
  merchant: null,
  range: 30,
  metrics: null,
  events: [],
  filters: { paymentStatus: 'all', paymentMethod: 'all', paymentQ: '', orderStatus: 'all', orderQ: '' },
  sse: null,
  session: null,
  drawerPayment: null,
  ledger: { rows: [], live: true, queue: [], received: 0 },
};

const GREETING = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const debounce = (fn, ms = 300) => {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
};

const STATUS_STYLES = {
  succeeded: 'green', partially_refunded: 'amber', refunded: 'purple', failed: 'red',
  processing: 'blue', requires_action: 'amber', requires_payment_method: 'grey',
  pending: 'grey', packed: 'blue', shipped: 'blue', delivered: 'green', cancelled: 'red',
  paid: 'green',
};
const pill = (status) => `<span class="pill pill--${STATUS_STYLES[status] || 'grey'}">${escapeHtml(statusLabel(status))}</span>`;

const methodCell = (p) => {
  if (p.method === 'mpesa') return `<span class="method"><span class="m-ico m-ico--mpesa">M</span>M-Pesa</span>`;
  const brand = p.card_brand || 'Card';
  const cls = brand === 'Visa' ? 'visa' : brand === 'Mastercard' ? 'mc' : '';
  return `<span class="method"><span class="m-ico ${cls ? `m-ico--${cls}` : ''}">${brand === 'Mastercard' ? 'MC' : brand.slice(0, 4).toUpperCase()}</span>${escapeHtml(brand)}${p.card_last4 ? ` ···· ${escapeHtml(p.card_last4)}` : ''}</span>`;
};

/* ------------------------------ boot & auth ------------------------------ */

async function init() {
  // The HttpOnly cookie restores the session; the token is never persisted.
  try {
    const me = await api('/api/admin/me');
    state.merchant = me.merchant;
    state.session = me.session;
  } catch {
    token.clear();
    return renderLogin();
  }
  renderShell();
  if (!state.listening) {
    window.addEventListener('hashchange', renderRoute);
    state.listening = true;
  }
  connectStream();
}

function renderLogin() {
  app.innerHTML = `
    <div class="login">
      <section class="login__brand">
        <div class="brandmark">
          <span class="brandmark__logo">M</span>
          <span>Malipo Pay<small>Payments for Kenyan business</small></span>
        </div>
        <div class="login__pitch">
          <h1>Every shilling, accounted for.</h1>
          <p>One dashboard for card and M-Pesa payments, refunds, settlements and the numbers that matter. Built for NyumbaMart.</p>
          <div class="login__stats">
            <div><b>KES 487K</b><span>processed in 30 days</span></div>
            <div><b>94%</b><span>payment success rate</span></div>
            <div><b>2.5% + 15</b><span>per transaction</span></div>
          </div>
        </div>
        <div class="login__foot">Demo environment · no real money moves · PCI-style card data never stored</div>
      </section>
      <section class="login__panel">
        <div class="login__card">
          <h2>Merchant sign in</h2>
          <p>Access the NyumbaMart payments account.</p>
          <form class="login__form" data-form="login">
            <div class="field"><label for="l-email">Email</label><input id="l-email" name="email" type="email" value="admin@nyumbamart.co.ke" autocomplete="username" /></div>
            <div class="field"><label for="l-pass">Password</label><input id="l-pass" name="password" type="password" value="malipo2026" autocomplete="current-password" /></div>
            <div class="form-error" id="login-error" style="display:none;color:var(--red);font-size:12.5px"></div>
            <button class="btn" type="submit" style="padding:11px">${icon('lock', 15)} Sign in to dashboard</button>
            <div class="login__demo">Demo credentials — <code>admin@nyumbamart.co.ke</code> / <code>malipo2026</code></div>
          </form>
          <p style="margin-top:22px;font-size:12px;color:var(--muted)"><a href="/" style="color:var(--accent);font-weight:500">← Back to NyumbaMart store</a></p>
        </div>
      </section>
    </div>`;
}

function renderShell() {
  const m = state.merchant || { name: 'NyumbaMart Ltd', email: 'admin@nyumbamart.co.ke' };
  app.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <div class="brandmark">
          <span class="brandmark__logo">M</span>
          <span>Malipo Pay<small>Merchant console</small></span>
        </div>
        <div class="sidebar__merchant">
          <span class="avatar">NM</span>
          <div><b>${escapeHtml(m.name)}</b><span>acct_nyumba_ke · Kenya</span></div>
        </div>
        <div class="sidebar__label">Money</div>
        <nav class="nav" id="nav">
          <a href="#/overview" data-route="overview">${icon('chart', 16)} Overview</a>
          <a href="#/payments" data-route="payments">${icon('card', 16)} Payments</a>
          <a href="#/ledger" data-route="ledger">${icon('grid', 16)} Spreadsheet</a>
          <a href="#/refunds" data-route="refunds">${icon('refund', 16)} Refunds</a>
          <a href="#/payouts" data-route="payouts">${icon('bank', 16)} Payouts</a>
        </nav>
        <div class="sidebar__label" style="margin-top:14px">Shop</div>
        <nav class="nav">
          <a href="#/orders" data-route="orders">${icon('box', 16)} Orders</a>
          <a href="#/customers" data-route="customers">${icon('user', 16)} Customers</a>
          <a href="#/developers" data-route="developers">${icon('code', 16)} Developers</a>
        </nav>
        <div class="sidebar__label" style="margin-top:14px">Trust</div>
        <nav class="nav">
          <a href="#/security" data-route="security">${icon('shield', 16)} Security</a>
        </nav>
        <div class="sidebar__bottom">
          <div class="sidebar__user"><span class="dot"></span>${escapeHtml(m.email)}</div>
          <a class="sidebar__link" href="/" target="_blank" rel="noopener">${icon('external', 15)} View storefront</a>
          <button class="sidebar__link" data-action="logout">${icon('logout', 15)} Sign out</button>
        </div>
      </aside>
      <div class="main">
        <header class="topbar">
          <div>
            <h1 id="page-title">Overview</h1>
            <div class="topbar__sub" id="page-sub">NyumbaMart Ltd · Kenya</div>
          </div>
          <div class="topbar__right">
            <span class="live" id="live-pill"><span class="pulse"></span> Live feed</span>
            <a class="btn btn--ghost btn--sm" href="/" target="_blank" rel="noopener">${icon('external', 14)} Store</a>
          </div>
        </header>
        <main class="content" id="content"></main>
      </div>
    </div>
    <div id="drawer-root"></div>`;
  renderRoute();
}

/* ------------------------------ routing ------------------------------ */

const TITLES = {
  overview: ['Overview', 'Revenue, refunds and settlement at a glance'],
  payments: ['Payments', 'Every charge, card and M-Pesa, in one ledger'],
  ledger: ['Live spreadsheet', 'Payment rows as they are ingested, ready to export'],
  refunds: ['Refunds', 'Full and partial refunds issued to customers'],
  payouts: ['Payouts', 'Settlements to the NyumbaMart M-Pesa paybill'],
  orders: ['Orders', 'Fulfilment status for paid and pending orders'],
  customers: ['Customers', 'Who is buying, and how much they spend'],
  developers: ['Developers', 'API keys, webhooks and event delivery'],
  security: ['Security', 'Sessions, audit trail and hardening posture'],
};

function currentRoute() {
  const hash = location.hash.replace(/^#\/?/, '') || 'overview';
  return TITLES[hash] ? hash : 'overview';
}

async function renderRoute() {
  const route = currentRoute();
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('is-active', a.dataset.route === route));
  const [title, sub] = TITLES[route];
  const titleEl = document.getElementById('page-title');
  const subEl = document.getElementById('page-sub');
  if (titleEl) titleEl.textContent = title;
  if (subEl) subEl.textContent = sub;
  closeDrawer();
  const content = document.getElementById('content');
  if (!content) return;
  content.innerHTML = `<div class="panel" style="padding:50px;text-align:center;color:var(--muted)">Loading…</div>`;
  try {
    if (route === 'overview') await renderOverview();
    if (route === 'payments') await renderPayments();
    if (route === 'ledger') await renderLedger();
    if (route === 'refunds') await renderRefunds();
    if (route === 'payouts') await renderPayouts();
    if (route === 'orders') await renderOrders();
    if (route === 'customers') await renderCustomers();
    if (route === 'developers') await renderDevelopers();
    if (route === 'security') await renderSecurity();
  } catch (error) {
    content.innerHTML = `<div class="panel empty"><b>Could not load this page</b>${escapeHtml(error.message)}</div>`;
    if (error.status === 401) { token.clear(); renderLogin(); }
  }
}

/* ------------------------------ overview ------------------------------ */

function chart(series) {
  const max = Math.max(...series.map((d) => d.gross), 1);
  const every = series.length > 20 ? 5 : series.length > 10 ? 3 : 2;
  return `<div class="chart-wrap"><div class="chart">
    ${series.map((d, i) => `<div class="chart__bar" title="${d.date} · ${money(d.gross)} · ${d.count} payments">
      <i style="height:${Math.max(1.5, (d.gross / max) * 100)}%"></i>
      ${i % every === 0 || i === series.length - 1 ? `<span>${dateShort(d.date)}</span>` : ''}
    </div>`).join('')}
  </div></div>`;
}

function donut(methods) {
  const total = methods.reduce((sum, m) => sum + m.amount, 0) || 1;
  const C = 2 * Math.PI * 54;
  let offset = 0;
  const colors = { card: '#0d9668', mpesa: '#2563eb' };
  const rings = methods.map((m) => {
    const frac = m.amount / total;
    const ring = `<circle cx="66" cy="66" r="54" fill="none" stroke="${colors[m.method] || '#94a3b8'}"
      stroke-width="16" stroke-dasharray="${frac * C} ${C - frac * C}" stroke-dashoffset="${-offset}"
      transform="rotate(-90 66 66)"/>`;
    offset += frac * C;
    return ring;
  }).join('');
  return `<div class="donut-wrap">
    <div class="donut">
      <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
        <circle cx="66" cy="66" r="54" fill="none" stroke="#eef2f6" stroke-width="16"/>
        ${rings}
      </svg>
      <div class="donut__center"><div><b>${moneyShort(total)}</b><span>volume</span></div></div>
    </div>
    <div class="legend">
      ${methods.map((m) => `<div class="legend__row">
        <i style="background:${colors[m.method] || '#94a3b8'}"></i>
        ${m.method === 'mpesa' ? 'M-Pesa' : 'Card'}
        <span>${Math.round((m.amount / total) * 100)}% · ${num(m.count)}</span>
      </div>`).join('')}
    </div>
  </div>`;
}

function feedItem(event) {
  const type = event.type;
  const p = event.payload || {};
  const tone = type.includes('failed') ? 'red' : type.includes('refund') ? 'amber' : '';
  const iconName = type.includes('refund') ? 'refund' : type.includes('payout') ? 'bank' : type.includes('failed') ? 'alert' : 'check';
  const label = {
    'payment.succeeded': 'Payment succeeded',
    'payment.failed': 'Payment failed',
    'payment.created': 'Payment created',
    'payment.processing': 'M-Pesa prompt sent',
    'payment.action_required': '3-D Secure requested',
    'charge.refunded': 'Refund issued',
    'payout.paid': 'Payout sent',
  }[type] || type;
  return `<div class="feed__item">
    <span class="feed__dot ${tone ? `feed__dot--${tone}` : ''}">${icon(iconName, 13)}</span>
    <div class="feed__body"><b>${escapeHtml(label)}</b><span>${escapeHtml(p.id || event.object_id || '')} · ${timeAgo(event.created_at)}</span></div>
    ${p.amount ? `<span class="feed__amt">${money(p.amount)}</span>` : ''}
  </div>`;
}

async function renderOverview() {
  const m = await api(`/api/admin/metrics?days=${state.range}`);
  state.metrics = m;
  if (!state.events.length) {
    const res = await api('/api/admin/events');
    state.events = res.events;
  }
  const content = document.getElementById('content');
  content.innerHTML = `
    <div class="page-head">
      <div><h2>${GREETING()}, NyumbaMart</h2><p>Money in over the last ${m.range_days} days. Updated live.</p></div>
      <div class="page-head__right">
        <div class="seg">
          ${[7, 30, 90].map((d) => `<button data-action="range" data-days="${d}" class="${state.range === d ? 'is-active' : ''}">${d} days</button>`).join('')}
        </div>
        <button class="btn btn--ghost btn--sm" data-action="refresh">${icon('refresh', 14)} Refresh</button>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi">
        <div class="kpi__label">${icon('chart', 13)} Gross volume</div>
        <div class="kpi__value">${money(m.gross)}</div>
        <div class="kpi__sub"><b>${num(m.succeeded)}</b> successful payments · <b>${money(m.today.gross)}</b> today</div>
      </div>
      <div class="kpi kpi--accent">
        <div class="kpi__label">${icon('bank', 13)} Net volume</div>
        <div class="kpi__value">${money(m.net)}</div>
        <div class="kpi__sub">After <b>${money(m.fees)}</b> fees and <b>${money(m.refunded)}</b> refunds</div>
      </div>
      <div class="kpi">
        <div class="kpi__label">${icon('refund', 13)} Refunded</div>
        <div class="kpi__value">${money(m.refunded)}</div>
        <div class="kpi__sub">${m.gross ? ((m.refunded / m.gross) * 100).toFixed(1) : '0.0'}% of gross volume</div>
      </div>
      <div class="kpi">
        <div class="kpi__label">${icon('shield', 13)} Success rate</div>
        <div class="kpi__value">${(m.success_rate * 100).toFixed(1)}%</div>
        <div class="kpi__sub">${num(m.failed)} failed attempts · ${money(m.fees)} in fees</div>
      </div>
    </div>

    <div class="balance">
      <div>
        <div class="balance__label">Available balance</div>
        <div class="balance__value">${money(m.available)}</div>
      </div>
      <div class="balance__item"><span>Pending (last 24h)</span><b>${money(m.pending)}</b></div>
      <div class="balance__item"><span>Next payout</span><b>Daily · 18:00 EAT</b></div>
      <button class="btn" data-action="go-payouts">${icon('bank', 15)} Pay out</button>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel__head">
          <div><h3>Revenue</h3><p>Captured payments per day</p></div>
          <div class="chart-legend"><span><i style="background:#0d9668"></i>Gross</span></div>
        </div>
        <div class="panel__body">${chart(m.series)}</div>
      </div>
      <div class="panel">
        <div class="panel__head"><div><h3>Payment mix</h3><p>Share of captured volume</p></div></div>
        <div class="panel__body">${donut(m.methods)}</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel__head">
          <div><h3>Recent payments</h3><p>Newest first</p></div>
          <button class="btn btn--ghost btn--sm" data-action="go-payments">View all ${icon('arrow', 13)}</button>
        </div>
        <table>
          <thead><tr><th>Payment</th><th>Customer</th><th>Method</th><th class="t-right">Amount</th><th>Status</th></tr></thead>
          <tbody>
            ${m.recent.map((p) => `<tr data-action="open-payment" data-id="${p.id}">
              <td><div class="mono">${p.id.slice(0, 12)}…</div><div class="cell-sub">${timeAgo(p.created_at)}</div></td>
              <td><div class="cell-main">${escapeHtml(p.customer_name || '—')}</div><div class="cell-sub">${escapeHtml(p.customer_email || '')}</div></td>
              <td>${methodCell(p)}</td>
              <td class="t-right strong">${money(p.amount)}</td>
              <td>${pill(p.status)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="panel">
        <div class="panel__head">
          <div><h3>Live activity</h3><p>Webhook events from Malipo Pay</p></div>
          <span class="live" id="live-pill-2"><span class="pulse"></span> Streaming</span>
        </div>
        <div class="panel__body">
          <div class="feed" id="activity-feed">${state.events.slice(0, 8).map(feedItem).join('')}</div>
        </div>
      </div>
    </div>`;
}

/* ------------------------------ payments ------------------------------ */

async function renderPayments() {
  const content = document.getElementById('content');
  const params = new URLSearchParams({ status: state.filters.paymentStatus, method: state.filters.paymentMethod, q: state.filters.paymentQ });
  const res = await api(`/api/admin/payments?${params}`);
  content.innerHTML = `
    <div class="page-head">
      <div><h2>Payments</h2><p>${num(res.payments.length)} payments shown · click a row to inspect or refund</p></div>
      <div class="page-head__right">
        <button class="btn btn--ghost btn--sm" data-action="refresh">${icon('refresh', 14)} Refresh</button>
      </div>
    </div>
    <div class="toolbar">
      <div class="field field--search">
        <input placeholder="Search payment ID, email, name or order…" value="${escapeHtml(state.filters.paymentQ)}" data-filter="paymentQ" />
      </div>
      <div class="field">
        <select data-filter="paymentStatus">
          ${[['all', 'All statuses'], ['captured', 'Captured'], ['succeeded', 'Succeeded'], ['partially_refunded', 'Partially refunded'], ['refunded', 'Refunded'], ['failed', 'Failed'], ['requires_payment_method', 'Unpaid']]
            .map(([v, l]) => `<option value="${v}" ${state.filters.paymentStatus === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <select data-filter="paymentMethod">
          ${[['all', 'All methods'], ['card', 'Card'], ['mpesa', 'M-Pesa']]
            .map(([v, l]) => `<option value="${v}" ${state.filters.paymentMethod === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="panel" style="overflow:hidden">
      ${res.payments.length === 0 ? `<div class="empty"><b>No payments match</b>Try a different status or search term.</div>` : `
      <table>
        <thead><tr><th>Payment</th><th>Customer</th><th>Method</th><th class="t-right">Amount</th><th class="t-right">Refunded</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>
          ${res.payments.map((p) => `<tr data-action="open-payment" data-id="${p.id}">
            <td><div class="mono">${p.id}</div><div class="cell-sub">${p.order_number ? escapeHtml(p.order_number) : 'No order'}</div></td>
            <td><div class="cell-main">${escapeHtml(p.customer_name || '—')}</div><div class="cell-sub">${escapeHtml(p.customer_email || '')}</div></td>
            <td>${methodCell(p)}</td>
            <td class="t-right strong">${money(p.amount)}</td>
            <td class="t-right muted">${p.refunded_amount ? money(p.refunded_amount) : '—'}</td>
            <td>${pill(p.status)}</td>
            <td class="muted">${dateTime(p.created_at)}</td>
          </tr>`).join('')}
        </tbody>
      </table>`}
    </div>`;
}

/* ------------------------------ refunds ------------------------------ */

async function renderRefunds() {
  const res = await api('/api/admin/refunds');
  const content = document.getElementById('content');
  const avg = res.totals.count ? res.totals.total / res.totals.count : 0;
  content.innerHTML = `
    <div class="page-head">
      <div><h2>Refunds</h2><p>Every shilling returned to customers, with the reason on record.</p></div>
      <div class="page-head__right"><button class="btn btn--ghost btn--sm" data-action="refresh">${icon('refresh', 14)} Refresh</button></div>
    </div>
    <div class="kpis" style="grid-template-columns:repeat(3,1fr)">
      <div class="kpi"><div class="kpi__label">${icon('refund', 13)} Total refunded</div><div class="kpi__value">${money(res.totals.total)}</div><div class="kpi__sub">Across all payments</div></div>
      <div class="kpi"><div class="kpi__label">${icon('box', 13)} Refunds issued</div><div class="kpi__value">${num(res.totals.count)}</div><div class="kpi__sub">Full and partial</div></div>
      <div class="kpi"><div class="kpi__label">${icon('chart', 13)} Average refund</div><div class="kpi__value">${money(avg)}</div><div class="kpi__sub">Per refund issued</div></div>
    </div>
    <div class="panel" style="overflow:hidden">
      ${res.refunds.length === 0 ? `<div class="empty"><b>No refunds yet</b>Refunds you issue from a payment will appear here.</div>` : `
      <table>
        <thead><tr><th>Refund</th><th>Payment</th><th>Customer</th><th>Reason</th><th class="t-right">Amount</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>
          ${res.refunds.map((r) => `<tr data-action="open-payment" data-id="${r.payment_id}">
            <td><div class="mono">${r.id}</div><div class="cell-sub">${r.order_number ? escapeHtml(r.order_number) : ''}</div></td>
            <td class="mono">${r.payment_id.slice(0, 12)}…</td>
            <td><div class="cell-main">${escapeHtml(r.customer_name || '—')}</div><div class="cell-sub">${escapeHtml(r.customer_email || '')}</div></td>
            <td>${escapeHtml(r.reason || '')}${r.note ? `<div class="cell-sub">${escapeHtml(r.note)}</div>` : ''}</td>
            <td class="t-right strong" style="color:var(--red)">−${money(r.amount)}</td>
            <td>${pill(r.status)}</td>
            <td class="muted">${dateTime(r.created_at)}</td>
          </tr>`).join('')}
        </tbody>
      </table>`}
    </div>`;
}

/* ------------------------------ orders ------------------------------ */

const ORDER_STATUSES = ['pending', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'];

async function renderOrders() {
  const params = new URLSearchParams({ status: state.filters.orderStatus, q: state.filters.orderQ });
  const res = await api(`/api/admin/orders?${params}`);
  const content = document.getElementById('content');
  content.innerHTML = `
    <div class="page-head">
      <div><h2>Orders</h2><p>${num(res.orders.length)} orders · advance fulfilment as parcels move</p></div>
      <div class="page-head__right"><button class="btn btn--ghost btn--sm" data-action="refresh">${icon('refresh', 14)} Refresh</button></div>
    </div>
    <div class="toolbar">
      <div class="field field--search"><input placeholder="Search order number, customer or email…" value="${escapeHtml(state.filters.orderQ)}" data-filter="orderQ" /></div>
      <div class="field">
        <select data-filter="orderStatus">
          ${[['all', 'All orders'], ...ORDER_STATUSES.map((s) => [s, statusLabel(s)])]
            .map(([v, l]) => `<option value="${v}" ${state.filters.orderStatus === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="panel" style="overflow:hidden">
      ${res.orders.length === 0 ? `<div class="empty"><b>No orders match</b>Try another filter.</div>` : `
      <table>
        <thead><tr><th>Order</th><th>Customer</th><th class="t-right">Items</th><th class="t-right">Total</th><th>Payment</th><th>Fulfilment</th><th>Placed</th></tr></thead>
        <tbody>
          ${res.orders.map((o) => `<tr data-action="open-order" data-id="${o.id}">
            <td><div class="cell-main mono">${escapeHtml(o.number)}</div><div class="cell-sub">${escapeHtml(o.county || '')}</div></td>
            <td><div class="cell-main">${escapeHtml(o.customer_name)}</div><div class="cell-sub">${escapeHtml(o.email)}</div></td>
            <td class="t-right">${num(o.item_count)}</td>
            <td class="t-right strong">${money(o.total)}</td>
            <td>${o.payment_status ? pill(o.payment_status) : '<span class="muted">—</span>'}</td>
            <td>
              <select data-action="order-status" data-id="${o.id}" style="border:1px solid var(--line);border-radius:7px;padding:4px 6px;font-size:11.5px;background:#fff">
                ${ORDER_STATUSES.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}
              </select>
            </td>
            <td class="muted">${dateTime(o.created_at)}</td>
          </tr>`).join('')}
        </tbody>
      </table>`}
    </div>`;
}

/* ------------------------------ customers ------------------------------ */

async function renderCustomers() {
  const res = await api('/api/admin/customers');
  const content = document.getElementById('content');
  content.innerHTML = `
    <div class="page-head">
      <div><h2>Customers</h2><p>${num(res.customers.length)} paying customers · ranked by lifetime spend</p></div>
      <div class="page-head__right"><button class="btn btn--ghost btn--sm" data-action="refresh">${icon('refresh', 14)} Refresh</button></div>
    </div>
    <div class="panel" style="overflow:hidden">
      <table>
        <thead><tr><th>Customer</th><th class="t-right">Payments</th><th class="t-right">Lifetime spend</th><th class="t-right">Refunded</th><th>Last order</th></tr></thead>
        <tbody>
          ${res.customers.map((c) => `<tr data-action="customer-payments" data-email="${escapeHtml(c.email)}">
            <td><div class="cell-main">${escapeHtml(c.name || '—')}</div><div class="cell-sub">${escapeHtml(c.email)}</div></td>
            <td class="t-right">${num(c.payments)}</td>
            <td class="t-right strong">${money(c.spend)}</td>
            <td class="t-right muted">${c.refunded ? money(c.refunded) : '—'}</td>
            <td class="muted">${dateTime(c.last_seen)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

/* ------------------------------ payouts ------------------------------ */

async function renderPayouts() {
  const res = await api('/api/admin/payouts');
  const content = document.getElementById('content');
  content.innerHTML = `
    <div class="page-head">
      <div><h2>Payouts</h2><p>Settlements land on the NyumbaMart M-Pesa paybill at 18:00 EAT.</p></div>
      <div class="page-head__right"><button class="btn btn--ghost btn--sm" data-action="refresh">${icon('refresh', 14)} Refresh</button></div>
    </div>
    <div class="balance">
      <div><div class="balance__label">Available to pay out</div><div class="balance__value">${money(res.available)}</div></div>
      <div class="balance__item"><span>Pending clearance</span><b>${money(res.pending)}</b></div>
      <div class="balance__item"><span>Next automatic payout</span><b>${dateTime(res.next_payout)}</b></div>
      <button class="btn" data-action="scroll-payout-form">${icon('bank', 15)} Payout now</button>
    </div>
    <div class="grid-2">
      <div class="panel" style="overflow:hidden">
        <div class="panel__head"><div><h3>Payout history</h3><p>${num(res.totals.count)} settlements · ${money(res.totals.total)} total</p></div></div>
        <table>
          <thead><tr><th>Payout</th><th>Destination</th><th class="t-right">Amount</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            ${res.payouts.map((p) => `<tr>
              <td class="mono">${p.id}</td>
              <td><div class="cell-main">M-Pesa paybill</div><div class="cell-sub">${escapeHtml(p.destination)}</div></td>
              <td class="t-right strong">${money(p.amount)}</td>
              <td>${pill(p.status)}</td>
              <td class="muted">${dateTime(p.created_at)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="panel" id="payout-form-panel">
        <div class="panel__head"><div><h3>Request a payout</h3><p>Instant settlement to M-Pesa</p></div></div>
        <div class="panel__body">
          <form data-form="payout" class="field" style="gap:12px">
            <div class="field">
              <label for="payout-amount">Amount (KES)</label>
              <input id="payout-amount" name="amount_kes" type="number" min="1" step="1" max="${Math.floor(res.available / 100)}" value="${Math.max(0, Math.round(res.available / 100))}" />
              <span class="hint">Available now: ${money(res.available)}</span>
            </div>
            <div class="field">
              <label>Destination</label>
              <input value="M-Pesa · Paybill 247247 · Acct 88021" disabled />
            </div>
            <button class="btn btn--dark btn--block" type="submit" ${res.available <= 0 ? 'disabled' : ''}>${icon('bank', 15)} Send ${money(res.available)} to M-Pesa</button>
          </form>
          <div class="alert alert--ok" style="margin-top:14px">${icon('shield', 14)} Payouts are signed and settled instantly in this demo.</div>
        </div>
      </div>
    </div>`;
}

/* ------------------------------ security ------------------------------ */

const OUTCOME_STYLES = { success: 'green', denied: 'amber', blocked: 'red', failed: 'red' };
const outcomePill = (outcome) => `<span class="pill pill--${OUTCOME_STYLES[outcome] || 'grey'}">${escapeHtml(outcome)}</span>`;

const deviceLabel = (ua) => {
  const text = String(ua || '');
  const browser = /Edg\//.test(text) ? 'Edge'
    : /OPR\//.test(text) ? 'Opera'
      : /Chrome\//.test(text) ? 'Chrome'
        : /Firefox\//.test(text) ? 'Firefox'
          : /Safari\//.test(text) ? 'Safari'
            : /curl/i.test(text) ? 'curl'
              : /node/i.test(text) ? 'Node client' : 'Client';
  const os = /Windows/.test(text) ? 'Windows'
    : /Mac OS X/.test(text) ? 'macOS'
      : /Android/.test(text) ? 'Android'
        : /iPhone|iPad/.test(text) ? 'iOS'
          : /Linux/.test(text) ? 'Linux' : '';
  return [browser, os].filter(Boolean).join(' · ');
};

async function renderSecurity() {
  const [data, log] = await Promise.all([
    api('/api/admin/security'),
    api('/api/admin/security/audit?limit=60'),
  ]);
  const { posture, sessions, limits } = data;
  const content = document.getElementById('content');
  const passing = posture.checks.filter((c) => c.ok).length;

  content.innerHTML = `
    <div class="kpis">
      <div class="kpi kpi--accent">
        <div class="kpi__label">${icon('shield', 13)} Posture score</div>
        <div class="kpi__value">${posture.score}%</div>
        <div class="kpi__sub"><b>${passing}/${posture.checks.length}</b> controls passing</div>
      </div>
      <div class="kpi">
        <div class="kpi__label">${icon('user', 13)} Active sessions</div>
        <div class="kpi__value">${sessions.length}</div>
        <div class="kpi__sub">${sessions.filter((s) => s.current).length} current device</div>
      </div>
      <div class="kpi">
        <div class="kpi__label">${icon('clock', 13)} Audit entries</div>
        <div class="kpi__value">${num(data.audit_count)}</div>
        <div class="kpi__sub">Every privileged action is recorded</div>
      </div>
      <div class="kpi">
        <div class="kpi__label">${icon('alert', 13)} Blocked events</div>
        <div class="kpi__value">${num(data.blocked_count)}</div>
        <div class="kpi__sub">Denied logins, CSRF and rate limits</div>
      </div>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel__head"><h3>Hardening checklist</h3><span class="muted tiny" style="margin-left:auto">live</span></div>
        <ul class="posture">
          ${posture.checks.map((check) => `
            <li class="posture__row ${check.ok ? 'is-ok' : 'is-warn'}">
              <span class="posture__mark">${icon(check.ok ? 'check' : 'alert', 13)}</span>
              <div>
                <b>${escapeHtml(check.label)}</b>
                <span>${escapeHtml(check.detail)}</span>
                ${!check.ok && check.hint ? `<em>${escapeHtml(check.hint)}</em>` : ''}
              </div>
            </li>`).join('')}
        </ul>
      </section>
      <section class="panel">
        <div class="panel__head"><h3>Limits in force</h3></div>
        <div class="limits">
          <div><span>Sign-in attempts</span><b>${limits.login_per_minute} / min · lockout after ${limits.lockout_after_failures}</b></div>
          <div><span>Lockout duration</span><b>${limits.lockout_minutes} minutes</b></div>
          <div><span>Public API budget</span><b>${limits.api_per_minute} / min / IP</b></div>
          <div><span>Admin API budget</span><b>${limits.admin_per_minute} / min / IP</b></div>
          <div><span>Session lifetime</span><b>${limits.session_hours} hours</b></div>
          <div><span>Idle timeout</span><b>${limits.idle_minutes} minutes</b></div>
          <div><span>Password storage</span><b>scrypt · N=16384</b></div>
          <div><span>Session storage</span><b>SHA-256 digest only</b></div>
        </div>
        <p class="muted tiny" style="margin-top:14px">The browser holds an HttpOnly, SameSite=Strict cookie — never the token itself. Cross-site writes are rejected on origin, and every privileged route writes to the audit trail.</p>
      </section>
    </div>

    <section class="panel">
      <div class="panel__head">
        <h3>Active sessions</h3>
        <button class="btn btn--ghost btn--sm" style="margin-left:auto" data-action="revoke-others">${icon('logout', 13)} Sign out others</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Device</th><th>IP</th><th>Started</th><th>Last seen</th><th>Expires</th><th></th></tr></thead>
          <tbody>
            ${sessions.map((session) => `
              <tr>
                <td><div class="cell-main">${escapeHtml(deviceLabel(session.device))} ${session.current ? '<span class="pill pill--green pill--plain">This device</span>' : ''}</div><div class="cell-sub mono">${escapeHtml(session.id || '')}</div></td>
                <td class="mono">${escapeHtml(session.ip || '—')}</td>
                <td class="muted">${dateTime(session.created_at)}</td>
                <td class="muted">${timeAgo(session.last_seen_at)}</td>
                <td class="muted">${session.expires_at ? dateTime(session.expires_at) : '—'}</td>
                <td class="t-right">${session.current
                  ? '<span class="muted tiny">current</span>'
                  : `<button class="btn btn--ghost btn--sm" data-action="revoke-session" data-id="${escapeHtml(session.id)}">Revoke</button>`}</td>
              </tr>`).join('') || '<tr><td colspan="6" class="muted">No active sessions.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h3>Audit trail</h3>
        <button class="btn btn--ghost btn--sm" style="margin-left:auto" data-action="security-refresh">${icon('refresh', 13)} Refresh</button>
      </div>
      <div class="table-wrap">
        <table class="security-table">
          <thead><tr><th>When</th><th>Action</th><th>Actor</th><th>Target</th><th>IP</th><th>Outcome</th></tr></thead>
          <tbody>
            ${log.entries.map((entry) => `
              <tr>
                <td class="muted" title="${escapeHtml(dateTime(entry.at))}">${timeAgo(entry.at)}</td>
                <td class="cell-main mono">${escapeHtml(entry.action)}</td>
                <td>${escapeHtml(entry.actor || '—')}</td>
                <td class="mono">${escapeHtml(entry.target || '—')}</td>
                <td class="mono">${escapeHtml(entry.ip || '—')}</td>
                <td>${outcomePill(entry.outcome)}</td>
              </tr>`).join('') || '<tr><td colspan="6" class="muted">No audit entries yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>`;
}

/* ------------------------------ developers ------------------------------ */

async function renderDevelopers() {
  const [res, provider] = await Promise.all([api('/api/admin/events'), api('/api/admin/provider')]);
  const content = document.getElementById('content');
  const origin = location.origin;
  const modePill = provider.mode === 'live'
    ? '<span class="pill pill--green">Live keys</span>'
    : provider.mode === 'test'
      ? '<span class="pill pill--amber">Paystack test</span>'
      : '<span class="pill pill--grey">Sandbox</span>';
  const tick = (ok) => ok ? '<span class="env-ok">set</span>' : '<span class="env-missing">missing</span>';

  content.innerHTML = `
    <div class="page-head">
      <div><h2>Developers</h2><p>Payment provider, webhook and API reference for this deployment.</p></div>
      <div class="page-head__right"><button class="btn btn--ghost btn--sm" data-action="refresh">${icon('refresh', 14)} Refresh</button></div>
    </div>

    <div class="panel provider-panel">
      <div class="panel__head">
        <div><h3>Payment provider</h3><p>${escapeHtml(provider.label)} · ${escapeHtml(provider.currency)}</p></div>
        ${modePill}
      </div>
      <div class="panel__body provider-panel__body">
        <div class="provider-facts">
          <div><span>Provider</span><b>${escapeHtml(provider.name)}</b></div>
          <div><span>Mode</span><b>${escapeHtml(provider.mode)}</b></div>
          <div><span>Channels</span><b>${provider.channels.map(escapeHtml).join(' · ')}</b></div>
          <div><span>Public key</span><b class="mono">${provider.public_key ? `${escapeHtml(provider.public_key.slice(0, 12))}…` : '—'}</b></div>
        </div>
        <div class="provider-actions">
          <button class="btn btn--sm" data-action="provider-test">${icon('bolt', 14)} Test connection</button>
          <span id="provider-test-result" class="provider-test">${provider.configured
            ? 'Uses your Paystack keys from the environment.'
            : 'Sandbox mode. The store still works end to end with simulated cards.'}</span>
        </div>
        ${provider.configured ? '' : `<div class="alert">${icon('alert', 14)} Add <code class="mono">PAYSTACK_SECRET_KEY</code> and <code class="mono">PAYSTACK_PUBLIC_KEY</code> to <code class="mono">.env</code>, then restart. Checkout switches to Paystack's hosted page automatically.</div>`}
      </div>
    </div>

    <div class="grid-2--even grid-2">
      <div class="panel">
        <div class="panel__head"><div><h3>Connection</h3><p>Where Paystack sends events and returns shoppers</p></div></div>
        <div class="panel__body" style="display:grid;gap:12px">
          <div>
            <div class="field"><label>Webhook URL</label></div>
            <div class="copy-row"><code>${escapeHtml(provider.webhook_url || `${origin}/api/webhooks/paystack`)}</code>
              <button class="btn btn--ghost btn--sm" data-action="copy" data-copy="${escapeHtml(provider.webhook_url || `${origin}/api/webhooks/paystack`)}">Copy</button></div>
          </div>
          <div>
            <div class="field"><label>Return URL</label></div>
            <div class="copy-row"><code>${escapeHtml(provider.public_base_url)}/#/pay/return</code>
              <button class="btn btn--ghost btn--sm" data-action="copy" data-copy="${escapeHtml(provider.public_base_url)}/#/pay/return">Copy</button></div>
          </div>
          <div>
            <div class="field"><label>Environment</label></div>
            <ul class="env-list">
              <li><code class="mono">PAYSTACK_SECRET_KEY</code> ${tick(provider.env.PAYSTACK_SECRET_KEY)}</li>
              <li><code class="mono">PAYSTACK_PUBLIC_KEY</code> ${tick(provider.env.PAYSTACK_PUBLIC_KEY)}</li>
              <li><code class="mono">PUBLIC_URL</code> ${tick(Boolean(provider.env.PUBLIC_URL))}</li>
              <li><code class="mono">PAYSTACK_CHANNELS</code> <b>${escapeHtml(provider.env.PAYSTACK_CHANNELS)}</b></li>
            </ul>
          </div>
          <div class="alert">${icon('shield', 14)} Webhooks are verified with the HMAC SHA-512 signature on the raw body. Refunds issued here call Paystack first, then update the ledger.</div>
        </div>
      </div>
      <div class="panel">
        <div class="panel__head"><div><h3>Create a payment</h3><p>Server-side, idempotent</p></div></div>
        <div class="panel__body">
          <div class="code-block"><span class="c"># Create an order; returns a hosted checkout URL</span>
curl -X POST ${origin}/api/checkout \\
  -H <span class="y">"Content-Type: application/json"</span> \\
  -d <span class="y">'{
    "customer": {"name": "Wanjiku Kamau",
                 "email": "wanjiku@example.com",
                 "phone": "0712345678"},
    "items": [{"id": "nunix-kettle-18", "qty": 1}],
    "county": "Nairobi",
    "method": "card"
  }'</span>

<span class="c"># Confirm after the shopper returns</span>
curl -X POST ${origin}/api/payments/&lt;id&gt;/verify

<span class="c"># Refund (admin token)</span>
curl -X POST ${origin}/api/admin/payments/&lt;id&gt;/refunds \\
  -H <span class="y">"Authorization: Bearer $TOKEN"</span> \\
  -d <span class="y">'{"amount_kes": 500, "reason": "Damaged item"}'</span></div>
        </div>
      </div>
    </div>

    <div class="panel" style="overflow:hidden">
      <div class="panel__head"><div><h3>Recent webhook events</h3><p>Signed deliveries recorded against the payment</p></div></div>
      <table>
        <thead><tr><th>Event</th><th>Object</th><th>Payload</th><th>Delivered</th></tr></thead>
        <tbody>
          ${res.events.length === 0 ? '<tr><td colspan="4" class="muted">No events yet. They appear as soon as a payment is created or a webhook arrives.</td></tr>' : res.events.map((e) => `<tr>
            <td><span class="pill pill--${e.type.includes('failed') ? 'red' : e.type.includes('refund') ? 'amber' : 'green'} pill--plain">${escapeHtml(e.type)}</span></td>
            <td class="mono">${escapeHtml(e.object_id)}</td>
            <td class="mono" style="max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(JSON.stringify(e.payload))}</td>
            <td class="muted">${dateTime(e.created_at)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

/* ------------------------------ live spreadsheet ------------------------------ */

const clock = (iso) => new Date(iso).toLocaleTimeString('en-KE', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
});

const instrument = (row) => {
  if (row.method === 'mpesa') return row.mpesa_receipt || 'STK pending';
  return [row.card_brand, row.card_last4].filter(Boolean).join(' ') || '—';
};

const sheetRow = (row, index, isNew = false) => `
  <tr data-payment="${row.id}" data-idx="${index}" class="${isNew ? 'is-new' : ''}">
    <td class="sheet-idx">${index + 1}</td>
    <td class="mono">${clock(row.created_at)}</td>
    <td class="mono sheet-id" title="${row.id}">${row.id}</td>
    <td class="mono">${escapeHtml(row.order_number || '—')}</td>
    <td><div class="cell-main">${escapeHtml(row.customer_name || '—')}</div><div class="cell-sub">${escapeHtml(row.customer_email || '')}</div></td>
    <td class="mono">${escapeHtml(row.phone || '—')}</td>
    <td>${escapeHtml(row.county || '—')}</td>
    <td><span class="pill pill--${row.method === 'mpesa' ? 'green' : 'blue'} pill--plain">${row.method === 'mpesa' ? 'M-Pesa' : 'Card'}</span></td>
    <td class="mono">${escapeHtml(instrument(row))}</td>
    <td class="t-right strong">${money(row.amount)}</td>
    <td class="t-right">${row.refunded_amount ? money(row.refunded_amount) : '—'}</td>
    <td>${pill(row.status)}</td>
  </tr>`;

const sheetTotals = (rows) => {
  const totals = rows.reduce((acc, row) => {
    acc.amount += row.amount || 0;
    acc.fee += row.fee || 0;
    acc.net += row.net || 0;
    acc.refunded += row.refunded_amount || 0;
    return acc;
  }, { amount: 0, fee: 0, net: 0, refunded: 0 });
  return `<div class="sheet-foot__item"><span>Rows</span><b>${num(rows.length)}</b></div>
    <div class="sheet-foot__item"><span>Amount</span><b>${money(totals.amount)}</b></div>
    <div class="sheet-foot__item"><span>Fees</span><b>${money(totals.fee)}</b></div>
    <div class="sheet-foot__item"><span>Net</span><b>${money(totals.net)}</b></div>
    <div class="sheet-foot__item"><span>Refunded</span><b>${money(totals.refunded)}</b></div>
    <div class="sheet-foot__note">${icon('bolt', 13)} Rows arrive from the payment webhook. Export the CSV for Sheets or Excel.</div>`;
};

async function renderLedger() {
  const status = state.filters.ledgerStatus || 'all';
  const method = state.filters.ledgerMethod || 'all';
  const q = state.filters.ledgerQ || '';
  const query = new URLSearchParams({ status, method, q, limit: '250' });
  const res = await api(`/api/admin/ledger?${query}`);
  state.ledger.rows = res.rows;
  state.ledger.received = 0;
  state.ledger.queue = [];

  const content = document.getElementById('content');
  content.innerHTML = `
    <div class="page-head">
      <div>
        <h2>Payment spreadsheet</h2>
        <p>Each row is written the moment Malipo Pay captures a charge, refund or failure. Pay in another tab and watch it land.</p>
      </div>
      <div class="page-head__right">
        <a class="btn btn--ghost btn--sm" href="/" target="_blank" rel="noopener">${icon('external', 14)} Open store</a>
        <button class="btn btn--ghost btn--sm" data-action="ledger-export">${icon('download', 14)} Payments CSV</button>
        <button class="btn btn--ghost btn--sm" data-action="ledger-export-refunds">${icon('download', 14)} Refunds CSV</button>
        <button class="btn btn--sm" data-action="ledger-simulate">${icon('bolt', 14)} Simulate a payment</button>
      </div>
    </div>

    <div class="sheet-bar">
      <div class="field field--search">
        <input data-filter="ledgerQ" value="${escapeHtml(q)}" placeholder="Filter by payment, order, customer or email…" />
      </div>
      <select class="sheet-select" data-filter="ledgerStatus">
        ${[['all', 'All statuses'], ['captured', 'Captured'], ['succeeded', 'Succeeded'], ['partially_refunded', 'Partially refunded'], ['refunded', 'Refunded'], ['failed', 'Failed'], ['processing', 'Processing'], ['requires_payment_method', 'Unpaid']]
          .map(([v, l]) => `<option value="${v}" ${status === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
      <select class="sheet-select" data-filter="ledgerMethod">
        ${[['all', 'All methods'], ['card', 'Card'], ['mpesa', 'M-Pesa']]
          .map(([v, l]) => `<option value="${v}" ${method === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
      <div class="sheet-meta">
        <button class="live ${state.ledger.live ? '' : 'is-off'}" id="sheet-live-btn" data-action="ledger-toggle-live">
          <span class="pulse"></span><span id="sheet-live-label">${state.ledger.live ? 'Live' : 'Paused'}</span>
        </button>
        <span id="sheet-count">${num(res.rows.length)} rows</span>
        <span id="sheet-received">0 updates</span>
      </div>
    </div>

    <div class="sheet-card">
      <div class="sheet-scroll" id="sheet-scroll">
        <button class="sheet-badge" id="sheet-badge" hidden data-action="ledger-scroll-top">
          <span id="sheet-badge-count">0</span> new rows · jump to top
        </button>
        <table class="sheet">
          <thead>
            <tr>
              <th class="sheet-idx">#</th>
              <th>Received</th>
              <th>Payment</th>
              <th>Order</th>
              <th>Customer</th>
              <th>Phone</th>
              <th>County</th>
              <th>Method</th>
              <th>Instrument</th>
              <th class="t-right">Amount</th>
              <th class="t-right">Refunded</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody id="sheet-body">${res.rows.map((row, i) => sheetRow(row, i)).join('')}</tbody>
        </table>
      </div>
      <div class="sheet-foot" id="sheet-foot">${sheetTotals(res.rows)}</div>
    </div>`;

  document.getElementById('sheet-scroll')?.addEventListener('scroll', (event) => {
    if (event.target.scrollTop < 40) hideSheetBadge();
  });
}

function ingestLedgerEvent(event) {
  const row = event.row;
  if (!row) return;
  if (!document.getElementById('sheet-body')) return;
  if (!state.ledger.live) {
    state.ledger.queue.push(row);
    updateLedgerBadge(state.ledger.queue.length);
    return;
  }
  upsertLedgerRow(row);
}

function upsertLedgerRow(row) {
  const tbody = document.getElementById('sheet-body');
  if (!tbody) return;
  const existing = tbody.querySelector(`tr[data-payment="${row.id}"]`);
  if (existing) {
    existing.outerHTML = sheetRow(row, Number(existing.dataset.idx));
  } else {
    state.ledger.rows.unshift(row);
    tbody.insertAdjacentHTML('afterbegin', sheetRow(row, 0, true));
    tbody.querySelectorAll('tr').forEach((tr, index) => {
      tr.dataset.idx = String(index);
      const cell = tr.querySelector('.sheet-idx');
      if (cell) cell.textContent = String(index + 1);
    });
    state.ledger.received += 1;
    const count = document.getElementById('sheet-count');
    if (count) count.textContent = `${num(state.ledger.rows.length)} rows`;
    const received = document.getElementById('sheet-received');
    if (received) received.textContent = `${num(state.ledger.received)} updates`;
    const scroll = document.getElementById('sheet-scroll');
    if (scroll && scroll.scrollTop > 60) {
      const badgeCount = Number(document.getElementById('sheet-badge-count')?.textContent || 0) + 1;
      updateLedgerBadge(badgeCount);
    } else {
      hideSheetBadge();
    }
  }
  const foot = document.getElementById('sheet-foot');
  if (foot) foot.innerHTML = sheetTotals(state.ledger.rows);
}

function updateLedgerBadge(count) {
  const badge = document.getElementById('sheet-badge');
  if (!badge) return;
  if (!count) { badge.hidden = true; return; }
  badge.hidden = false;
  const label = document.getElementById('sheet-badge-count');
  if (label) label.textContent = String(count);
}

function hideSheetBadge() {
  const badge = document.getElementById('sheet-badge');
  if (badge) badge.hidden = true;
}

/* ------------------------------ payment drawer ------------------------------ */

async function openPaymentDrawer(id) {
  const res = await api(`/api/admin/payments/${id}`);
  state.drawerPayment = res;
  const p = res.payment;
  const remaining = p.amount - p.refunded_amount;
  const refundable = ['succeeded', 'partially_refunded'].includes(p.status) && remaining > 0;

  const html = `
    <div class="drawer__head">
      <div>
        <h3>Payment detail</h3>
        <div class="mono" style="font-size:11px;color:var(--muted);margin-top:2px">${p.id}</div>
      </div>
      <span style="margin-left:auto">${pill(p.status)}</span>
      <button class="close" data-action="close-drawer" aria-label="Close">${icon('close', 17)}</button>
    </div>
    <div class="drawer__body">
      <div class="drawer__section">
        <div class="amount-hero">${money(p.amount)} <small>${p.currency}</small></div>
        <div class="kv"><span>Processing fee</span><span>${money(p.fee)}</span></div>
        <div class="kv"><span>Net to merchant</span><span>${money(p.net)}</span></div>
        <div class="kv"><span>Refunded</span><span>${money(p.refunded_amount)}</span></div>
      </div>

      <div class="drawer__section">
        <h4>Details</h4>
        <div class="kv"><span>Customer</span><span>${escapeHtml(p.customer_name || '—')}</span></div>
        <div class="kv"><span>Email</span><span>${escapeHtml(p.customer_email || '—')}</span></div>
        <div class="kv"><span>Order</span><span>${res.order ? escapeHtml(res.order.number) : '—'}</span></div>
        <div class="kv"><span>Method</span><span>${p.method === 'mpesa' ? `M-Pesa ${p.mpesa_receipt ? `· ${escapeHtml(p.mpesa_receipt)}` : ''}` : `${escapeHtml(p.card_brand || 'Card')} ···· ${escapeHtml(p.card_last4 || '')}`}</span></div>
        <div class="kv"><span>Created</span><span>${dateTime(p.created_at)}</span></div>
        <div class="kv"><span>Captured</span><span>${p.captured_at ? dateTime(p.captured_at) : '—'}</span></div>
        ${p.failure_message ? `<div class="kv"><span>Failure</span><span style="color:var(--red)">${escapeHtml(p.failure_message)}</span></div>` : ''}
      </div>

      ${refundable ? `
      <div class="drawer__section">
        <h4>Issue a refund</h4>
        <form data-form="refund" data-id="${p.id}" style="display:grid;gap:10px">
          <div class="field">
            <label for="refund-amount">Amount (KES)</label>
            <input id="refund-amount" name="amount_kes" type="number" min="1" max="${remaining / 100}" step="1" value="${remaining / 100}" />
            <span class="hint">Refundable now: ${money(remaining)}. Processing fees are not returned.</span>
          </div>
          <div class="field">
            <label for="refund-reason">Reason</label>
            <select id="refund-reason" name="reason">
              <option>Customer request</option>
              <option>Damaged item</option>
              <option>Wrong item delivered</option>
              <option>Duplicate charge</option>
              <option>Late delivery</option>
            </select>
          </div>
          <div class="field">
            <label for="refund-note">Internal note</label>
            <input id="refund-note" name="note" placeholder="Optional note for the finance team" />
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn btn--danger" type="submit" style="flex:1">${icon('refund', 14)} Refund ${money(remaining)}</button>
            <button class="btn btn--ghost" type="button" data-action="refund-partial" data-id="${p.id}">Custom</button>
          </div>
        </form>
      </div>` : `<div class="drawer__section"><div class="alert">${icon('alert', 14)} ${p.status === 'refunded' ? 'This payment has been fully refunded.' : 'Only captured payments can be refunded.'}</div></div>`}

      ${res.refunds.length ? `
      <div class="drawer__section">
        <h4>Refund history</h4>
        ${res.refunds.map((r) => `<div class="kv"><span>${escapeHtml(r.reason)}<div class="cell-sub">${dateTime(r.created_at)}</div></span><span style="color:var(--red)">−${money(r.amount)}</span></div>`).join('')}
      </div>` : ''}

      <div class="drawer__section">
        <h4>Event timeline</h4>
        <ul class="timeline">
          ${res.events.map((e) => `<li>
            <span class="dot"></span>
            <div><b>${escapeHtml(e.type)}</b><span>${dateTime(e.created_at)}</span></div>
          </li>`).join('')}
        </ul>
      </div>

      ${res.order ? `
      <div class="drawer__section">
        <h4>Order</h4>
        <div class="items-list">
          ${res.order.items.map((i) => `<div class="row"><span>${escapeHtml(i.name)} × ${i.qty}</span><span class="strong">${money(i.price * i.qty)}</span></div>`).join('')}
        </div>
        <div class="kv" style="border-top:1px solid var(--line);margin-top:8px;padding-top:8px"><span>Total</span><span class="strong">${money(res.order.total)}</span></div>
        <div class="kv"><span>Deliver to</span><span>${escapeHtml(res.order.address || '')}, ${escapeHtml(res.order.county || '')}</span></div>
        <button class="btn btn--ghost btn--sm" style="margin-top:10px" data-action="open-order" data-id="${res.order.id}">${icon('box', 14)} Open order</button>
      </div>` : ''}
    </div>`;
  showDrawer(html);
}

async function openOrderDrawer(id) {
  const res = await api(`/api/admin/orders/${id}`);
  const o = res.order;
  const p = o.payment;
  const html = `
    <div class="drawer__head">
      <div><h3>Order ${escapeHtml(o.number)}</h3><div class="mono" style="font-size:11px;color:var(--muted)">${o.id}</div></div>
      <button class="close" data-action="close-drawer" aria-label="Close">${icon('close', 17)}</button>
    </div>
    <div class="drawer__body">
      <div class="drawer__section">
        <div class="amount-hero">${money(o.total)} <small>KES</small></div>
        <div class="kv"><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
        <div class="kv"><span>Delivery</span><span>${o.shipping === 0 ? 'Free' : money(o.shipping)}</span></div>
        <div class="kv"><span>Placed</span><span>${dateTime(o.created_at)}</span></div>
      </div>
      <div class="drawer__section">
        <h4>Customer</h4>
        <div class="kv"><span>Name</span><span>${escapeHtml(o.customer_name)}</span></div>
        <div class="kv"><span>Email</span><span>${escapeHtml(o.email)}</span></div>
        <div class="kv"><span>Phone</span><span>${escapeHtml(o.phone)}</span></div>
        <div class="kv"><span>Address</span><span>${escapeHtml(o.address || '')}, ${escapeHtml(o.county || '')}</span></div>
        ${o.notes ? `<div class="kv"><span>Notes</span><span>${escapeHtml(o.notes)}</span></div>` : ''}
      </div>
      <div class="drawer__section">
        <h4>Fulfilment</h4>
        <div class="field">
          <select data-action="order-status" data-id="${o.id}">
            ${ORDER_STATUSES.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}
          </select>
          <span class="hint">Changing this updates the customer’s tracking timeline.</span>
        </div>
      </div>
      <div class="drawer__section">
        <h4>Items</h4>
        <div class="items-list">
          ${o.items.map((i) => `<div class="row"><span>${escapeHtml(i.name)} <span class="muted">× ${i.qty}</span></span><span class="strong">${money(i.price * i.qty)}</span></div>`).join('')}
        </div>
      </div>
      <div class="drawer__section">
        <h4>Payment</h4>
        ${p ? `
          <div class="kv"><span>Status</span><span>${pill(p.status)}</span></div>
          <div class="kv"><span>Method</span><span>${p.method === 'mpesa' ? 'M-Pesa' : `${escapeHtml(p.card_brand || 'Card')} ···· ${escapeHtml(p.card_last4 || '')}`}</span></div>
          <div class="kv"><span>Payment ID</span><span class="mono">${p.id}</span></div>
          <div class="kv"><span>Refunded</span><span>${money(p.refunded_amount)}</span></div>
          <button class="btn btn--ghost btn--sm" style="margin-top:10px" data-action="open-payment" data-id="${p.id}">${icon('card', 14)} Open payment</button>
        ` : '<p class="muted" style="font-size:12.5px">No payment attached yet.</p>'}
      </div>
    </div>`;
  showDrawer(html);
}

function showDrawer(html) {
  let root = document.getElementById('drawer-root');
  if (!root) { root = document.createElement('div'); root.id = 'drawer-root'; document.body.appendChild(root); }
  root.innerHTML = `<div class="backdrop" data-action="close-drawer"></div><aside class="drawer">${html}</aside>`;
  requestAnimationFrame(() => {
    root.querySelector('.backdrop')?.classList.add('is-open');
    root.querySelector('.drawer')?.classList.add('is-open');
  });
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  const root = document.getElementById('drawer-root');
  if (!root || !root.innerHTML) return;
  root.querySelector('.backdrop')?.classList.remove('is-open');
  root.querySelector('.drawer')?.classList.remove('is-open');
  setTimeout(() => { root.innerHTML = ''; }, 250);
  document.body.style.overflow = '';
  refreshSoon();
}

/* ------------------------------ live events ------------------------------ */

function connectStream() {
  if (state.sse) state.sse.close();
  // Cookie-authenticated: no token in the URL, so nothing leaks through logs.
  const es = new EventSource('/api/admin/stream');
  state.sse = es;
  es.addEventListener('hello', () => setLive(true));
  es.addEventListener('activity', (event) => {
    try {
      const parsed = JSON.parse(event.data);
      state.events.unshift(parsed);
      state.events = state.events.slice(0, 40);
      const feed = document.getElementById('activity-feed');
      if (feed) feed.insertAdjacentHTML('afterbegin', feedItem(parsed));
      setLive(true);
      if (currentRoute() === 'ledger') ingestLedgerEvent(parsed);
      if (['payment.succeeded', 'charge.refunded', 'payout.paid'].includes(parsed.type)) {
        toast(`${parsed.type.replace('.', ' ')} · ${money(parsed.payload?.amount || 0)}`);
        refreshSoon();
      }
    } catch { /* ignore malformed events */ }
  });
  es.onerror = () => setLive(false);
}

function setLive(on) {
  ['live-pill', 'live-pill-2'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('is-off', !on);
  });
}

const refreshSoon = debounce(() => {
  if (document.querySelector('.drawer.is-open')) return;
  const route = currentRoute();
  if (route === 'overview' || route === 'payments' || route === 'refunds') renderRoute();
}, 700);

/* ------------------------------ actions ------------------------------ */

document.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;

  if (action === 'logout') {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch { /* ignore */ }
    token.clear();
    if (state.sse) state.sse.close();
    location.hash = '';
    location.reload();
    return;
  }
  if (action === 'revoke-session') {
    try {
      await api(`/api/admin/security/sessions/${encodeURIComponent(target.dataset.id)}`, { method: 'DELETE' });
      toast('Session revoked');
      if (currentRoute() === 'security') renderSecurity();
    } catch (error) { toast(error.message, 'error'); }
    return;
  }
  if (action === 'revoke-others') {
    try {
      await api('/api/admin/security/sessions/revoke-others', { method: 'POST' });
      toast('Signed out every other session');
      if (currentRoute() === 'security') renderSecurity();
    } catch (error) { toast(error.message, 'error'); }
    return;
  }
  if (action === 'security-refresh') { renderRoute(); return; }
  if (action === 'range') {
    state.range = Number(target.dataset.days);
    renderRoute();
    return;
  }
  if (action === 'refresh') { renderRoute(); return; }
  if (action === 'provider-test') {
    const out = document.getElementById('provider-test-result');
    target.disabled = true;
    if (out) out.textContent = 'Contacting the provider…';
    try {
      const res = await api('/api/admin/provider/test', { method: 'POST' });
      if (out) {
        out.textContent = res.ok
          ? `Connected. ${res.balances?.map((b) => `${b.currency} ${money(b.balance)}`).join(' · ') || 'Keys accepted.'}`
          : res.message;
        out.className = `provider-test ${res.ok ? 'is-ok' : 'is-bad'}`;
      }
    } catch (error) {
      if (out) { out.textContent = error.message; out.className = 'provider-test is-bad'; }
    }
    target.disabled = false;
    return;
  }
  if (action === 'go-payments') { location.hash = '#/payments'; return; }
  if (action === 'go-payouts') { location.hash = '#/payouts'; return; }
  if (action === 'scroll-payout-form') {
    document.getElementById('payout-form-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('payout-amount')?.focus();
    return;
  }
  if (action === 'open-payment') { await openPaymentDrawer(target.dataset.id); return; }
  if (action === 'ledger-export' || action === 'ledger-export-refunds') {
    const kind = action === 'ledger-export' ? 'payments' : 'refunds';
    const link = document.createElement('a');
    link.href = `/api/admin/export/${kind}.csv`;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast(`${kind === 'payments' ? 'Payments' : 'Refunds'} CSV downloading`);
    return;
  }
  if (action === 'ledger-simulate') {
    target.disabled = true;
    try {
      const res = await api('/api/admin/simulate-payment', { method: 'POST' });
      toast(`Test charge ${money(res.payment.amount)} created — watch the row stream in`);
    } catch (error) {
      toast(error.message, 'error');
    }
    target.disabled = false;
    return;
  }
  if (action === 'ledger-toggle-live') {
    state.ledger.live = !state.ledger.live;
    const label = document.getElementById('sheet-live-label');
    const button = document.getElementById('sheet-live-btn');
    if (label) label.textContent = state.ledger.live ? 'Live' : 'Paused';
    if (button) button.classList.toggle('is-off', !state.ledger.live);
    if (state.ledger.live) {
      const queued = state.ledger.queue.splice(0);
      queued.reverse().forEach((row) => upsertLedgerRow(row));
      hideSheetBadge();
    } else {
      updateLedgerBadge(0);
    }
    return;
  }
  if (action === 'ledger-scroll-top') {
    document.getElementById('sheet-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
    hideSheetBadge();
    return;
  }
  if (action === 'open-order') { await openOrderDrawer(target.dataset.id); return; }
  if (action === 'close-drawer') {
    if (event.target === target) closeDrawer();
    return;
  }
  if (action === 'copy') {
    try { await navigator.clipboard.writeText(target.dataset.copy); toast('Copied to clipboard'); }
    catch { toast('Copy failed — select the key manually', 'error'); }
    return;
  }
  if (action === 'customer-payments') {
    state.filters.paymentQ = target.dataset.email;
    state.filters.paymentStatus = 'all';
    location.hash = '#/payments';
    return;
  }
  if (action === 'refund-partial') {
    document.getElementById('refund-amount')?.focus();
    document.getElementById('refund-amount')?.select();
    return;
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target;
  const kind = form.dataset.form;
  if (!kind) return;
  event.preventDefault();

  if (kind === 'login') {
    const data = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      const res = await api('/api/admin/login', { method: 'POST', body: { email: data.email, password: data.password } });
      token.set(res.token);
      state.merchant = res.merchant;
      renderShell();
      if (!state.listening) {
        window.addEventListener('hashchange', renderRoute);
        state.listening = true;
      }
      connectStream();
    } catch (error) {
      const box = document.getElementById('login-error');
      if (box) {
        const left = error.data?.attempts_left;
        box.textContent = error.code === 'invalid_credentials' && typeof left === 'number'
          ? `${error.message} ${left} attempt${left === 1 ? '' : 's'} left before a 15-minute lock.`
          : error.message;
        box.style.display = 'block';
      }
      if (button) button.disabled = false;
    }
    return;
  }

  if (kind === 'refund') {
    const data = Object.fromEntries(new FormData(form));
    const amount = Number(data.amount_kes);
    if (!amount || amount <= 0) return toast('Enter a refund amount', 'error');
    const button = form.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'Refunding…'; }
    try {
      const res = await api(`/api/admin/payments/${form.dataset.id}/refunds`, {
        method: 'POST',
        body: { amount_kes: amount, reason: data.reason, note: data.note },
      });
      toast(`Refunded ${money(res.refund.amount)} to ${res.refund.reason.toLowerCase()}`);
      await openPaymentDrawer(form.dataset.id);
      refreshSoon();
    } catch (error) {
      toast(error.message, 'error');
      if (button) { button.disabled = false; button.innerHTML = `${icon('refund', 14)} Refund`; }
    }
    return;
  }

  if (kind === 'payout') {
    const data = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'Sending…'; }
    try {
      const res = await api('/api/admin/payouts', { method: 'POST', body: { amount_kes: Number(data.amount_kes) } });
      toast(`Payout of ${money(res.payout.amount)} sent to M-Pesa`);
      renderRoute();
    } catch (error) {
      toast(error.message, 'error');
      if (button) button.disabled = false;
    }
  }
});

document.addEventListener('change', async (event) => {
  const target = event.target;
  if (target.dataset.filter) {
    state.filters[target.dataset.filter] = target.value;
    renderRoute();
    return;
  }
  if (target.dataset.action === 'order-status') {
    try {
      await api(`/api/admin/orders/${target.dataset.id}`, { method: 'PATCH', body: { status: target.value } });
      toast(`Order marked ${statusLabel(target.value).toLowerCase()}`);
      if (currentRoute() === 'orders') renderRoute();
    } catch (error) {
      toast(error.message, 'error');
    }
  }
});

document.addEventListener('input', debounce((event) => {
  const target = event.target;
  const key = target.dataset.filter;
  if (!key) return;
  state.filters[key] = target.value;
  if (!['payments', 'orders', 'ledger'].includes(currentRoute())) return;
  renderRoute().then(() => {
    const input = document.querySelector(`[data-filter="${key}"]`);
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });
}, 350));

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeDrawer();
});

init();
