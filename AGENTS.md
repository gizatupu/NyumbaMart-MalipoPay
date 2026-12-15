# Repository notes for agents

NyumbaMart is a demo Kenyan household e-commerce store plus "Malipo Pay", a simulated payment
processor with a merchant dashboard. Read `README.md` first for the feature tour.

## Commands

- `npm start` — run the server on `PORT` (default 12000), binds `0.0.0.0`
- `npm run dev` — same with `node --watch`
- `npm run reset` — delete `data/nyumba.db*` and reseed (72 products, ~30 days of orders,
  refunds, payouts). Also wipes admin sessions, so log in again afterwards.
- `node --check public/js/*.js` — the front-end has no bundler; syntax-check files directly.

## Layout

- `server/index.js` — Express bootstrap and static hosting.
- `server/api.js` — all REST routes. Admin auth middleware lives here; `sessions` is an in-memory
  Set backed by the `sessions` table.
- `server/payments.js` — payment state machine, fees, ledger, refunds, payouts, SSE broadcaster.
- `server/db.js` — schema + deterministic seed (mulberry32, seed 20260114). Amounts are integer
  cents everywhere.
- `public/js/store.js` / `admin.js` — hash-routed SPAs, no framework, template strings.
- `public/js/art.js` — per-product SVG illustrations keyed by `art` and `tone`.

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
  `#/customers`, `#/developers`.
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
  `ADMIN_EMAIL` / `ADMIN_PASSWORD`).
