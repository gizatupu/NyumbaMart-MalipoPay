import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { products } from './catalog.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dataDir = path.join(root, 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(process.env.DB_PATH || path.join(dataDir, 'nyumba.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, brand TEXT, category TEXT, price INTEGER NOT NULL,
    compare_at INTEGER, stock INTEGER NOT NULL, rating REAL, reviews INTEGER, art TEXT, tone TEXT,
    badge TEXT, description TEXT, specs TEXT, sku TEXT, jumia_url TEXT,
    image TEXT, image_credit TEXT
  );
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, number TEXT UNIQUE, customer_name TEXT, email TEXT, phone TEXT,
    county TEXT, address TEXT, notes TEXT, subtotal INTEGER, shipping INTEGER, total INTEGER,
    status TEXT, payment_id TEXT, created_at TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT, product_id TEXT, name TEXT,
    brand TEXT, price INTEGER, qty INTEGER, art TEXT, tone TEXT, image TEXT
  );
  CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY, order_id TEXT, amount INTEGER, fee INTEGER, net INTEGER,
    currency TEXT DEFAULT 'KES', status TEXT, method TEXT, card_brand TEXT, card_last4 TEXT,
    mpesa_phone TEXT, mpesa_receipt TEXT, failure_code TEXT, failure_message TEXT,
    customer_name TEXT, customer_email TEXT, description TEXT, created_at TEXT, captured_at TEXT,
    refunded_amount INTEGER DEFAULT 0, metadata TEXT,
    provider TEXT, provider_ref TEXT, checkout_url TEXT, access_code TEXT
  );
  CREATE TABLE IF NOT EXISTS refunds (
    id TEXT PRIMARY KEY, payment_id TEXT, order_id TEXT, amount INTEGER, reason TEXT,
    note TEXT, status TEXT, created_by TEXT, created_at TEXT,
    provider TEXT, provider_ref TEXT
  );
  CREATE TABLE IF NOT EXISTS ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, amount INTEGER, payment_id TEXT,
    refund_id TEXT, payout_id TEXT, description TEXT, created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS payouts (
    id TEXT PRIMARY KEY, amount INTEGER, status TEXT, method TEXT, destination TEXT,
    arrival_date TEXT, created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, object_id TEXT, payload TEXT, created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, email TEXT, created_at TEXT,
    last_seen_at TEXT, expires_at TEXT, ip TEXT, ua TEXT
  );
  CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, action TEXT, outcome TEXT,
    actor TEXT, target TEXT, ip TEXT, ua TEXT, meta TEXT
  );
  CREATE TABLE IF NOT EXISTS webhook_events (
    id TEXT PRIMARY KEY, provider TEXT, type TEXT, received_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_payments_created ON payments(created_at);
  CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
  CREATE INDEX IF NOT EXISTS idx_ledger_created ON ledger(created_at);
  CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at);
