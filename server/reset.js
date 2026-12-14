import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
for (const suffix of ['', '-wal', '-shm']) {
  const file = path.join(root, 'data', `nyumba.db${suffix}`);
  if (fs.existsSync(file)) fs.rmSync(file);
}

const { seedIfEmpty, get } = await import('./db.js');
seedIfEmpty();
console.log('Database reset:', get('SELECT COUNT(*) AS products FROM products').products, 'products,',
  get('SELECT COUNT(*) AS orders FROM orders').orders, 'orders,',
  get('SELECT COUNT(*) AS payments FROM payments').payments, 'payments.');
