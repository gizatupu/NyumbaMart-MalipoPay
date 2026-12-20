import express from 'express';
import crypto from 'node:crypto';
import { all, get, run, nowIso } from './db.js';
import {
  createPayment, confirmCard, complete3ds, startMpesa, completeMpesa, getPayment,
  refundPayment, createPayout, availableBalance, pendingBalance, onEvent,
  finalizeCharge, failCharge, setProviderCheckout, markProviderRefund,
} from './payments.js';
import { ledgerRows, ledgerRow, ledgerTotals, paymentsCsv, refundsCsv } from './ledger.js';
import { provider, providerSummary } from './providers/index.js';
import {
  audit, burnPasswordCheck, cleanText, clearLoginFailures, clearedSessionCookie, clientIp,
  createSession, findSession, hashPassword, listSessions, loginLock, maskAddress, maskEmail,
  maskPhone, noteLoginFailure, originMatches, rateLimit, readCookie,
  revokeSessionBySid, securityPosture, SESSION_COOKIE, SESSION_TTL_MS,
  sessionCookie, touchSession, verifyPassword,
} from './security.js';

export const app = express();
app.disable('x-powered-by');
// One hop of reverse proxy in front of the app. A larger or wildcard trust
// setting would let a client spoof its address through X-Forwarded-For and
// dodge the per-IP rate limits.
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));

const publicBaseUrl = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

/* --------------------------- provider webhooks ---------------------------
   Raw body first: the signature is computed over the exact bytes Paystack sent,
   so this route has to be registered before express.json() sees the request. */

const handlePaystackEvent = (event) => {
  const data = event?.data || {};
  const payment = data.reference
    ? get('SELECT * FROM payments WHERE provider_ref = ? OR id = ?', String(data.reference), String(data.reference))
    : null;
  const at = nowIso();
  run('INSERT INTO events (type, object_id, payload, created_at) VALUES (?, ?, ?, ?)',
    `webhook.${event?.event || 'unknown'}`, payment?.id || data.reference || 'unknown',
    JSON.stringify({ provider: 'paystack', event: event?.event, id: data.id, status: data.status, amount: data.amount }), at);

  if (!payment) return;

  if (event.event === 'charge.success') {
    if (payment.status !== 'succeeded') {
      const auth = data.authorization || {};
      run('UPDATE payments SET method = ? WHERE id = ?', data.channel === 'mobile_money' ? 'mpesa' : 'card', payment.id);
      finalizeCharge(payment.id, {
        brand: auth.brand || auth.card_type || null,
        last4: auth.last4 || null,
        receipt: auth.receipt_number || data.receipt_number || null,
      });
    }
    return;
  }

  if (event.event === 'charge.failed') {
    failCharge(payment.id, data.gateway_response?.split(' ')[0]?.toLowerCase() || 'charge_failed',
      data.gateway_response || 'The payment was declined by the provider.');
    return;
  }

  if (event.event?.startsWith('refund.')) {
    const refund = get('SELECT * FROM refunds WHERE provider_ref = ?', String(data.id));
    if (refund) {
      markProviderRefund(refund.id, {
        providerRef: String(data.id),
        status: event.event === 'refund.processed' ? 'succeeded' : 'pending',
      });
    }
  }
};

app.post('/api/webhooks/paystack',
  rateLimit({ windowMs: 60_000, max: 120, scope: 'webhook' }),
  express.raw({ type: '*/*' }),
  (req, res) => {
    if (!provider) return res.status(503).json({ error: 'Paystack is not configured on this deployment.' });
    if (!provider.verifySignature(req.body, req.get('x-paystack-signature'))) {
      audit({ action: 'webhook.signature', outcome: 'denied', req, target: 'paystack', meta: { bytes: req.body?.length || 0 } });
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }
    let event;
    try { event = JSON.parse(req.body.toString('utf8')); } catch { return res.status(400).json({ error: 'Malformed payload.' }); }

    // Replays are acknowledged but never applied twice.
    const key = `paystack:${event?.event || 'unknown'}:${event?.data?.id ?? 'none'}`;
    const inserted = run('INSERT OR IGNORE INTO webhook_events (id, provider, type, received_at) VALUES (?, ?, ?, ?)',
      key, 'paystack', String(event?.event || 'unknown'), nowIso());
    if (!inserted.changes) {
      audit({ action: 'webhook.replay', outcome: 'blocked', req, target: key });
      return res.sendStatus(200);
    }
    res.sendStatus(200);
    try { handlePaystackEvent(event); } catch (error) { console.error('paystack webhook failed', error); }
  });

app.use(express.json({ limit: '100kb', strict: true }));

/* Cross-site writes are refused outright; the cookie is SameSite=Strict as well. */
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path.startsWith('/webhooks/')) return next();
  const origin = req.get('origin');
  if (origin && !originMatches(req)) {
    audit({ action: 'csrf.blocked', outcome: 'blocked', req, target: req.path });
    return res.status(403).json({ error: 'Cross-origin request blocked.', code: 'origin_mismatch' });
  }
  next();
});