`);

export const all = (sql, ...params) => db.prepare(sql).all(...params);
export const get = (sql, ...params) => db.prepare(sql).get(...params);
export const run = (sql, ...params) => db.prepare(sql).run(...params);

export const nowIso = () => new Date().toISOString();

const mulberry32 = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const FEES = { percent: 0.025, fixed: 1500 };

export const computeFee = (amount) => Math.round(amount * FEES.percent) + FEES.fixed;

const customers = [
  ['Wanjiku Kamau', 'wanjiku.kamau@gmail.com', '+254712345678', 'Nairobi', 'Kilimani, Wood Avenue'],
  ['Brian Otieno', 'brian.otieno@gmail.com', '+254722118844', 'Nairobi', 'South B, Mariakani Road'],
  ['Amina Hassan', 'amina.hassan@outlook.com', '+254733902211', 'Mombasa', 'Nyali, Links Road'],
  ['Peter Mwangi', 'peter.mwangi@gmail.com', '+254701445533', 'Kiambu', 'Ruiru, Kamakis'],
  ['Faith Njeri', 'faith.njeri@yahoo.com', '+254745220011', 'Nairobi', 'Kasarani, Seasons'],
  ['Kelvin Kiptoo', 'kelvin.kiptoo@gmail.com', '+254799332211', 'Nakuru', 'Milimani, Oginga Odinga'],
  ['Grace Achieng', 'grace.achieng@gmail.com', '+254711887766', 'Kisumu', 'Milimani, Tom Mboya'],
  ['Samuel Njoroge', 'sam.njoroge@gmail.com', '+254720554433', 'Nairobi', 'Embakasi, Pipeline'],
  ['Lydia Wambui', 'lydia.wambui@gmail.com', '+254722667788', 'Machakos', 'Mlolongo, Sabaki'],
  ['Daniel Barasa', 'daniel.barasa@gmail.com', '+254733445566', 'Bungoma', 'Kanduyi, Town'],
  ['Mercy Chebet', 'mercy.chebet@gmail.com', '+254700998877', 'Eldoret', 'Elgon View'],
  ['Joseph Maina', 'joseph.maina@gmail.com', '+254711223344', 'Nairobi', 'Westlands, Rhapta Road'],
  ['Susan Atieno', 'susan.atieno@gmail.com', '+254799112233', 'Kisumu', 'Mamboleo'],
  ['Victor Ochieng', 'victor.ochieng@gmail.com', '+254722334455', 'Nairobi', 'Donholm, Phase 5'],
  ['Esther Muthoni', 'esther.muthoni@gmail.com', '+254733556677', 'Nyeri', 'Kamakwa'],
  ['Alice Wairimu', 'alice.wairimu@gmail.com', '+254701667788', 'Nairobi', 'Lavington, Muthangari'],
  ['Hassan Ali', 'hassan.ali@gmail.com', '+254745778899', 'Malindi', 'Casuarina'],
  ['Ruth Nyambura', 'ruth.nyambura@gmail.com', '+254799889900', 'Thika', 'Section 9'],
];

const REASONS = ['Customer request', 'Damaged item', 'Wrong item delivered', 'Duplicate charge', 'Late delivery'];
const CARD_BRANDS = ['Visa', 'Mastercard'];
const orderNumber = (date, n) => {
  const d = new Date(date);
  const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `NYM-${stamp}-${String(n).padStart(4, '0')}`;
};
const id = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;

const seedProducts = () => {
  const insert = db.prepare(`INSERT INTO products
    (id, name, brand, category, price, compare_at, stock, rating, reviews, art, tone, badge, description, specs, sku, jumia_url, image, image_credit)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const item of products) {
    insert.run(item.id, item.name, item.brand, item.category, item.price * 100, item.compareAt * 100,
      item.stock, item.rating, item.reviews, item.art, item.tone, item.badge || null,
      item.description, JSON.stringify(item.specs), item.sku, item.jumiaUrl,
      item.image, item.imageCredit ? JSON.stringify(item.imageCredit) : null);
  }
};

const addColumn = (table, column, type) => {
  const cols = all(`PRAGMA table_info(${table})`).map((c) => c.name);
  if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
};

// Columns introduced after the first release; existing databases pick them up on boot.
export const migrate = () => {
  addColumn('payments', 'provider', 'TEXT');
  addColumn('payments', 'provider_ref', 'TEXT');
  addColumn('payments', 'checkout_url', 'TEXT');
  addColumn('payments', 'access_code', 'TEXT');
  addColumn('refunds', 'provider', 'TEXT');
  addColumn('refunds', 'provider_ref', 'TEXT');
  addColumn('sessions', 'sid', 'TEXT');
  addColumn('sessions', 'last_seen_at', 'TEXT');
  addColumn('sessions', 'expires_at', 'TEXT');
  addColumn('sessions', 'ip', 'TEXT');
  addColumn('sessions', 'ua', 'TEXT');
  // Sessions now store a SHA-256 digest of the token, never the token itself.
  db.exec("DELETE FROM sessions WHERE length(token) != 64");
  // Keep the audit trail and webhook dedupe table bounded.
  db.exec('DELETE FROM audit_log WHERE id NOT IN (SELECT id FROM audit_log ORDER BY id DESC LIMIT 5000)');
  db.exec('DELETE FROM webhook_events WHERE rowid NOT IN (SELECT rowid FROM webhook_events ORDER BY rowid DESC LIMIT 5000)');
};

