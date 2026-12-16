import { mkdirSync, writeFileSync } from 'node:fs';
import { paymentsCsv, refundsCsv } from './ledger.js';

mkdirSync('exports', { recursive: true });
writeFileSync('exports/payments.csv', `\uFEFF${paymentsCsv()}`);
writeFileSync('exports/refunds.csv', `\uFEFF${refundsCsv()}`);
console.log('Wrote exports/payments.csv and exports/refunds.csv');