app.use('/api', rateLimit({ windowMs: 60_000, max: 300, scope: 'api' }));
app.use('/api/admin', rateLimit({ windowMs: 60_000, max: 600, scope: 'admin' }));

/* ------------------------------ public config ------------------------------ */

app.get('/api/config', (req, res) => {
  const summary = providerSummary();
  res.json({
    store: { name: 'NyumbaMart', currency: 'KES', free_delivery_from: 5000, nairobi_delivery: 250, upcountry_delivery: 400 },
    payment: {
      ...summary,
      hosted_checkout: Boolean(provider),
      webhook_url: provider ? `${publicBaseUrl(req)}${summary.webhook_path}` : null,
    },
  });
});

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@nyumbamart.co.ke';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'malipo2026';
const FREE_SHIPPING = 500000;
const SHIPPING = { nairobi: 25000, other: 40000 };

const productShape = (row) => ({
  id: row.id,
  name: row.name,
  brand: row.brand,
  category: row.category,
  price: row.price,
  compare_at: row.compare_at,
  stock: row.stock,
  rating: row.rating,
  reviews: row.reviews,
  art: row.art,
  tone: row.tone,
  badge: row.badge,
  description: row.description,
  specs: row.specs ? JSON.parse(row.specs) : [],
  sku: row.sku,
  jumia_url: row.jumia_url,
  image: row.image || null,
  image_credit: row.image_credit ? JSON.parse(row.image_credit) : null,
  in_stock: row.stock > 0,
});

app.get('/api/categories', (req, res) => {
  const rows = all(`SELECT category, COUNT(*) AS count FROM products GROUP BY category`);
  res.json(rows);
});

app.get('/api/products', (req, res) => {
  const { q, category, sort, max } = req.query;
  const where = [];
  const params = [];
  if (q) {
    where.push('(LOWER(name) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(description) LIKE ?)');
    const term = `%${String(q).toLowerCase()}%`;
    params.push(term, term, term);
  }
  if (category && category !== 'all') { where.push('category = ?'); params.push(category); }
  if (max) { where.push('price <= ?'); params.push(Number(max) * 100); }
  const order = sort === 'price_asc' ? 'price ASC'
    : sort === 'price_desc' ? 'price DESC'
      : sort === 'rating' ? 'rating DESC'
        : sort === 'new' ? 'rowid DESC'
          : 'reviews DESC';
  const rows = all(`SELECT * FROM products ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${order}`, ...params);
  res.json({ products: rows.map(productShape), count: rows.length });
});

app.get('/api/products/:id', (req, res) => {
  const row = get('SELECT * FROM products WHERE id = ?', req.params.id);
  if (!row) return res.status(404).json({ error: 'Product not found' });
  res.json({ product: productShape(row) });
});

const placeOrder = (payload = {}) => {
  const { customer = {}, items = [], county = 'Nairobi', address = '', notes = '', method = 'card' } = payload;
  const name = String(customer.name || '').trim();
  const email = String(customer.email || '').trim();
  const phone = String(customer.phone || '').trim();

  if (name.length < 2) return { error: { status: 400, message: 'Enter the recipient’s full name.' } };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: { status: 400, message: 'Enter a valid email address.' } };
  if (!/^(\+?254|0)[17]\d{8}$/.test(phone.replace(/\s/g, ''))) return { error: { status: 400, message: 'Enter a valid Kenyan phone number.' } };
  if (!Array.isArray(items) || items.length === 0) return { error: { status: 400, message: 'Your cart is empty.' } };

  const lines = [];
  for (const item of items) {
    const product = get('SELECT * FROM products WHERE id = ?', item.id);
    const qty = Math.max(1, Math.min(20, Number(item.qty) || 1));
    if (!product) return { error: { status: 400, message: 'A product in your cart is no longer available.' } };
    if (product.stock < qty) return { error: { status: 409, message: `${product.name} has only ${product.stock} left in stock.` } };
    lines.push({ product, qty });
  }

  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.qty, 0);
  const shipping = subtotal >= FREE_SHIPPING ? 0 : (String(county).toLowerCase() === 'nairobi' ? SHIPPING.nairobi : SHIPPING.other);
  const total = subtotal + shipping;
  const orderId = `ord_${crypto.randomBytes(8).toString('hex')}`;
  const stamp = new Date();
  const number = `NYM-${String(stamp.getFullYear()).slice(2)}${String(stamp.getMonth() + 1).padStart(2, '0')}${String(stamp.getDate()).padStart(2, '0')}-${String(crypto.randomInt(1000, 9999))}`;
  const at = nowIso();

  run(`INSERT INTO orders (id, number, customer_name, email, phone, county, address, notes, subtotal, shipping, total, status, payment_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, ?, ?)`,
    orderId, number, name, email, phone, county, address, notes, subtotal, shipping, total, at, at);
  for (const l of lines) {
    run(`INSERT INTO order_items (order_id, product_id, name, brand, price, qty, art, tone, image)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      orderId, l.product.id, l.product.name, l.product.brand, l.product.price, l.qty,
      l.product.art, l.product.tone, l.product.image);
  }

  const payment = createPayment({
    orderId, amount: total, customerName: name, customerEmail: email,
    description: `NyumbaMart order ${number}`, method,
  });
  run('UPDATE orders SET payment_id = ? WHERE id = ?', payment.id, orderId);

  return {
    order: { id: orderId, number, subtotal, shipping, total, status: 'pending', county, address, email, phone, customer_name: name },
    payment,
    method,
  };
};

const startHostedCheckout = async (req, order, payment) => {
  if (!provider) return null;
  const init = await provider.initialize({
    email: order.email,
    amount: order.total,
    reference: order.number,
    callbackUrl: `${publicBaseUrl(req)}/#/pay/return`,
    metadata: { order_number: order.number, customer: order.customer_name, store: 'NyumbaMart' },
  });
  return setProviderCheckout(payment.id, {
    provider: provider.name,
    reference: init.reference,
    checkoutUrl: init.authorization_url,
    accessCode: init.access_code,
  });
};

