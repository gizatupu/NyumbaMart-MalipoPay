# NyumbaMart + Malipo Pay

A working household-goods store for Kenya with its own payment processor. Customers browse a
Jumia-sourced catalogue, pay by card or M-Pesa STK push, and track delivery. The merchant gets a
full payments console: revenue, refunds, payouts, orders, customers and a live webhook feed.

Everything runs locally with one command. No real money moves and no card data is stored.

```
npm install
npm start
```

- Storefront: http://localhost:12000
- Merchant dashboard: http://localhost:12000/admin
- Demo login: `admin@nyumbamart.co.ke` / `malipo2026`

The database is created and seeded on first start (72 products, 30 days of trading history,
refunds and payouts). To start over: `npm run reset`.

## What you can do

### Storefront
- 72 products across eleven categories — household essentials plus a full electronics aisle
  (phones, TVs and audio, computing, small appliances, power and accessories) — with search,
  category chips, sorting, ratings, stock levels and discount badges.
- Product detail modal with specs, quantity picker and a link back to the matching Jumia.co.ke
  listing.
- Persistent cart (localStorage) with free-delivery progress, quantity controls and totals.
- Checkout with Kenyan phone/address validation, VAT line and an order summary.
- Card payments: live card preview, Luhn and expiry validation, 3-D Secure challenge, declines.
- M-Pesa: STK push simulation on a phone mock-up, PIN entry, Safaricom-style receipt code.
- Receipt page (printable) and public order tracking timeline by order number + email.

### Merchant dashboard (Malipo Pay)
- **Overview** — gross/net volume, refunds, fees, success rate, available balance, pending
  settlement, 7/30/90-day revenue chart, card vs M-Pesa mix, top products and a live activity feed.
- **Payments** — searchable ledger with status and method filters; drawer shows fee, net, card
  brand/last4, refund history, event timeline and the attached order.
- **Spreadsheet** — live grid of payment rows streamed over SSE as they are ingested (new rows
  flash in), with filters, running totals, pause/resume, a "Simulate a payment" button, and CSV
  downloads for Sheets or Excel.
- **Refunds** — issue full or partial refunds with a reason and internal note; over-refunds are
  rejected; totals and history are tracked separately.
- **Orders** — fulfilment pipeline (pending → processing → packed → shipped → delivered) that
  updates the customer's tracking page.
- **Customers** — lifetime spend, payment counts and refunds per customer.
- **Payouts** — available balance, daily 18:00 EAT settlement, manual payout to the M-Pesa
  paybill, and payout history.
- **Developers** — API keys, webhook endpoint, event log and a curl example.
- Live updates over Server-Sent Events: new payments and refunds appear without a refresh.

## Demo cards

| Card number          | Result                                   |
| -------------------- | ---------------------------------------- |
| 4242 4242 4242 4242  | Succeeds                                 |
| 4000 0000 0000 3220  | Requires 3-D Secure (you choose outcome) |
| 4000 0000 0000 0002  | Declined by the bank                     |
| 4000 0000 0000 9995  | Insufficient funds                       |
| 4000 0000 0000 0069  | Expired card                             |

Any other Luhn-valid number with a future expiry succeeds. Use `12/30` and any 3-digit CVC.

M-Pesa uses any valid Safaricom number (e.g. `0712 345 678`); the STK prompt is simulated.

## Money rules

- Processing fee: **2.5% + KES 15** per charge. Refunds do not return the processing fee.
- Delivery: KES 250 in Nairobi, KES 400 elsewhere, free over KES 5,000.
- Prices are in Kenyan shillings; amounts are stored as integer cents.
- A payment can be refunded in parts until the captured amount is exhausted.
- Full refunds restock the ordered items; partial refunds do not.

## Architecture

