import crypto from 'node:crypto';
import { all, get, run, nowIso } from './db.js';

/* ---------------------------------------------------------------------------
   Security primitives shared by the API and the dashboard.

   Everything here is dependency-free: Node's crypto for password hashing and
   token digests, an in-process token bucket for rate limits, and a write-ahead
   audit log so every privileged action leaves a trace.
   --------------------------------------------------------------------------- */

export const clientIp = (req) => String(req.ip || req.socket?.remoteAddress || 'unknown').replace(/^::ffff:/, '');

const userAgent = (req) => String(req.get('user-agent') || '').slice(0, 180);

/* ------------------------------- headers -------------------------------- */

const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "form-action 'self'",
  "script-src 'self'",
  // Templates set inline style attributes; no inline scripts are allowed.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'none'",
].join('; ');

export const securityHeaders = (req, res, next) => {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
};

/* ------------------------------ rate limits ------------------------------ */

const buckets = new Map();
const sweeper = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
}, 60_000);
sweeper.unref?.();

export const rateLimit = ({ windowMs, max, scope, key, message }) => (req, res, next) => {
  const id = `${scope}:${key ? key(req) : clientIp(req)}`;
  const now = Date.now();
  let bucket = buckets.get(id);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(id, bucket);
  }
  bucket.count += 1;
  res.setHeader('X-RateLimit-Limit', String(max));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
  if (bucket.count > max) {
    const retry = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retry));
    audit({ action: `rate_limit.${scope}`, outcome: 'blocked', req, target: req.path, meta: { method: req.method } });
    return res.status(429).json({
      error: message || `Too many requests. Try again in ${retry}s.`,
      code: 'rate_limited',
      retry_after: retry,
    });
  }
  return next();
};

/* ---------------------------- login lockout ----------------------------- */

const ATTEMPT_LIMIT = 5;
const LOCK_MS = 15 * 60_000;
const attempts = new Map();

const attemptKey = (req, email) => `${clientIp(req)}|${String(email || '').trim().toLowerCase().slice(0, 120)}`;

export const loginLock = (req, email) => {
  const key = attemptKey(req, email);
  const record = attempts.get(key);
  if (!record?.lockedUntil) return { locked: false, key };
  if (record.lockedUntil <= Date.now()) {
    attempts.delete(key);
    return { locked: false, key };
  }
  return { locked: true, key, retryAfter: Math.ceil((record.lockedUntil - Date.now()) / 1000) };
};

export const noteLoginFailure = (key) => {
  const record = attempts.get(key) || { count: 0, lockedUntil: 0 };
  record.count += 1;
  if (record.count >= ATTEMPT_LIMIT) record.lockedUntil = Date.now() + LOCK_MS;
  attempts.set(key, record);
  return { attempts: record.count, locked: Boolean(record.lockedUntil) };
};

export const clearLoginFailures = (key) => attempts.delete(key);

/* --------------------------- password hashing --------------------------- */

const SCRYPT = { N: 16384, r: 8, p: 1 };