app.post('/api/checkout',
  rateLimit({ windowMs: 60_000, max: 10, scope: 'checkout', message: 'Too many checkout attempts. Please wait a moment.' }),
  async (req, res) => {
  const result = placeOrder(req.body || {});
  if (result.error) return res.status(result.error.status).json({ error: result.error.message });

  if (provider) {
    try {
      const payment = await startHostedCheckout(req, result.order, result.payment);
      return res.status(201).json({
        order: result.order, payment, checkout_url: payment.checkout_url,
        provider: providerSummary(), client_hint: 'Redirecting you to Paystack to pay.',
      });
    } catch (error) {
      return res.status(error.status || 502).json({
        error: `Paystack could not start the payment: ${error.message}`,
        code: error.code, order: result.order, payment: result.payment,
      });
    }
  }

  res.status(201).json({
    order: result.order,
    payment: result.payment,
    provider: providerSummary(),
    client_hint: result.method === 'mpesa' ? 'Confirm the STK push on your phone.' : 'Enter your card details to complete payment.',
  });
});

app.post('/api/orders/:id/payment',
  rateLimit({ windowMs: 60_000, max: 10, scope: 'checkout' }),
  async (req, res) => {
  const order = get('SELECT * FROM orders WHERE id = ?', req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (order.status !== 'pending' && order.status !== 'failed') {
    return res.status(409).json({ error: 'This order is already paid.' });
  }
  const payment = createPayment({
    orderId: order.id, amount: order.total, customerName: order.customer_name,
    customerEmail: order.email, description: `NyumbaMart order ${order.number}`,
    method: req.body?.method || 'card',
  });
  run(`UPDATE orders SET payment_id = ?, status = 'pending', updated_at = ? WHERE id = ?`, payment.id, nowIso(), order.id);

  if (provider) {
    try {
      const hosted = await startHostedCheckout(req, order, payment);
      return res.status(201).json({ order, payment: hosted, checkout_url: hosted.checkout_url, provider: providerSummary() });
    } catch (error) {
      return res.status(error.status || 502).json({ error: `Paystack could not start the payment: ${error.message}`, code: error.code });
    }
  }
  res.status(201).json({ order, payment, provider: providerSummary() });
});

app.post('/api/payments/:id/verify',
  rateLimit({ windowMs: 60_000, max: 60, scope: 'payment-action' }),
  async (req, res) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', req.params.id);
  if (!payment) return res.status(404).json({ error: 'Payment not found' });

  if (!provider || payment.provider !== provider.name) {
    return res.json({ payment: publicStatus(getPayment(payment.id)), verified: false, mode: 'sandbox' });
  }

  try {
    const tx = await provider.verify(payment.provider_ref || payment.id);
    const auth = tx.authorization || {};

    if (tx.status === 'success') {
      run('UPDATE payments SET method = ? WHERE id = ?', tx.channel === 'mobile_money' ? 'mpesa' : 'card', payment.id);
      const updated = finalizeCharge(payment.id, {
        brand: auth.brand || auth.card_type || null,
        last4: auth.last4 || null,
        receipt: auth.receipt_number || tx.receipt_number || null,
      });
      return res.json({ payment: publicStatus(updated), verified: true, provider: { status: tx.status, channel: tx.channel, gateway: tx.gateway_response } });
    }

    if (['failed', 'abandoned', 'reversed'].includes(tx.status)) {
      const failed = failCharge(payment.id,
        tx.gateway_response?.split(' ')[0]?.toLowerCase() || 'payment_failed',
        tx.gateway_response || 'The payment did not complete.');
      return res.json({ payment: publicStatus(failed), verified: true, provider: { status: tx.status, gateway: tx.gateway_response } });
    }

    return res.json({ payment: publicStatus(getPayment(payment.id)), verified: false, provider: { status: tx.status } });
  } catch (error) {
    return res.status(error.status || 502).json({ error: error.message, code: error.code });
  }
});

const publicStatus = (payment) => {
  if (!payment) return null;
  const { customer_name, customer_email, description, metadata, ...safe } = payment;
  return safe;
};