```
server/
  index.js      HTTP server, static files, bootstrap
  api.js        REST API (storefront + admin), auth, metrics, SSE
  payments.js   Malipo Pay engine: intents, cards, 3DS, M-Pesa, refunds, ledger, payouts
  db.js         node:sqlite schema, seeding, fee rules
  catalog.js    Household catalogue sourced from Jumia.co.ke listings
  product-images.json  Photo manifest (file, title, creator, licence, source)
  reset.js      Recreate and reseed the database
public/
  index.html    Storefront shell
  admin.html    Dashboard shell
  css/          store.css, admin.css
  js/           store.js, admin.js, shared.js, art.js (SVG fallback illustrations)
  images/products/  Product photography (Commons + Open Food Facts)
data/           nyumba.db (SQLite, git-ignored)
```

Stack: Node 24, Express 4, built-in `node:sqlite`, vanilla ES modules. No build step and no
front-end framework. Product photos are downloaded once by `scripts/fetch-product-images.mjs`
(Wikimedia Commons) and `scripts/fetch-manual-images.mjs` (curated overrides plus Open Food Facts
packshots), then served locally from `public/images/products`; the SVG art in `art.js` stays as the
fallback when a product has no photo.

### API quick reference

Public:

| Method | Path                              | Purpose                                |
| ------ | --------------------------------- | -------------------------------------- |
| GET    | `/api/products`                   | Catalogue (`q`, `category`, `sort`)    |
| GET    | `/api/products/:id`               | Single product                         |
| POST   | `/api/checkout`                   | Create order + payment intent          |
| POST   | `/api/payments/:id/confirm-card`  | Confirm a card payment                 |
| POST   | `/api/payments/:id/3ds`           | Complete 3-D Secure                    |
| POST   | `/api/payments/:id/mpesa`         | Send an STK push                       |
| POST   | `/api/payments/:id/mpesa/complete`| Complete the STK push                  |
| GET    | `/api/payments/:id`               | Payment status                         |
| GET    | `/api/orders/:number?email=`      | Order + payment for tracking           |

Admin (Bearer token from `/api/admin/login`):

| Method | Path                                  | Purpose                          |
| ------ | ------------------------------------- | -------------------------------- |
| GET    | `/api/admin/metrics?days=30`          | Dashboard totals and chart data  |
| GET    | `/api/admin/payments`                 | Payment ledger                   |
| GET    | `/api/admin/payments/:id`             | Payment, order, refunds, events  |
| POST   | `/api/admin/payments/:id/refunds`     | `{ amount_kes, reason, note }`   |
| GET    | `/api/admin/refunds`                  | Refund ledger                    |
| GET    | `/api/admin/orders`                   | Orders                           |
| PATCH  | `/api/admin/orders/:id`               | `{ status }`                     |
| GET    | `/api/admin/customers`                | Customer rollup                  |
| GET    | `/api/admin/payouts`                  | Balance and payout history       |
| POST   | `/api/admin/payouts`                  | `{ amount_kes }`                 |
| GET    | `/api/admin/events`                   | Webhook event log                |
| GET    | `/api/admin/stream?token=`            | Server-Sent Events feed          |
| GET    | `/api/admin/ledger`                   | Spreadsheet rows + totals        |
| GET    | `/api/admin/export/payments.csv`      | Payments CSV (`?token=`)         |
| GET    | `/api/admin/export/refunds.csv`       | Refunds CSV (`?token=`)          |
| POST   | `/api/admin/simulate-payment`         | Create a test charge for demos   |

Spreadsheet exports are also available offline: `npm run export` writes
`exports/payments.csv` and `exports/refunds.csv`.

## About the product data

Jumia.co.ke sits behind Cloudflare bot protection, so live scraping is blocked from this
environment. The catalogue is a hand-curated snapshot of household listings on Jumia Kenya
(brands such as Ramtons, Von Hotpoint, Nunix, Sonifer, Mika, Bruhm, Tefal, Omo, Sunlight, Dettol,
Harpic, Velvex and Philips). Prices are indicative Kenyan retail prices in KES. Every product
links to its Jumia search listing so prices can be re-checked.

This is a demo project and is not affiliated with Jumia. Product names and brands belong to their
owners.

## Security notes

- Demo only. Never use it to process real payments.
- Card numbers are validated and discarded; only brand and last four digits are persisted.
- Admin routes require a session token; the demo credentials and keys are printed in the UI.
- Refunds, payouts and order changes are server-side validated, not just hidden in the UI.
