import './env.js';
import path from 'node:path';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { seedIfEmpty, syncProductImages, migrate } from './db.js';
import { app } from './api.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const port = Number(process.env.PORT || 12000);

migrate();
seedIfEmpty();
syncProductImages();

const server = express();
server.disable('x-powered-by');
server.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
server.use(app);
server.use(express.static(path.join(root, 'public'), {
  extensions: ['html'],
  setHeaders: (res, file) => {
    res.setHeader('Cache-Control', file.endsWith('.html') ? 'no-store' : 'no-cache');
  },
}));
server.get('/admin', (req, res) => res.sendFile(path.join(root, 'public', 'admin.html')));
server.get('/', (req, res) => res.sendFile(path.join(root, 'public', 'index.html')));
server.use((req, res) => res.status(404).sendFile(path.join(root, 'public', 'index.html')));

server.listen(port, '0.0.0.0', () => {
  console.log(`NyumbaMart running on http://localhost:${port}`);
  console.log(`Malipo Pay dashboard on http://localhost:${port}/admin`);
  const mode = process.env.PAYSTACK_SECRET_KEY ? 'paystack' : 'sandbox';
  console.log(`Payments: ${mode === 'paystack' ? 'Paystack' : 'Malipo Pay sandbox (set PAYSTACK_SECRET_KEY to go live)'}`);
});