const payAction = (fn) => (req, res) => {
  const result = fn(req.params.id, req.body || {});
  if (!result) return res.status(404).json({ error: 'Payment not found' });
  if (result.error) return res.status(result.error.status || 400).json({ error: result.error.message, code: result.error.code });
  res.json(result);
};

app.post('/api/payments/:id/confirm-card', payAction((id, body) => confirmCard(id, body.card || body)));
app.post('/api/payments/:id/3ds', payAction((id, body) => ({ payment: complete3ds(id, body) })));
app.post('/api/payments/:id/mpesa', payAction((id, body) => startMpesa(id, body.phone)));
app.post('/api/payments/:id/mpesa/complete', payAction((id) => ({ payment: completeMpesa(id) })));

app.get('/api/payments/:id',
  rateLimit({ windowMs: 60_000, max: 120, scope: 'payment-read' }),
  (req, res) => {
    const payment = getPayment(req.params.id);
    if (!payment) return res.status(404).json({ error: 'Payment not found' });
    const order = payment.order_id ? get('SELECT number, status, total FROM orders WHERE id = ?', payment.order_id) : null;
    res.json({ payment: publicStatus(payment), order });
  });

app.get('/api/orders/:number',
  rateLimit({ windowMs: 60_000, max: 20, scope: 'track' }),
  (req, res) => {
  const order = get('SELECT * FROM orders WHERE number = ?', req.params.number);
  if (!order) return res.status(404).json({ error: 'We could not find an order with that number.' });
  if (String(req.query.email || '').toLowerCase() !== String(order.email).toLowerCase()) {
    return res.status(403).json({ error: 'The email does not match this order.' });
  }
  const items = all('SELECT * FROM order_items WHERE order_id = ?', order.id);
  const payment = order.payment_id ? get('SELECT * FROM payments WHERE id = ?', order.payment_id) : null;
  res.json({
    order: {
      ...order,
      email: maskEmail(order.email),
      phone: maskPhone(order.phone),
      address: maskAddress(order.address),
      notes: order.notes ? cleanText(order.notes, 120) : order.notes,
      items,
      payment: payment && {
        id: payment.id, status: payment.status, method: payment.method, amount: payment.amount,
        card_brand: payment.card_brand, card_last4: payment.card_last4, mpesa_receipt: payment.mpesa_receipt,
        refunded_amount: payment.refunded_amount, failure_message: payment.failure_message,
      },
    },
  });
});

/* ----------------------------- admin auth ----------------------------- */

const MERCHANT = { name: 'NyumbaMart Ltd', email: ADMIN_EMAIL, id: 'acct_nyumba_ke' };

// Passwords are compared against a scrypt digest, never the plaintext env var.
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH || hashPassword(ADMIN_PASSWORD);

const safeEqual = (a, b) => {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};

const requireAdmin = (req, res, next) => {
  const header = req.get('authorization') || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const cookie = readCookie(req, SESSION_COOKIE);
  const session = findSession(bearer || cookie);
  if (!session) {
    if (cookie && !bearer) res.setHeader('Set-Cookie', clearedSessionCookie(req));
    return res.status(401).json({ error: 'Sign in to continue.', code: 'unauthenticated' });
  }
  // A cookie-authenticated write must originate from this host (defence in depth
  // on top of SameSite=Strict).
  if (!bearer && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !originMatches(req)) {
    audit({ action: 'csrf.blocked', outcome: 'blocked', actor: session.email, req, target: req.path });
    return res.status(403).json({ error: 'Cross-site request blocked.', code: 'origin_mismatch' });
  }
  touchSession(session);
  req.admin = { email: session.email, sid: session.sid, via: bearer ? 'token' : 'cookie' };
  next();
};

const loginLimiter = rateLimit({
  windowMs: 60_000, max: 5, scope: 'login',
  key: (req) => clientIp(req),
  message: 'Too many sign-in attempts from this address. Wait a minute and try again.',
});

app.post('/api/admin/login', loginLimiter, (req, res) => {
  const email = cleanText(req.body?.email, 160).toLowerCase();
  const password = String(req.body?.password || '').slice(0, 200);

  const lock = loginLock(req, email);
  if (lock.locked) {
    audit({ action: 'admin.login', outcome: 'blocked', actor: email, req, meta: { reason: 'locked' } });
    res.setHeader('Retry-After', String(lock.retryAfter));
    return res.status(429).json({
      error: `Too many failed attempts. Try again in ${Math.ceil(lock.retryAfter / 60)} minutes.`,
      code: 'locked', retry_after: lock.retryAfter,
    });
  }

  const emailOk = safeEqual(email, ADMIN_EMAIL.toLowerCase());
  const passwordOk = verifyPassword(password, ADMIN_PASSWORD_HASH);
  if (!emailOk) burnPasswordCheck(password);

  if (!email || !password || !emailOk || !passwordOk) {
    const state = noteLoginFailure(lock.key);
    audit({
      action: 'admin.login', outcome: 'denied', actor: email || 'unknown', req,
      meta: { attempts: state.attempts, locked: state.locked },
    });
    if (state.locked) {
      res.setHeader('Retry-After', '900');
      return res.status(429).json({
        error: 'Too many failed attempts. The account is locked for 15 minutes.',
        code: 'locked', retry_after: 900,
      });
    }
    return res.status(401).json({
      error: 'Wrong email or password.',
      code: 'invalid_credentials',
      attempts_left: Math.max(0, 5 - state.attempts),
    });
  }

  clearLoginFailures(lock.key);
  const token = createSession(req, ADMIN_EMAIL);
  audit({ action: 'admin.login', outcome: 'success', actor: ADMIN_EMAIL, req, meta: { via: 'password' } });
  res.setHeader('Set-Cookie', sessionCookie(req, token, Math.floor(SESSION_TTL_MS / 1000)));
  res.json({
    token,
    expires_in: Math.floor(SESSION_TTL_MS / 1000),
    merchant: MERCHANT,
  });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  revokeSessionBySid(req.admin.sid);
  audit({ action: 'admin.logout', actor: req.admin.email, req });
  res.setHeader('Set-Cookie', clearedSessionCookie(req));
  res.json({ ok: true });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  res.json({ merchant: MERCHANT, session: { id: req.admin.sid, via: req.admin.via } });
});

