# Repository notes for agents

NyumbaMart is a demo Kenyan household e-commerce store plus "Malipo Pay", a simulated payment
processor with a merchant dashboard. Read `README.md` first for the feature tour.

## Commands

- `npm start` — run the server on `PORT` (default 12000), binds `0.0.0.0`
- `npm run dev` — same with `node --watch`
- `npm run reset` — delete `data/nyumba.db*` and reseed (72 products, ~30 days of orders,
  refunds, payouts). Also wipes admin sessions, so log in again afterwards.
- `node --check public/js/*.js` — the front-end has no bundler; syntax-check files directly.
- `npm run fonts` — re-download the self-hosted webfonts into `public/fonts/` (needs network).
- Paystack mode: `PAYSTACK_SECRET_KEY=... npm start` (see `.env.example`). No key means sandbox.

## Layout

- `server/index.js` — Express bootstrap and static hosting.
- `server/api.js` — all REST routes. Admin auth middleware (`requireAdmin`) lives here; sessions
  are rows in `sessions` keyed by a SHA-256 token digest.
- `server/security.js` — headers/CSP, rate limiter, login lockout, scrypt password hashing,
  session issue/lookup/revoke, audit writer, PII masks and the posture checklist.
- `server/payments.js` — sandbox payment state machine, fees, ledger, refunds, payouts, SSE.
- `server/providers/paystack.js` — Paystack client (initialize, verify, refund, balance, webhook
  signature). `server/providers/index.js` selects the provider from the environment at import time.
- `server/env.js` — tiny `.env` loader; must stay the first import in `server/index.js`.
- `server/db.js` — schema + deterministic seed (mulberry32, seed 20260114). Amounts are integer
  cents everywhere.
- `public/js/store.js` / `admin.js` — hash-routed SPAs, no framework, template strings.
- `public/js/art.js` — per-product SVG illustrations keyed by `art` and `tone`.
- `public/fonts/` — Bricolage Grotesque (display), Figtree (text), JetBrains Mono (figures) plus
  `fonts.css`. Design tokens live at the top of `store.css` / `admin.css`; the "Design refresh"
  block at the end of `store.css` holds the current component styling.

## Conventions and gotchas

- Node 24 with the built-in `node:sqlite` (`DatabaseSync`). Do not swap in better-sqlite3.
- No build step. Ship plain ES modules; keep imports relative (`./shared.js`).
- Static assets are served with `Cache-Control: no-cache` so edits show up immediately.
- Money: store and compute in cents (`price` is cents in DB, shillings in `catalog.js`).
- Fee rule: 2.5% + KES 15 per charge; refunds never return the fee.
- Test cards and M-Pesa simulation live in `server/payments.js` (`TEST_CARDS`).
- Seeded history uses relative timestamps from "now"; keep new seed rows in the past or
  `timeAgo()` will show "just now" for old events.
- `server/ledger.js` builds the spreadsheet rows, totals and CSV exports (BOM + formula-injection
  guard included). `npm run export` writes `exports/*.csv`.
- SSE payloads are enriched in `api.js` (`enrichEvent`) with the full ledger row so the live
  spreadsheet can upsert without another request.
- The storefront uses hash routes: `#/`, `#/checkout`, `#/order/:number`, `#/track`.
  The dashboard uses `#/overview`, `#/payments`, `#/refunds`, `#/payouts`, `#/orders`,
  `#/customers`, `#/developers`, `#/security`.
- Product data is a curated Jumia.co.ke snapshot (scraping is blocked by Cloudflare). Keep the
  `jumia_url` search links intact when editing the catalogue.
- Product photos: `node scripts/fetch-product-images.mjs [--force] [id ...]` searches Wikimedia
  Commons via the API and downloads into `public/images/products`; it writes
  `server/product-images.json` (image path + title, creator, licence, source). Items where search
  picks a poor photo are curated in `scripts/fetch-manual-images.mjs` (`COMMONS` map by filename,
  `OFF` map for Open Food Facts packshots) — add an entry there rather than hand-editing the
  manifest. Wikimedia rate-limits aggressively: keep 2.5s between API calls, and use
  `Special:FilePath/<file>?width=1000` (direct `/thumb/` URLs 400).
- `syncProductImages()` in `db.js` runs on boot: it inserts catalogue entries missing from the
  database and copies image, name, description and specs into existing rows, so catalogue edits
  show up without a reseed. `order_items.image` is snapshotted at checkout for receipts.
- Adding a category means editing `categories` in `catalog.js`, adding the label to
  `CATEGORY_LABELS` and an `[art, tone]` pair to `CATEGORY_ART` in `store.js` (that object's key
  order also drives the chip order), and adding an icon renderer in `art.js` if the art key is new.
- The storefront renders `<img class="pimg">` when `product.image` exists and falls back to
  `productArt()` otherwise; sizing lives in the "product photography" block at the end of
  `store.css`.
- Admin demo credentials: `admin@nyumbamart.co.ke` / `malipo2026` (overridable with
  `ADMIN_EMAIL` / `ADMIN_PASSWORD`; prefer `ADMIN_PASSWORD_HASH` from `npm run hash-password`).
- Security invariants to keep when editing:
  - `requireAdmin` accepts the `nyumba_admin` cookie (browser) or `Authorization: Bearer …`
    (scripts). Query-string tokens were removed on purpose — do not reintroduce them.
  - Cookie-authenticated unsafe requests must pass `originMatches(req)`; the global `/api`
    middleware also rejects cross-origin writes. Webhooks are exempt (they are HMAC-signed).
  - Never write the session token to `localStorage`; `shared.js` keeps it in memory and the
    cookie is `HttpOnly`.
  - Any new privileged route should call `audit({ action, actor: req.admin.email, req, target })`.
  - Public responses must not leak customer PII: use `publicStatus()` for payments and
    `maskEmail/maskPhone/maskAddress` for order tracking.
  - Rate limits are per IP; keep `TRUST_PROXY` at 1 hop so `X-Forwarded-For` cannot be spoofed.
  - Paystack webhook ids are deduplicated in `webhook_events`; keep `INSERT OR IGNORE` semantics.
- Schema additions go in `migrate()` (`db.js`): `audit_log`, `webhook_events`, and the
  `sid/last_seen_at/expires_at/ip/ua` columns on `sessions` all land there.
- Payment provider: `GET /api/config` exposes `payment.{name,label,mode,hosted_checkout,public_key}`;
  the storefront keys its UI off `hosted_checkout`. With Paystack, the transaction reference is the
  order number, so `#/pay/return?reference=NYM-…` can verify without extra state.
- Webhooks must read the raw body (`express.raw({ type: 'application/json' })` mounted before the
  JSON parser) — the HMAC is computed over the untouched payload.
- `migrate()` in `db.js` adds newer payment columns (`provider`, `provider_ref`, `checkout_url`,
  `access_code`) to existing databases; add new columns there instead of reseeding.
- Order status: `pending` → `processing` when a payment settles, `failed` when it is declined.