// Older databases predate the image columns; keep them in sync with the catalog.
export const syncProductImages = () => {
  addColumn('products', 'image', 'TEXT');
  addColumn('products', 'image_credit', 'TEXT');
  addColumn('order_items', 'image', 'TEXT');

  // New catalogue entries (e.g. a new department) must land in existing databases too.
  const insert = db.prepare(`INSERT OR IGNORE INTO products
    (id, name, brand, category, price, compare_at, stock, rating, reviews, art, tone, badge, description, specs, sku, jumia_url, image, image_credit)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const item of products) {
    insert.run(item.id, item.name, item.brand, item.category, item.price * 100, item.compareAt * 100,
      item.stock, item.rating, item.reviews, item.art, item.tone, item.badge || null,
      item.description, JSON.stringify(item.specs), item.sku, item.jumiaUrl,
      item.image, item.imageCredit ? JSON.stringify(item.imageCredit) : null);
  }
  for (const item of products) {
    run('UPDATE products SET image = ?, image_credit = ?, name = ?, description = ?, specs = ? WHERE id = ?',
      item.image, item.imageCredit ? JSON.stringify(item.imageCredit) : null,
      item.name, item.description, JSON.stringify(item.specs), item.id);
  }
  run(`UPDATE order_items SET image = (SELECT image FROM products WHERE products.id = order_items.product_id)
       WHERE image IS NULL`);
};

const addEvent = (type, objectId, payload, at) => {
  db.prepare('INSERT INTO events (type, object_id, payload, created_at) VALUES (?, ?, ?, ?)')
    .run(type, objectId, JSON.stringify(payload), at);
};

const seedHistory = () => {
  const rand = mulberry32(20260114);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const insertOrder = db.prepare(`INSERT INTO orders
    (id, number, customer_name, email, phone, county, address, notes, subtotal, shipping, total, status, payment_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)`);
  const insertItem = db.prepare(`INSERT INTO order_items (order_id, product_id, name, brand, price, qty, art, tone, image)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insertPayment = db.prepare(`INSERT INTO payments
    (id, order_id, amount, fee, net, currency, status, method, card_brand, card_last4, mpesa_phone, mpesa_receipt,
     failure_code, failure_message, customer_name, customer_email, description, created_at, captured_at, refunded_amount, metadata)
    VALUES (?, ?, ?, ?, ?, 'KES', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insertLedger = db.prepare(`INSERT INTO ledger (type, amount, payment_id, refund_id, payout_id, description, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const insertRefund = db.prepare(`INSERT INTO refunds (id, payment_id, order_id, amount, reason, note, status, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'succeeded', 'System backfill', ?)`);

  const today = new Date();
  const DAY = 86400000;
  let seq = 1;

  for (let day = 29; day >= 0; day--) {
    const date = new Date(today.getTime() - day * DAY);
    const ordersToday = 1 + Math.floor(rand() * 2) + (day % 7 === 0 ? 1 : 0);
    for (let o = 0; o < ordersToday; o++) {
      const at = new Date(date.getTime() - Math.floor(rand() * 12 * 3600000)).toISOString();
      const [name, email, phone, county, address] = pick(customers);
      const count = 1 + Math.floor(rand() * 3);
      const chosen = [];
      while (chosen.length < count) {
        const item = pick(products);
        if (!chosen.find((c) => c.id === item.id)) chosen.push(item);
      }
      const lines = chosen.map((item) => ({ ...item, qty: rand() > 0.82 ? 2 : 1 }));
      const subtotal = lines.reduce((sum, l) => sum + l.price * 100 * l.qty, 0);
      const shipping = subtotal >= 500000 ? 0 : 25000;
      const total = subtotal + shipping;
      const method = rand() > 0.42 ? 'card' : 'mpesa';
      const status = day > 6 ? 'delivered' : day > 2 ? 'shipped' : 'processing';
      const orderId = id('ord');
      const number = orderNumber(at, seq++);
      const paymentId = id('pi');
      const fee = computeFee(total);

      insertOrder.run(orderId, number, name, email, phone, county, address, subtotal, shipping, total,
        status, paymentId, at, at);
      for (const l of lines) {
        insertItem.run(orderId, l.id, l.name, l.brand, l.price * 100, l.qty, l.art, l.tone, l.image);
      }
      insertPayment.run(paymentId, orderId, total, fee, total - fee, 'succeeded', method,
        method === 'card' ? pick(CARD_BRANDS) : null,
        method === 'card' ? String(1000 + Math.floor(rand() * 9000)) : null,
        method === 'mpesa' ? phone : null,
        method === 'mpesa' ? `Q${Math.floor(rand() * 9e7 + 1e7)}` : null,
        null, null, name, email, `NyumbaMart order ${number}`, at, at, 0,
        JSON.stringify({ order_number: number, channel: 'web' }));
      insertLedger.run('charge', total, paymentId, null, null, `Charge for ${number}`, at);
      insertLedger.run('fee', -fee, paymentId, null, null, `Processing fee for ${number}`, at);
      addEvent('payment.succeeded', paymentId, { id: paymentId, amount: total, status: 'succeeded', method }, at);
    }
  }

  // Two failed attempts that never became orders
  for (let i = 0; i < 3; i++) {
    const at = new Date(today.getTime() - (i * 3 + 1) * DAY - 4 * 3600000).toISOString();
    const [name, email] = pick(customers);
    const amount = (1500 + Math.floor(rand() * 9000)) * 100;
    const paymentId = id('pi');
    insertPayment.run(paymentId, null, amount, 0, 0, 'failed', 'card', 'Visa', '0002', null, null,
      'card_declined', 'Your card was declined. Please try another payment method.', name, email,
      'NyumbaMart checkout', at, null, 0, JSON.stringify({ channel: 'web' }));
    addEvent('payment.failed', paymentId, { id: paymentId, amount, status: 'failed', failure_code: 'card_declined' }, at);
  }

  // A handful of refunds against historical payments
  const refundable = all(`SELECT * FROM payments WHERE status = 'succeeded' ORDER BY created_at DESC LIMIT 40`);
  const refundTargets = [0, 3, 7, 11, 18].filter((i) => refundable[i]);
  refundTargets.forEach((idx, i) => {
    const payment = refundable[idx];
    const full = i % 3 === 0;
    const amount = full ? payment.amount : Math.round((payment.amount * (0.25 + rand() * 0.4)) / 100) * 100;
    const at = new Date(Math.min(Date.now() - 60000, new Date(payment.created_at).getTime() + (1 + i) * 86400000)).toISOString();
    const refundId = id('re');
    insertRefund.run(refundId, payment.id, payment.order_id, amount, REASONS[i % REASONS.length],
      full ? 'Full refund issued after return was received.' : 'Partial refund for missing accessory.', at);
    run('UPDATE payments SET refunded_amount = ?, status = ? WHERE id = ?',
      amount, full ? 'refunded' : 'partially_refunded', payment.id);
    if (full) {
      run(`UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ?`, at, payment.order_id);
    }
    insertLedger.run('refund', -amount, payment.id, refundId, null, `Refund ${refundId}`, at);
    addEvent('charge.refunded', payment.id, { id: refundId, payment_id: payment.id, amount }, at);
  });

  // Payout history — the platform settles to the merchant's M-Pesa paybill daily
  const balance = get('SELECT COALESCE(SUM(amount), 0) AS total FROM ledger').total;
  for (let i = 3; i >= 1; i--) {
    const at = new Date(today.getTime() - i * 7 * DAY).toISOString();
    const amount = Math.round((balance * 0.17 * (0.85 + rand() * 0.3)) / 100) * 100;
    const payoutId = id('po');
    run(`INSERT INTO payouts (id, amount, status, method, destination, arrival_date, created_at)
         VALUES (?, ?, 'paid', 'mpesa', 'NyumbaMart Ltd · Paybill 247247 · Acct 88021', ?, ?)`,
      payoutId, amount, at, at);
    insertLedger.run('payout', -amount, null, null, payoutId, `Payout ${payoutId}`, at);
    addEvent('payout.paid', payoutId, { id: payoutId, amount, status: 'paid' }, at);
  }

};

export const seedIfEmpty = () => {
  const { count } = get('SELECT COUNT(*) AS count FROM products');
  if (count === 0) seedProducts();
  const orders = get('SELECT COUNT(*) AS count FROM orders');
  if (orders.count === 0) seedHistory();
};