/* --------------------------- security console --------------------------- */

const sessionView = (req) => (row) => ({
  id: row.sid,
  email: row.email,
  created_at: row.created_at,
  last_seen_at: row.last_seen_at,
  expires_at: row.expires_at,
  ip: row.ip,
  device: String(row.ua || '').slice(0, 80) || 'Unknown client',
  current: row.sid === req.admin.sid,
});

app.get('/api/admin/security', requireAdmin, (req, res) => {
  const sessions = listSessions().filter((s) => s.sid).map(sessionView(req));
  res.json({
    posture: securityPosture({ provider, publicUrl: publicBaseUrl(req) }),
    sessions,
    limits: {
      login_per_minute: 5,
      api_per_minute: 300,
      admin_per_minute: 600,
      lockout_after_failures: 5,
      lockout_minutes: 15,
      session_hours: 8,
      idle_minutes: 30,
    },
    audit_count: get('SELECT COUNT(*) AS n FROM audit_log').n,
    blocked_count: get("SELECT COUNT(*) AS n FROM audit_log WHERE outcome != 'success'").n,
  });
});

app.get('/api/admin/security/audit', requireAdmin, (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 80));
  const outcome = cleanText(req.query.outcome, 20);
  const rows = outcome && outcome !== 'all'
    ? all('SELECT * FROM audit_log WHERE outcome = ? ORDER BY id DESC LIMIT ?', outcome, limit)
    : all('SELECT * FROM audit_log ORDER BY id DESC LIMIT ?', limit);
  res.json({
    entries: rows.map((row) => ({
      ...row,
      meta: row.meta ? (() => { try { return JSON.parse(row.meta); } catch { return null; } })() : null,
    })),
  });
});

app.delete('/api/admin/security/sessions/:sid', requireAdmin, (req, res) => {
  revokeSessionBySid(req.params.sid);
  audit({ action: 'session.revoke', actor: req.admin.email, req, target: req.params.sid });
  res.json({ ok: true, sessions: listSessions().filter((s) => s.sid).map(sessionView(req)) });
});

app.post('/api/admin/security/sessions/revoke-others', requireAdmin, (req, res) => {
  const keep = get('SELECT token FROM sessions WHERE sid = ?', req.admin.sid);
  if (keep) run('DELETE FROM sessions WHERE token != ?', keep.token);
  audit({ action: 'session.revoke_others', actor: req.admin.email, req });
  res.json({ ok: true, sessions: listSessions().filter((s) => s.sid).map(sessionView(req)) });
});

/* ----------------------------- admin data ----------------------------- */

const rangeStart = (days) => new Date(Date.now() - days * 86400000).toISOString();

