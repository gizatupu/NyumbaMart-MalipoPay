import './env.js';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { seedIfEmpty, syncProductImages, migrate } from './db.js';
import { securityHeaders } from './security.js';
import { app } from './api.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const port = Number(process.env.PORT || 12000);

migrate();
seedIfEmpty();
syncProductImages();

const server = express();
server.disable('x-powered-by');
server.use(securityHeaders);
server.use((req, res, next) => {
  req.requestId = crypto.randomBytes(6).toString('hex');
  res.setHeader('X-Request-Id', req.requestId);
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
server.get('/.well-known/security.txt', (req, res) => {
  res.type('text/plain').send([
    'Contact: mailto:security@nyumbamart.co.ke',
    'Expires: 2027-12-31T00:00:00.000Z',
    'Preferred-Languages: en',
    'Canonical: /.well-known/security.txt',
    'Policy: /#/security',
    '',
  ].join('\n'));
});
server.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  return res.status(404).sendFile(path.join(root, 'public', 'index.html'));
});

// Errors are logged with a reference the client can quote; internals never leak.
server.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const reference = req.requestId || crypto.randomBytes(6).toString('hex');
  console.error(`[${reference}] ${req.method} ${req.originalUrl} — ${error.message}`);
  if (req.path.startsWith('/api/')) {
    return res.status(error.status || 500).json({
      error: 'Something went wrong on our side. Please try again.',
      code: 'server_error',
      reference,
    });
  }
  return res.status(500).type('text/plain').send(`Something went wrong. Reference: ${reference}`);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`NyumbaMart running on http://localhost:${port}`);
  console.log(`Malipo Pay dashboard on http://localhost:${port}/admin`);
  const mode = process.env.PAYSTACK_SECRET_KEY ? 'paystack' : 'sandbox';
  console.log(`Payments: ${mode === 'paystack' ? 'Paystack' : 'Malipo Pay sandbox (set PAYSTACK_SECRET_KEY to go live)'}`);
});