export const hashPassword = (password) => {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(String(password), salt, 32, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
};

export const verifyPassword = (password, stored) => {
  const parts = String(stored || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, salt, digest] = parts;
  try {
    const expected = Buffer.from(digest, 'base64');
    const actual = crypto.scryptSync(String(password), Buffer.from(salt, 'base64'), expected.length, {
      N: Number(N), r: Number(r), p: Number(p),
    });
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
};

// Used to keep the failure path as slow as the success path for unknown emails.
const DUMMY_HASH = hashPassword(crypto.randomBytes(24).toString('hex'));
export const burnPasswordCheck = (password) => verifyPassword(password, DUMMY_HASH);

/* ------------------------------- sessions ------------------------------- */

export const SESSION_TTL_MS = 8 * 60 * 60_000;
export const SESSION_IDLE_MS = 30 * 60_000;
export const SESSION_COOKIE = 'nyumba_admin';

export const newSessionToken = () => `adm_${crypto.randomBytes(32).toString('hex')}`;
export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

export const readCookie = (req, name) => {
  const header = req.get('cookie') || '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
};

export const sessionCookie = (req, token, maxAgeSeconds) => {
  const flags = [`${SESSION_COOKIE}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${maxAgeSeconds}`];
  if (req.secure) flags.push('Secure');
  return flags.join('; ');
};

export const clearedSessionCookie = (req) => sessionCookie(req, '', 0);

export const createSession = (req, email) => {
  const token = newSessionToken();
  const now = Date.now();
  run(`INSERT INTO sessions (token, sid, email, created_at, last_seen_at, expires_at, ip, ua)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    hashToken(token), crypto.randomBytes(8).toString('hex'), email,
    new Date(now).toISOString(), new Date(now).toISOString(),
    new Date(now + SESSION_TTL_MS).toISOString(), clientIp(req), userAgent(req));
  return token;
};

export const findSession = (token) => {
  if (!token) return null;
  const row = get('SELECT * FROM sessions WHERE token = ?', hashToken(token));
  if (!row) return null;
  const now = Date.now();
  const expired = row.expires_at && new Date(row.expires_at).getTime() <= now;
  const idle = row.last_seen_at && now - new Date(row.last_seen_at).getTime() > SESSION_IDLE_MS;
  if (expired || idle) {
    run('DELETE FROM sessions WHERE token = ?', row.token);
    return null;
  }
  return row;
};

export const touchSession = (session) => {
  const now = Date.now();
  const last = session.last_seen_at ? new Date(session.last_seen_at).getTime() : 0;
  if (now - last > 60_000) {
    run('UPDATE sessions SET last_seen_at = ?, ip = ? WHERE token = ?', new Date(now).toISOString(), session.ip, session.token);
  }
};

export const listSessions = () => all(`SELECT sid, email, created_at, last_seen_at, expires_at, ip, ua
  FROM sessions ORDER BY last_seen_at DESC`);

export const revokeSessionBySid = (sid) => run('DELETE FROM sessions WHERE sid = ?', String(sid));

export const originMatches = (req) => {
  const source = req.get('origin') || req.get('referer') || '';
  if (!source) return false;
  try {
    return new URL(source).host === req.get('host');
  } catch {
    return false;
  }
};

/* -------------------------------- audit --------------------------------- */

export const audit = ({ action, outcome = 'success', actor = '', target = '', req, meta }) => {
  try {
    run(`INSERT INTO audit_log (at, action, outcome, actor, target, ip, ua, meta)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      nowIso(), String(action).slice(0, 80), String(outcome).slice(0, 20), String(actor || '').slice(0, 120),
      String(target || '').slice(0, 120), req ? clientIp(req) : '', req ? userAgent(req) : '',
      meta ? JSON.stringify(meta).slice(0, 2000) : null);
  } catch (error) {
    console.error('audit write failed:', error.message);
  }
};

/* ------------------------------ validation ------------------------------ */

export const cleanText = (value, max = 200) => String(value ?? '')
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

export const maskEmail = (email) => {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return '•••';
  return `${local.slice(0, 2)}${'•'.repeat(Math.max(2, local.length - 2))}@${domain}`;
};

export const maskPhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 7 ? `${digits.slice(0, 3)}•••${digits.slice(-2)}` : '•••';
};

export const maskAddress = (address) => {
  const first = String(address || '').split(',')[0].trim();
  return first ? `${first}, •••` : '•••';
};

/* ------------------------------- posture -------------------------------- */

export const adminPasswordIsDefault = () =>
  !process.env.ADMIN_PASSWORD_HASH && (process.env.ADMIN_PASSWORD || 'malipo2026') === 'malipo2026';

export const securityPosture = ({ provider, publicUrl }) => {
  const https = String(publicUrl || '').startsWith('https://');
  const checks = [
    {
      key: 'password',
      label: 'Custom admin password',
      ok: !adminPasswordIsDefault(),
      detail: adminPasswordIsDefault() ? 'Demo password in use' : 'Overridden by ADMIN_PASSWORD_HASH',
      hint: 'Set ADMIN_PASSWORD_HASH (npm run hash-password) before exposing the dashboard.',
    },
    {
      key: 'transport',
      label: 'HTTPS with HSTS',
      ok: https,
      detail: https ? 'Served over TLS' : 'Plain HTTP origin',
      hint: 'Put the app behind TLS and set PUBLIC_URL=https://… so cookies get the Secure flag.',
    },
    {
      key: 'sessions',
      label: 'Server-side sessions with expiry',
      ok: true,
      detail: `8h lifetime, 30m idle timeout, SHA-256 token digests`,
    },
    {
      key: 'rate_limits',
      label: 'Rate limits and login lockout',
      ok: true,
      detail: 'Login 5/min, 5 failures locks for 15m',
    },
    {
      key: 'headers',
      label: 'CSP, nosniff, frame denial',
      ok: true,
      detail: 'Strict CSP, X-Frame-Options: DENY, no-store on API',
    },
    {
      key: 'webhooks',
      label: 'Signed payment webhooks',
      ok: Boolean(provider),
      detail: provider ? 'HMAC SHA-512 verified, replays rejected' : 'Sandbox only (no provider keys)',
      hint: 'Add PAYSTACK_SECRET_KEY to verify webhook signatures.',
    },
  ];
  return {
    checks,
    score: Math.round((checks.filter((c) => c.ok).length / checks.length) * 100),
    generated_at: nowIso(),
  };
};