app.get('/api/admin/metrics', requireAdmin, (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
  const since = rangeStart(days);

  const totals = get(`SELECT
      COALESCE(SUM(CASE WHEN status IN ('succeeded','partially_refunded','refunded') THEN amount END), 0) AS gross,
      COALESCE(SUM(CASE WHEN status IN ('succeeded','partially_refunded','refunded') THEN fee END), 0) AS fees,
      COALESCE(SUM(refunded_amount), 0) AS refunded,
      COALESCE(SUM(CASE WHEN status IN ('succeeded','partially_refunded','refunded') THEN 1 END), 0) AS succeeded,
      COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 END), 0) AS failed
    FROM payments WHERE created_at >= ?`, since);

  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const today = get(`SELECT COALESCE(SUM(amount),0) AS gross, COUNT(*) AS count FROM payments
    WHERE status IN ('succeeded','partially_refunded','refunded') AND captured_at >= ?`, todayStart.toISOString());

  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - i);
    const end = new Date(start.getTime() + 86400000);
    const row = get(`SELECT COALESCE(SUM(amount),0) AS gross, COUNT(*) AS count,
        COALESCE(SUM(refunded_amount),0) AS refunded
      FROM payments WHERE status IN ('succeeded','partially_refunded','refunded')
      AND captured_at >= ? AND captured_at < ?`, start.toISOString(), end.toISOString());
    series.push({ date: start.toISOString().slice(0, 10), gross: row.gross, refunded: row.refunded, count: row.count });
  }

  const methods = all(`SELECT method, COUNT(*) AS count, COALESCE(SUM(amount),0) AS amount
    FROM payments WHERE status IN ('succeeded','partially_refunded','refunded') AND created_at >= ?
    GROUP BY method`, since);

  const topProducts = all(`SELECT oi.name, oi.brand, SUM(oi.qty) AS units, SUM(oi.qty * oi.price) AS revenue
    FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE o.created_at >= ? GROUP BY oi.product_id ORDER BY units DESC LIMIT 5`, since);

  const recent = all(`SELECT * FROM payments ORDER BY created_at DESC LIMIT 8`);

  const attempts = totals.succeeded + totals.failed;
  res.json({
    range_days: days,
    gross: totals.gross,
    fees: totals.fees,
    refunded: totals.refunded,
    net: totals.gross - totals.fees - totals.refunded,
    succeeded: totals.succeeded,
    failed: totals.failed,
    success_rate: attempts ? totals.succeeded / attempts : 0,
    today,
    available: availableBalance(),
    pending: pendingBalance(),
    series,
    methods,
    top_products: topProducts,
    recent: recent.map((p) => ({ ...p, metadata: undefined })),
  });
});

app.get('/api/admin/payments', requireAdmin, (req, res) => {
  const { status, method, q, limit = 100 } = req.query;
  const where = [];
  const params = [];
  if (status && status !== 'all') {
    if (status === 'captured') where.push(`status IN ('succeeded','partially_refunded','refunded')`);
    else { where.push('status = ?'); params.push(status); }
  }
  if (method && method !== 'all') { where.push('method = ?'); params.push(method); }
  if (q) {
    where.push(`(LOWER(id) LIKE ? OR LOWER(customer_email) LIKE ? OR LOWER(customer_name) LIKE ? OR LOWER(order_id) LIKE ?)`);
    const term = `%${String(q).toLowerCase()}%`;
    params.push(term, term, term, term);
  }
  const rows = all(`SELECT * FROM payments ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY created_at DESC LIMIT ?`, ...params, Math.min(500, Number(limit) || 100));
  const orderNumbers = new Map(all('SELECT id, number FROM orders').map((o) => [o.id, o.number]));
  res.json({ payments: rows.map((p) => ({ ...p, order_number: orderNumbers.get(p.order_id) || null })) });
});

app.get('/api/admin/payments/:id', requireAdmin, (req, res) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', req.params.id);
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  const order = payment.order_id ? get('SELECT * FROM orders WHERE id = ?', payment.order_id) : null;
  const items = order ? all('SELECT * FROM order_items WHERE order_id = ?', order.id) : [];
  const refunds = all('SELECT * FROM refunds WHERE payment_id = ? ORDER BY created_at DESC', payment.id);
  const events = all('SELECT * FROM events WHERE object_id = ? ORDER BY created_at DESC', payment.id);
  res.json({ payment, order: order && { ...order, items }, refunds, events });
});

app.post('/api/admin/payments/:id/refunds', requireAdmin, async (req, res) => {
  const { amount_kes, reason, note } = req.body || {};
  const amount = amount_kes === undefined || amount_kes === '' || amount_kes === null ? undefined : Math.round(Number(amount_kes) * 100);

  const payment = get('SELECT * FROM payments WHERE id = ?', req.params.id);
  if (!payment) return res.status(404).json({ error: 'Payment not found' });

  let providerRefund = null;
  if (provider && payment.provider === provider.name && payment.provider_ref) {
    const requested = amount ?? (payment.amount - payment.refunded_amount);
    if (!Number.isFinite(requested) || requested <= 0) {
      return res.status(400).json({ error: 'Refund amount must be greater than zero.' });
    }
    try {
      providerRefund = await provider.refund({
        reference: payment.provider_ref,
        amount: requested,
        note: note || reason || 'NyumbaMart refund',
      });
    } catch (error) {
      return res.status(error.status || 502).json({
        error: `Paystack refused the refund: ${error.message}`,
        code: error.code,
      });
    }
  }

  const result = refundPayment(req.params.id, {
    amount, reason, note,
    provider: providerRefund ? provider.name : null,
    providerRef: providerRefund ? String(providerRefund.id) : null,
    status: providerRefund && providerRefund.status !== 'processed' ? 'pending' : 'succeeded',
  });
  if (result.error) return res.status(result.error.status || 400).json({ error: result.error.message });
  audit({
    action: 'refund.issue', actor: req.admin.email, req, target: req.params.id,
    meta: { amount: result.refund?.amount ?? amount, reason: reason || null, via: providerRefund ? 'provider' : 'sandbox' },
  });
  res.status(201).json({ ...result, provider_refund: providerRefund });
});

