import crypto from 'node:crypto';
import { all, get, run, nowIso, computeFee } from './db.js';

const TEST_CARDS = {
  '4242424242424242': { outcome: 'succeed' },
  '4000000000000002': { outcome: 'decline', code: 'card_declined', message: 'Your card was declined by the issuing bank.' },
  '4000000000009995': { outcome: 'decline', code: 'insufficient_funds', message: 'The card has insufficient funds.' },
  '4000000000003220': { outcome: '3ds', code: 'authentication_required', message: 'This card requires 3-D Secure authentication.' },
  '4000000000000069': { outcome: 'decline', code: 'expired_card', message: 'The card has expired.' },
};

let broadcast = () => {};
export const onEvent = (fn) => { broadcast = fn; };

export const newId = (prefix) => `${prefix}_${crypto.randomBytes(8).toString('hex')}`;

const emit = (type, objectId, payload) => {
  const at = nowIso();
  run('INSERT INTO events (type, object_id, payload, created_at) VALUES (?, ?, ?, ?)',
    type, objectId, JSON.stringify(payload), at);
  broadcast({ type, objectId, payload, created_at: at });
};

export const luhn = (digits) => {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (double) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
};

export const cardBrand = (digits) => {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(636|5061|6500)/.test(digits)) return 'Verve';
  return 'Card';
};

const publicPayment = (payment) => ({
  id: payment.id,
  object: 'payment',
  amount: payment.amount,
  currency: payment.currency,
  status: payment.status,
  method: payment.method,
  description: payment.description,
  created_at: payment.created_at,
  captured_at: payment.captured_at,
  refunded_amount: payment.refunded_amount,
  card: payment.card_last4 ? { brand: payment.card_brand, last4: payment.card_last4 } : null,
  mpesa: payment.mpesa_phone || payment.mpesa_receipt
    ? { phone: payment.mpesa_phone || null, receipt: payment.mpesa_receipt || null }
    : null,
  failure_code: payment.failure_code,
  failure_message: payment.failure_message,
  order_id: payment.order_id,
  provider: payment.provider || 'malipo-sandbox',
  provider_ref: payment.provider_ref || null,
  checkout_url: payment.checkout_url || null,
});

export const getPayment = (id) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', id);
  return payment ? publicPayment(payment) : null;
};

export const createPayment = ({ orderId, amount, customerName, customerEmail, description, method }) => {
  const payment = {
    id: newId('pi'),
    order_id: orderId,
    amount,
    status: 'requires_payment_method',
    method: method || 'card',
    customer_name: customerName,
    customer_email: customerEmail,
    description: description || 'NyumbaMart order',
    created_at: nowIso(),
  };
  run(`INSERT INTO payments (id, order_id, amount, fee, net, currency, status, method, customer_name,
        customer_email, description, created_at, refunded_amount, metadata)
       VALUES (?, ?, ?, 0, 0, 'KES', ?, ?, ?, ?, ?, ?, 0, '{}')`,
    payment.id, payment.order_id, payment.amount, payment.status, payment.method,
    payment.customer_name, payment.customer_email, payment.description, payment.created_at);
  emit('payment.created', payment.id, { id: payment.id, amount, status: payment.status, method: payment.method });
  return publicPayment(get('SELECT * FROM payments WHERE id = ?', payment.id));
};

export const finalizeCharge = (paymentId, extra = {}) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', paymentId);
  if (!payment || payment.status === 'succeeded') return publicPayment(payment);

  const fee = computeFee(payment.amount);
  const at = nowIso();
  run(`UPDATE payments SET status = 'succeeded', captured_at = ?, fee = ?, net = ?,
        card_brand = COALESCE(?, card_brand), card_last4 = COALESCE(?, card_last4),
        mpesa_receipt = COALESCE(?, mpesa_receipt), failure_code = NULL, failure_message = NULL
       WHERE id = ?`,
    at, fee, payment.amount - fee, extra.brand || null, extra.last4 || null, extra.receipt || null, paymentId);

  run('INSERT INTO ledger (type, amount, payment_id, description, created_at) VALUES (?, ?, ?, ?, ?)',
    'charge', payment.amount, paymentId, `Charge ${paymentId}`, at);
  run('INSERT INTO ledger (type, amount, payment_id, description, created_at) VALUES (?, ?, ?, ?, ?)',
    'fee', -fee, paymentId, `Processing fee ${paymentId}`, at);

  if (payment.order_id) {
    run(`UPDATE orders SET status = 'processing', updated_at = ? WHERE id = ? AND status IN ('pending','failed')`,
      at, payment.order_id);
    const items = all('SELECT * FROM order_items WHERE order_id = ?', payment.order_id);
    for (const item of items) {
      run('UPDATE products SET stock = MAX(stock - ?, 0) WHERE id = ?', item.qty, item.product_id);
    }
  }

  const updated = get('SELECT * FROM payments WHERE id = ?', paymentId);
  emit('payment.succeeded', paymentId, { id: paymentId, amount: updated.amount, status: 'succeeded', method: updated.method, fee });
  return publicPayment(updated);
};

