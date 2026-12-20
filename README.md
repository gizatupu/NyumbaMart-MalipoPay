# NyumbaMart + Malipo Pay

A working household-goods store for Kenya with a real payment integration. Customers browse a
Jumia-sourced catalogue, pay by card or M-Pesa, and track delivery. The merchant gets a full
payments console: revenue, refunds, payouts, orders, customers and a live webhook feed.

Payments run through **Paystack** when you add API keys: checkout redirects to Paystack's hosted
page, payments are confirmed by signed webhooks, and refunds are issued through the Paystack API.
Without keys the store falls back to the built-in **Malipo Pay sandbox**, so the whole flow works
offline with simulated cards. Card data is never stored.

```
npm install
npm start
```

- Storefront: http://localhost:12000
- Merchant dashboard: http://localhost:12000/admin
- Demo login: `admin@nyumbamart.co.ke` / `malipo2026`

The database is created and seeded on first start (72 products, 30 days of trading history,
refunds and payouts). To start over: `npm run reset`.

## Payment provider

Checkout uses Paystack's hosted page — cards, M-Pesa and bank transfers in KES. The switch is the
presence of a secret key:

```bash
cp .env.example .env
# Paystack dashboard -> Settings -> API Keys & Webhooks
PAYSTACK_SECRET_KEY=sk_test_...
PAYSTACK_PUBLIC_KEY=pk_test_...
PAYSTACK_CURRENCY=KES
PAYSTACK_CHANNELS=card,mobile_money
PUBLIC_URL=https://your-host        # optional; derived from the request otherwise
npm start
```

- `server/providers/paystack.js` is the API client (initialize, verify, refund, balance, HMAC
  signature check). `server/providers/index.js` picks the provider at boot; no key means sandbox.
- `POST /api/checkout` creates the order, then initialises a Paystack transaction whose reference
  is the order number. The API returns `checkout_url` and the storefront redirects the shopper.
- On return, `#/pay/return?reference=…` calls `POST /api/payments/:id/verify`, which verifies the
  transaction with Paystack before the receipt is shown.
- `POST /api/webhooks/paystack` verifies `x-paystack-signature` against the raw body, then settles
  `charge.success` / `charge.failed` and refund events. Point the Paystack dashboard at
  `https://your-host/api/webhooks/paystack`.
- Refunds in the dashboard call Paystack first, store the provider refund id, and only then update
  the ledger. A provider rejection is surfaced to the operator instead of being faked.
- **Developers** in the dashboard shows the live mode, masked keys, webhook/return URLs, an
  environment checklist and a **Test connection** button that calls `/balance`.

The built-in sandbox (`server/payments.js`) remains for demos: no keys, no network, simulated
cards, 3-D Secure and M-Pesa STK prompts.

## What you can do

### Storefront
- 72 products across eleven categories — household essentials plus a full electronics aisle
  (phones, TVs and audio, computing, small appliances, power and accessories) — with search,
  category chips, sorting, ratings, stock levels and discount badges.
- Product detail modal with specs, quantity picker and a link back to the matching Jumia.co.ke
  listing.
- Persistent cart (localStorage) with free-delivery progress, quantity controls and totals.
- Saved items: a heart on every card (and the header) keeps a wishlist on the device.
- Recently viewed rail on the home page, so a browsing session survives a reload.
- Checkout with Kenyan phone/address validation, VAT line and an order summary.
- Hosted Paystack checkout when keys are configured; otherwise a card form with live preview,
  Luhn/expiry validation, a 3-D Secure challenge and realistic declines.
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
- **Developers** — payment provider status and mode, masked keys, webhook and return URLs, an
  environment checklist, a connection test, event log and curl examples.
- Live updates over Server-Sent Events: new payments and refunds appear without a refresh.

## Sandbox cards

Used only when no Paystack key is configured. With keys, Paystack's own test cards apply.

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
  env.js        minimal .env loader (runs before provider detection)
  api.js        REST API (storefront + admin), auth, metrics, SSE, webhooks
  payments.js   Sandbox engine: intents, cards, 3DS, M-Pesa, refunds, ledger, payouts
  providers/    Payment providers: paystack.js (API client) + index.js (selection)
  db.js         node:sqlite schema, seeding, fee rules, migrations
  catalog.js    Household catalogue sourced from Jumia.co.ke listings
  product-images.json  Photo manifest (file, title, creator, licence, source)
  reset.js      Recreate and reseed the database
public/
  index.html    Storefront shell
  admin.html    Dashboard shell
  css/          store.css, admin.css
  fonts/        Self-hosted Bricolage Grotesque, Figtree, JetBrains Mono
  js/           store.js, admin.js, shared.js, art.js (SVG fallback illustrations)
  images/products/  Product photography (Commons + Open Food Facts)