app.get('/api/admin/provider', requireAdmin, (req, res) => {
  const summary = providerSummary();
  res.json({
    ...summary,
    configured: Boolean(provider),
    webhook_url: provider ? `${publicBaseUrl(req)}${summary.webhook_path}` : null,
    public_base_url: publicBaseUrl(req),
    env: {
      PAYSTACK_SECRET_KEY: Boolean(process.env.PAYSTACK_SECRET_KEY),
      PAYSTACK_PUBLIC_KEY: Boolean(process.env.PAYSTACK_PUBLIC_KEY),
      PAYSTACK_CURRENCY: process.env.PAYSTACK_CURRENCY || 'KES',
      PAYSTACK_CHANNELS: process.env.PAYSTACK_CHANNELS || 'card,mobile_money',
      PUBLIC_URL: process.env.PUBLIC_URL || null,
    },
  });
});

app.post('/api/admin/provider/test', requireAdmin, async (req, res) => {
  if (!provider) {
    return res.json({
      ok: false, mode: 'sandbox',
      message: 'Sandbox mode. Set PAYSTACK_SECRET_KEY (and PAYSTACK_PUBLIC_KEY) to connect Paystack, then restart.',
    });
  }
  try {
    const balances = await provider.balance();
    audit({ action: 'provider.test', actor: req.admin.email, req, target: provider.name, meta: { ok: true } });
    res.json({ ok: true, mode: provider.mode, balances });
  } catch (error) {
    audit({ action: 'provider.test', outcome: 'failed', actor: req.admin.email, req, target: provider.name, meta: { error: error.message } });
    res.status(502).json({ ok: false, mode: provider.mode, message: error.message, code: error.code });
  }
});

app.get('/api/admin/refunds', requireAdmin, (req, res) => {
  const rows = all(`SELECT r.*, p.customer_name, p.customer_email, p.method, p.card_brand, p.card_last4,
      o.number AS order_number
    FROM refunds r
    LEFT JOIN payments p ON p.id = r.payment_id
    LEFT JOIN orders o ON o.id = r.order_id
    ORDER BY r.created_at DESC LIMIT 200`);
  const totals = get(`SELECT COALESCE(SUM(amount),0) AS total, COUNT(*) AS count FROM refunds`);
  res.json({ refunds: rows, totals });
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const { status, q } = req.query;
  const where = [];
  const params = [];
  if (status && status !== 'all') { where.push('o.status = ?'); params.push(status); }
  if (q) {
    where.push(`(LOWER(o.number) LIKE ? OR LOWER(o.customer_name) LIKE ? OR LOWER(o.email) LIKE ?)`);
    const term = `%${String(q).toLowerCase()}%`;
    params.push(term, term, term);
  }
  const rows = all(`SELECT o.*, (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count,
      p.status AS payment_status, p.method AS payment_method
    FROM orders o LEFT JOIN payments p ON p.id = o.payment_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY o.created_at DESC LIMIT 200`, ...params);
  res.json({ orders: rows });
});

app.get('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const order = get('SELECT * FROM orders WHERE id = ?', req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const items = all('SELECT * FROM order_items WHERE order_id = ?', order.id);
  const payment = order.payment_id ? get('SELECT * FROM payments WHERE id = ?', order.payment_id) : null;
  res.json({ order: { ...order, items, payment } });
});

const ORDER_FLOW = ['pending', 'processing', 'packed', 'shipped', 'delivered'];

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const { status } = req.body || {};
  const allowed = [...ORDER_FLOW, 'cancelled', 'refunded', 'failed'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Unknown order status.' });
  const order = get('SELECT * FROM orders WHERE id = ?', req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  run('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', status, nowIso(), order.id);
  audit({ action: 'order.status', actor: req.admin.email, req, target: order.number, meta: { from: order.status, to: status } });
  res.json({ order: get('SELECT * FROM orders WHERE id = ?', order.id) });
});

app.get('/api/admin/customers', requireAdmin, (req, res) => {
  const rows = all(`SELECT customer_email AS email, customer_name AS name,
      COUNT(*) AS payments, COALESCE(SUM(amount),0) AS spend, COALESCE(SUM(refunded_amount),0) AS refunded,
      MAX(created_at) AS last_seen, MIN(created_at) AS first_seen
    FROM payments WHERE status IN ('succeeded','partially_refunded','refunded')
    GROUP BY LOWER(customer_email) ORDER BY spend DESC LIMIT 100`);
  res.json({ customers: rows });
});

app.get('/api/admin/payouts', requireAdmin, (req, res) => {
  const payouts = all('SELECT * FROM payouts ORDER BY created_at DESC LIMIT 100');
  const totals = get(`SELECT COALESCE(SUM(amount),0) AS total, COUNT(*) AS count FROM payouts WHERE status = 'paid'`);
  const next = new Date(); next.setHours(18, 0, 0, 0);
  if (next.getTime() < Date.now()) next.setDate(next.getDate() + 1);
  res.json({ payouts, totals, available: availableBalance(), pending: pendingBalance(), next_payout: next.toISOString() });
});

app.post('/api/admin/payouts', requireAdmin, (req, res) => {
  const amount = req.body?.amount_kes ? Math.round(Number(req.body.amount_kes) * 100) : undefined;
  const result = createPayout(amount);
  if (result.error) return res.status(result.error.status || 400).json({ error: result.error.message });
  audit({ action: 'payout.create', actor: req.admin.email, req, target: result.payout?.id, meta: { amount } });
  res.status(201).json(result);
});

