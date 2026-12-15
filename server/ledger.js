import { all, get } from './db.js';

const ROW_SELECT = `SELECT p.id, p.order_id, p.amount, p.currency, p.status, p.method, p.fee, p.net,
    p.refunded_amount, p.card_brand, p.card_last4, p.mpesa_receipt, p.mpesa_phone,
    p.failure_code, p.failure_message, p.description, p.created_at, p.captured_at,
    p.customer_name, p.customer_email,
    o.number AS order_number, o.phone, o.county, o.status AS order_status,
    (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = p.order_id) AS line_items,
    (SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi WHERE oi.order_id = p.order_id) AS units
  FROM payments p LEFT JOIN orders o ON o.id = p.order_id`;

const buildWhere = ({ status, method, q }) => {
  const where = [];
  const params = [];
  if (status && status !== 'all') {
    if (status === 'captured') where.push(`p.status IN ('succeeded','partially_refunded','refunded')`);
    else { where.push('p.status = ?'); params.push(status); }
  }
  if (method && method !== 'all') { where.push('p.method = ?'); params.push(method); }
  if (q) {
    where.push(`(LOWER(p.id) LIKE ? OR LOWER(p.customer_email) LIKE ? OR LOWER(p.customer_name) LIKE ?
      OR LOWER(p.order_id) LIKE ? OR LOWER(o.number) LIKE ?)`);
    const term = `%${String(q).toLowerCase()}%`;
    params.push(term, term, term, term, term);
  }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
};

export const ledgerRows = ({ status, method, q, limit = 250 } = {}) => {
  const { clause, params } = buildWhere({ status, method, q });
  return all(`${ROW_SELECT} ${clause} ORDER BY p.created_at DESC LIMIT ?`,
    ...params, Math.min(2000, Math.max(1, Number(limit) || 250)));
};

export const ledgerRow = (id) => get(`${ROW_SELECT} WHERE p.id = ?`, id) || null;

export const ledgerTotals = (rows) => rows.reduce((acc, row) => {
  acc.count += 1;
  acc.amount += row.amount || 0;
  acc.fee += row.fee || 0;
  acc.net += row.net || 0;
  acc.refunded += row.refunded_amount || 0;
  return acc;
}, { count: 0, amount: 0, fee: 0, net: 0, refunded: 0 });

const kes = (cents) => (Number(cents || 0) / 100).toFixed(2);

const cell = (value) => {
  if (value === null || value === undefined) return '';
  let text = String(value);
  const numeric = /^-?\d+(\.\d+)?$/.test(text);
  if (!numeric && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const toCsv = (columns, rows) => [
  columns.map(([header]) => cell(header)).join(','),
  ...rows.map((row) => columns.map(([, pick]) => cell(pick(row))).join(',')),
].join('\r\n');

const PAYMENT_COLUMNS = [
  ['Received at', (r) => r.created_at],
  ['Captured at', (r) => r.captured_at],
  ['Payment ID', (r) => r.id],
  ['Order', (r) => r.order_number],
  ['Customer', (r) => r.customer_name],
  ['Email', (r) => r.customer_email],
  ['Phone', (r) => String(r.phone || '').replace(/^\+254/, '0')],
  ['County', (r) => r.county],
  ['Method', (r) => r.method],
  ['Instrument', (r) => (r.method === 'mpesa' ? `M-Pesa ${r.mpesa_receipt || ''}`.trim() : `${r.card_brand || ''} ${r.card_last4 || ''}`.trim())],
  ['Amount (KES)', (r) => kes(r.amount)],
  ['Fee (KES)', (r) => kes(r.fee)],
  ['Net (KES)', (r) => kes(r.net)],
  ['Refunded (KES)', (r) => kes(r.refunded_amount)],
  ['Status', (r) => r.status],
  ['Items', (r) => r.line_items],
  ['Units', (r) => r.units],
  ['Failure code', (r) => r.failure_code],
  ['Description', (r) => r.description],
];

export const paymentsCsv = (options) => toCsv(PAYMENT_COLUMNS, ledgerRows({ ...options, limit: 2000 }));

const refundRows = () => all(`SELECT r.*, p.customer_name, p.customer_email, o.number AS order_number
  FROM refunds r LEFT JOIN payments p ON p.id = r.payment_id
  LEFT JOIN orders o ON o.id = r.order_id ORDER BY r.created_at DESC`);

const REFUND_COLUMNS = [
  ['Created at', (r) => r.created_at],
  ['Refund ID', (r) => r.id],
  ['Payment ID', (r) => r.payment_id],
  ['Order', (r) => r.order_number],
  ['Customer', (r) => r.customer_name],
  ['Email', (r) => r.customer_email],
  ['Amount (KES)', (r) => kes(r.amount)],
  ['Reason', (r) => r.reason],
  ['Note', (r) => r.note],
  ['Status', (r) => r.status],
  ['Issued by', (r) => r.created_by],
];

export const refundsCsv = () => toCsv(REFUND_COLUMNS, refundRows());