data/           nyumba.db (SQLite, git-ignored)
```

Typography is self-hosted (no third-party font request on first paint): Bricolage Grotesque for
display type, Figtree for body copy, JetBrains Mono for figures and codes. Re-download with
`npm run fonts` (writes `public/fonts/`).

Stack: Node 24, Express 4, built-in `node:sqlite`, vanilla ES modules. No build step and no
front-end framework. Product photos are downloaded once by `scripts/fetch-product-images.mjs`
(Wikimedia Commons) and `scripts/fetch-manual-images.mjs` (curated overrides plus Open Food Facts
packshots), then served locally from `public/images/products`; the SVG art in `art.js` stays as the
fallback when a product has no photo.

### API quick reference

Public:

| Method | Path                              | Purpose                                |
| ------ | --------------------------------- | -------------------------------------- |
| GET    | `/api/config`                     | Store + payment provider status        |
| GET    | `/api/products`                   | Catalogue (`q`, `category`, `sort`)    |
| GET    | `/api/products/:id`               | Single product                         |
| POST   | `/api/checkout`                   | Create order + payment intent          |
| POST   | `/api/payments/:id/verify`        | Verify with the provider (return URL)  |
| POST   | `/api/payments/:id/confirm-card`  | Confirm a sandbox card payment         |
| POST   | `/api/payments/:id/3ds`           | Complete 3-D Secure                    |
| POST   | `/api/payments/:id/mpesa`         | Send an STK push                       |
| POST   | `/api/payments/:id/mpesa/complete`| Complete the STK push                  |
| GET    | `/api/payments/:id`               | Payment status                         |
| GET    | `/api/orders/:number?email=`      | Order + payment for tracking           |
| POST   | `/api/webhooks/paystack`          | Signed provider webhook                |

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
| GET    | `/api/admin/provider`                 | Provider mode, URLs, env status  |
| POST   | `/api/admin/provider/test`            | Call the provider's balance API  |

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

## Security

The dashboard has a **Security** tab (Trust → Security) showing the live posture score, active
sessions with IP and device, and the audit trail. Everything below is enforced server-side.

**Authentication**

- Passwords are verified against a scrypt digest (`N=16384, r=8, p=1`), never compared to the
  plaintext env var. Set `ADMIN_PASSWORD_HASH` (from `npm run hash-password '<password>'`) to
  avoid keeping the plaintext anywhere; `ADMIN_PASSWORD` is hashed at boot as a fallback.
- Five failed sign-ins for the same address and email lock that pair for 15 minutes, and the
  login route is capped at 5 requests per minute per IP. Unknown emails still pay the scrypt cost,
  so response time does not reveal whether the account exists.
- Sessions are 256-bit tokens stored as SHA-256 digests. They expire after 8 hours, sign out
  after 30 minutes idle, and can be revoked individually or all at once from the Security tab.
- The browser authenticates with an `HttpOnly; SameSite=Strict` cookie (`Secure` over TLS). The
  token is never written to `localStorage`, so a script injection cannot read it, and it never
  appears in a URL.

**Requests**

- Strict CSP (`script-src 'self'`, no inline scripts), `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy`, COOP/CORP, and HSTS whenever the request is over TLS.
- API responses are `no-store` and carry an `X-Request-Id`; 500s return a reference code instead
  of a stack trace.
- State-changing requests must come from the same origin (Origin/Referer check) on top of the
  SameSite cookie. Cross-site writes are logged and rejected with 403.
- Rate limits: 10 checkouts/min, 20 order lookups/min, 60 payment actions/min, 120 webhooks/min,
  300 public API calls/min and 600 admin calls/min per IP. The proxy hop is pinned to one
  (`TRUST_PROXY`) so a client cannot spoof `X-Forwarded-For` to dodge the limits.
- JSON bodies are capped at 100 kB and must be objects; control characters are stripped from
  free-text fields.

**Money and data**

- Paystack webhooks are verified with HMAC SHA-512 over the raw body; replayed events are
  acknowledged but never applied twice (deduplicated in `webhook_events`).
- Public order tracking returns masked email, phone and address, and only when the email matches.
  The public payment endpoint no longer exposes customer name, email or description.
- Card numbers are entered on Paystack's hosted page. In sandbox mode they are validated and
  discarded; only brand and last four digits are ever persisted.
- Refunds, payouts and order changes are validated server-side, not just hidden in the UI, and
  every one of them writes an audit row (actor, target, IP, user agent, outcome).

**Before going live**

1. `npm run hash-password 'a long unique password'` → put the result in `ADMIN_PASSWORD_HASH`.
2. Serve over HTTPS and set `PUBLIC_URL=https://…` so cookies get the `Secure` flag and HSTS is sent.
3. Rotate Paystack keys, keep `.env` out of version control, and point the webhook at
   `/api/webhooks/paystack`.
4. Check the Security tab: the posture score should read 100%.