app.get('/api/admin/ledger', requireAdmin, (req, res) => {
  const rows = ledgerRows({
    status: req.query.status,
    method: req.query.method,
    q: req.query.q,
    limit: req.query.limit,
  });
  res.json({ rows, totals: ledgerTotals(rows), count: rows.length, server_time: nowIso() });
});

app.get('/api/admin/ledger/:id', requireAdmin, (req, res) => {
  const row = ledgerRow(req.params.id);
  if (!row) return res.status(404).json({ error: 'Payment not found' });
  res.json({ row });
});

app.get('/api/admin/export/payments.csv', requireAdmin, (req, res) => {
  audit({ action: 'export.payments', actor: req.admin.email, req });
  const csv = paymentsCsv({ status: req.query.status, method: req.query.method, q: req.query.q });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="nyumbamart-payments-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`\uFEFF${csv}`);
});

app.get('/api/admin/export/refunds.csv', requireAdmin, (req, res) => {
  audit({ action: 'export.refunds', actor: req.admin.email, req });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="nyumbamart-refunds-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`\uFEFF${refundsCsv()}`);
});

const SIM_PEOPLE = [
  ['Wanjiku Kamau', 'wanjiku.kamau@gmail.com'],
  ['Brian Otieno', 'brian.otieno@gmail.com'],
  ['Amina Hassan', 'amina.hassan@outlook.com'],
  ['Peter Mwangi', 'peter.mwangi@gmail.com'],
  ['Faith Njeri', 'faith.njeri@yahoo.com'],
  ['Hassan Ali', 'hassan.ali@gmail.com'],
  ['Grace Achieng', 'grace.achieng@gmail.com'],
  ['Victor Ochieng', 'victor.ochieng@gmail.com'],
  ['Mercy Chebet', 'mercy.chebet@gmail.com'],
  ['Lydia Wambui', 'lydia.wambui@gmail.com'],
];
const SIM_COUNTIES = ['Nairobi', 'Kiambu', 'Mombasa', 'Kisumu', 'Nakuru', 'Machakos', 'Eldoret'];
const SIM_AREAS = ['Kilimani, Wood Ave', 'Westlands, Ring Rd', 'Karen, Ngong Rd', 'Kileleshwa, Ole Dume Rd', 'Lavington, James Gichuru Rd'];
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

app.post('/api/admin/simulate-payment', requireAdmin, (req, res) => {
  const product = get('SELECT * FROM products WHERE stock > 0 ORDER BY RANDOM() LIMIT 1');
  if (!product) return res.status(409).json({ error: 'No products in stock to sell.' });
  const [name, email] = pickOne(SIM_PEOPLE);
  const phone = `07${String(crypto.randomInt(10000000, 99999999))}`;
  const method = Math.random() < 0.65 ? 'card' : 'mpesa';

  const result = placeOrder({
    customer: { name, email, phone },
    items: [{ id: product.id, qty: 1 + Math.floor(Math.random() * 2) }],
    county: pickOne(SIM_COUNTIES),
    address: pickOne(SIM_AREAS),
    method,
  });
  if (result.error) return res.status(result.error.status || 400).json({ error: result.error.message });

  if (method === 'card') {
    const number = Math.random() < 0.9 ? '4242424242424242' : '4000000000000002';
    confirmCard(result.payment.id, { number, exp_month: 12, exp_year: 2030, cvc: '123' });
  } else {
    startMpesa(result.payment.id, phone);
    completeMpesa(result.payment.id);
  }

  audit({ action: 'payment.simulate', actor: req.admin.email, req, target: result.payment.id, meta: { method } });
  res.status(201).json({ ok: true, order: result.order, payment: getPayment(result.payment.id) });
});

app.get('/api/admin/events', requireAdmin, (req, res) => {
  const rows = all('SELECT * FROM events ORDER BY created_at DESC LIMIT 120');
  res.json({ events: rows.map((e) => ({ ...e, payload: JSON.parse(e.payload || '{}') })) });
});

app.get('/api/admin/stream', requireAdmin, (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`event: hello\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  const client = (payload) => res.write(`event: activity\ndata: ${JSON.stringify(payload)}\n\n`);
  const unsubscribe = subscribe(client);
  const beat = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => { clearInterval(beat); unsubscribe(); });
});

const clients = new Set();
const subscribe = (fn) => { clients.add(fn); return () => clients.delete(fn); };
let eventSeq = 0;
const enrichEvent = (event) => {
  const payload = event.payload || {};
  const candidate = payload.payment_id || payload.id;
  const row = typeof candidate === 'string' && candidate.startsWith('pi_') ? ledgerRow(candidate) : null;
  return { ...event, payload, row, seq: ++eventSeq, ingested_at: nowIso() };
};

onEvent((event) => {
  const enriched = enrichEvent(event);
  for (const client of clients) { try { client(enriched); } catch { clients.delete(client); } }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