export const failCharge = (paymentId, code, message) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', paymentId);
  if (!payment) return null;
  run(`UPDATE payments SET status = 'failed', failure_code = ?, failure_message = ? WHERE id = ?`, code, message, paymentId);
  if (payment.order_id) {
    run(`UPDATE orders SET status = 'failed', updated_at = ? WHERE id = ? AND status = 'pending'`, nowIso(), payment.order_id);
  }
  emit('payment.failed', paymentId, { id: paymentId, amount: payment.amount, status: 'failed', failure_code: code, failure_message: message });
  return publicPayment(get('SELECT * FROM payments WHERE id = ?', paymentId));
};

export const confirmCard = (paymentId, card = {}) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', paymentId);
  if (!payment) return { error: { status: 404, message: 'Payment not found' } };
  if (payment.status === 'succeeded') return { payment: publicPayment(payment) };
  if (['refunded', 'partially_refunded'].includes(payment.status)) {
    return { error: { status: 409, message: 'Payment has already been refunded' } };
  }

  const digits = String(card.number || '').replace(/\D/g, '');
  const expMonth = Number(card.exp_month);
  const expYear = Number(card.exp_year);
  const cvc = String(card.cvc || '');
  const name = String(card.name || '').trim();

  if (digits.length < 12 || digits.length > 19 || !luhn(digits)) {
    return { error: { status: 400, code: 'invalid_number', message: 'Your card number is invalid.' } };
  }
  const now = new Date();
  const exp = new Date(expYear < 100 ? 2000 + expYear : expYear, expMonth, 1);
  if (!expMonth || expMonth > 12 || exp.getTime() <= new Date(now.getFullYear(), now.getMonth(), 1).getTime()) {
    return { error: { status: 400, code: 'invalid_expiry', message: 'Your card’s expiry date is invalid.' } };
  }
  if (!/^\d{3,4}$/.test(cvc)) {
    return { error: { status: 400, code: 'invalid_cvc', message: 'Your card’s security code is invalid.' } };
  }

  const brand = cardBrand(digits);
  const last4 = digits.slice(-4);
  run('UPDATE payments SET method = ?, card_brand = ?, card_last4 = ? WHERE id = ?', 'card', brand, last4, paymentId);

  const test = TEST_CARDS[digits];
  if (test?.outcome === '3ds') {
    run(`UPDATE payments SET status = 'requires_action' WHERE id = ?`, paymentId);
    emit('payment.action_required', paymentId, { id: paymentId, status: 'requires_action', type: '3ds' });
    return { payment: getPayment(paymentId), requires_action: { type: '3ds', brand, last4 } };
  }
  if (test?.outcome === 'decline') {
    return { payment: failCharge(paymentId, test.code, test.message), declined: true };
  }
  if (name) run('UPDATE payments SET customer_name = COALESCE(customer_name, ?) WHERE id = ?', name, paymentId);
  return { payment: finalizeCharge(paymentId, { brand, last4 }) };
};

export const complete3ds = (paymentId, { success = true } = {}) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', paymentId);
  if (!payment) return null;
  if (payment.status !== 'requires_action') return publicPayment(payment);
  if (!success) return failCharge(paymentId, 'authentication_failed', '3-D Secure authentication failed.');
  return finalizeCharge(paymentId);
};

export const startMpesa = (paymentId, phone) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', paymentId);
  if (!payment) return { error: { status: 404, message: 'Payment not found' } };
  const normalized = String(phone || '').replace(/\D/g, '');
  const local = normalized.startsWith('254') ? normalized : `254${normalized.replace(/^0/, '')}`;
  if (!/^254(7|1)\d{8}$/.test(local)) {
    return { error: { status: 400, code: 'invalid_phone', message: 'Enter a valid Safaricom number, e.g. 0712 345 678.' } };
  }
  if (payment.status === 'succeeded') return { payment: publicPayment(payment) };

  run(`UPDATE payments SET method = 'mpesa', mpesa_phone = ?, status = 'processing' WHERE id = ?`, local, paymentId);
  emit('payment.processing', paymentId, { id: paymentId, status: 'processing', method: 'mpesa' });
  return {
    payment: getPayment(paymentId),
    next_action: { type: 'stk_push', phone: local, message: `An M-Pesa prompt was sent to ${local}. Enter your PIN to authorise KES ${(payment.amount / 100).toLocaleString('en-KE')}.` },
  };
};

export const completeMpesa = (paymentId) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', paymentId);
  if (!payment) return null;
  if (payment.status !== 'processing') return publicPayment(payment);
  const receipt = `Q${crypto.randomInt(10000000, 99999999)}`;
  return finalizeCharge(paymentId, { receipt });
};

