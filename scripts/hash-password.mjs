#!/usr/bin/env node
// Usage: node scripts/hash-password.mjs 'new-password'  ->  ADMIN_PASSWORD_HASH=scrypt$...
import crypto from 'node:crypto';

const password = process.argv[2];
if (!password || password.length < 12) {
  console.error('Pass a password of at least 12 characters: node scripts/hash-password.mjs \'…\'');
  process.exit(1);
}

const N = 16384; const r = 8; const p = 1;
const salt = crypto.randomBytes(16);
const key = crypto.scryptSync(password, salt, 32, { N, r, p });
console.log(`ADMIN_PASSWORD_HASH=scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${key.toString('base64')}`);
