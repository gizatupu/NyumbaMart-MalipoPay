import crypto from 'node:crypto';

const BASE = process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co';
const TIMEOUT = Number(process.env.PAYSTACK_TIMEOUT_MS || 15000);

const secretKey = () => process.env.PAYSTACK_SECRET_KEY || '';

export const isConfigured = () => /^sk_(test|live)_/.test(secretKey());

export const keyMode = () => {
  const key = secretKey();
  if (key.startsWith('sk_live_')) return 'live';
  if (key.startsWith('sk_test_')) return 'test';
  return 'none';
};

export class ProviderError extends Error {
  constructor(message, { status = 502, code = 'provider_error', details } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const call = async (path, { method = 'GET', body } = {}) => {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secretKey()}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch (error) {
    throw new ProviderError(`Could not reach Paystack (${error.message}).`, { code: 'provider_unreachable' });
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload.status === false) {
    throw new ProviderError(payload.message || `Paystack returned HTTP ${res.status}.`, {
      code: payload.code || 'provider_error',
      details: payload,
    });
  }
  return payload.data;
};

export const initialize = ({ email, amount, reference, callbackUrl, metadata }) => call('/transaction/initialize', {
  method: 'POST',
  body: {
    email,
    amount,
    currency: process.env.PAYSTACK_CURRENCY || 'KES',
    reference,
    callback_url: callbackUrl,
    channels: (process.env.PAYSTACK_CHANNELS || 'card,mobile_money')
      .split(',').map((c) => c.trim()).filter(Boolean),
    metadata,
  },
});

export const verify = (reference) => call(`/transaction/verify/${encodeURIComponent(reference)}`);

export const refund = ({ reference, amount, note }) => call('/refund', {
  method: 'POST',
  body: { transaction: reference, amount, merchant_note: note || 'NyumbaMart refund' },
});

export const balance = () => call('/balance');

export const verifySignature = (rawBody, signature) => {
  if (!isConfigured() || !signature) return false;
  const digest = crypto.createHmac('sha512', secretKey()).update(rawBody).digest('hex');
  const expected = Buffer.from(digest, 'utf8');
  const received = Buffer.from(String(signature), 'utf8');
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};