export const refundPayment = (paymentId, {
  amount, reason, note, createdBy = 'admin@nyumbamart.co.ke',
  provider = null, providerRef = null, status = 'succeeded',
}) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', paymentId);
  if (!payment) return { error: { status: 404, message: 'Payment not found' } };
  if (!['succeeded', 'partially_refunded'].includes(payment.status)) {
    return { error: { status: 409, message: 'Only captured payments can be refunded.' } };
  }
  const remaining = payment.amount - payment.refunded_amount;
  const value = amount === undefined || amount === null || amount === '' ? remaining : Math.round(Number(amount));
  if (!Number.isFinite(value) || value <= 0) {
    return { error: { status: 400, message: 'Refund amount must be greater than zero.' } };
  }
  if (value > remaining) {
    return { error: { status: 400, message: `Refund exceeds the remaining refundable amount (KES ${(remaining / 100).toLocaleString('en-KE')}).` } };
  }

  const refundId = newId('re');
  const at = nowIso();
  const refunded = payment.refunded_amount + value;
  const full = refunded >= payment.amount;
  run(`INSERT INTO refunds (id, payment_id, order_id, amount, reason, note, status, created_by, created_at, provider, provider_ref)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    refundId, paymentId, payment.order_id, value, reason || 'Customer request', note || '', status, createdBy, at,
    provider, providerRef);
  run('UPDATE payments SET refunded_amount = ?, status = ? WHERE id = ?',
    refunded, full ? 'refunded' : 'partially_refunded', paymentId);
  run('INSERT INTO ledger (type, amount, payment_id, refund_id, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    'refund', -value, paymentId, refundId, `Refund ${refundId}`, at);

  if (payment.order_id) {
    if (full) {
      run(`UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ?`, at, payment.order_id);
      const items = all('SELECT * FROM order_items WHERE order_id = ?', payment.order_id);
      for (const item of items) {
        run('UPDATE products SET stock = stock + ? WHERE id = ?', item.qty, item.product_id);
      }
    } else {
      run(`UPDATE orders SET updated_at = ? WHERE id = ?`, at, payment.order_id);
    }
  }

  emit('charge.refunded', paymentId, {
    id: refundId, payment_id: paymentId, amount: value, reason: reason || 'Customer request',
    status, refunded_total: refunded, full,
  });
  return {
    refund: get('SELECT * FROM refunds WHERE id = ?', refundId),
    payment: publicPayment(get('SELECT * FROM payments WHERE id = ?', paymentId)),
  };
};

export const setProviderCheckout = (paymentId, { provider, reference, checkoutUrl, accessCode }) => {
  run(`UPDATE payments SET provider = ?, provider_ref = ?, checkout_url = ?, access_code = ?,
        status = 'requires_action' WHERE id = ?`,
    provider, reference, checkoutUrl, accessCode, paymentId);
  emit('payment.checkout_created', paymentId, { id: paymentId, provider, checkout_url: checkoutUrl, status: 'requires_action' });
  return getPayment(paymentId);
};

export const markProviderRefund = (refundId, { providerRef, status }) => {
  run('UPDATE refunds SET provider_ref = ?, status = ? WHERE id = ?', providerRef, status, refundId);
  return get('SELECT * FROM refunds WHERE id = ?', refundId);
};

export const availableBalance = () => {
  const { total } = get('SELECT COALESCE(SUM(amount), 0) AS total FROM ledger');
  return total;
};

export const pendingBalance = () => {
  const since = new Date(Date.now() - 86400000).toISOString();
  const { total } = get(`SELECT COALESCE(SUM(net), 0) AS total FROM payments
    WHERE status IN ('succeeded','partially_refunded','refunded') AND captured_at >= ?`, since);
  return total;
};

export const createPayout = (amount) => {
  const available = availableBalance();
  const value = amount ? Math.round(Number(amount)) : available;
  if (!Number.isFinite(value) || value <= 0) {
    return { error: { status: 400, message: 'There is no available balance to pay out.' } };
  }
  if (value > available) {
    return { error: { status: 400, message: `Payout exceeds the available balance of KES ${(available / 100).toLocaleString('en-KE')}.` } };
  }
  const payoutId = newId('po');
  const at = nowIso();
  run(`INSERT INTO payouts (id, amount, status, method, destination, arrival_date, created_at)
       VALUES (?, ?, 'paid', 'mpesa', 'NyumbaMart Ltd · Paybill 247247 · Acct 88021', ?, ?)`, payoutId, value, at, at);
  run('INSERT INTO ledger (type, amount, payout_id, description, created_at) VALUES (?, ?, ?, ?, ?)',
    'payout', -value, payoutId, `Payout ${payoutId}`, at);
  emit('payout.paid', payoutId, { id: payoutId, amount: value, status: 'paid' });
  return { payout: get('SELECT * FROM payouts WHERE id = ?', payoutId), available: availableBalance() };
};
