# Ace Gear Store

Bilingual (`AR` / `EN`) e-commerce storefront and catalog platform for Padel, Tennis, and Court Shoes in Egypt — engineered with **Next.js 16 (App Router)**, **Payload CMS 3.88**, **PostgreSQL 16 (Supabase)**, **Tailwind CSS v4**, and **Three.js** interactive 3D inspection.

`ace-gear-store` shares its PostgreSQL database with **`ai-commerce-os`** (our multi-tenant AI operations hub) via hardened SQL constraints, read-only operational views (`v_ops_*`), and atomic PostgreSQL RPCs.

---

## Table of Contents

1. [Architecture Overview & Tech Stack](#1-architecture-overview--tech-stack)
2. [Folder Structure & Complete Route Map](#2-folder-structure--complete-route-map)
3. [Database Schema, Payload Collections & `ai-commerce-os` Contract](#3-database-schema-payload-collections--ai-commerce-os-contract)
4. [Checkout, Payments, Inventory, C2B & Returns Workflows](#4-checkout-payments-inventory-c2b--returns-workflows)
5. [Environment Variables Reference](#5-environment-variables-reference)
6. [Local Development, Build & Verification Commands](#6-local-development-build--verification-commands)
7. [Known Performance Bottlenecks, Bugs & Integration Roadmap](#7-known-performance-bottlenecks-bugs--integration-roadmap)

---

## 1. Architecture Overview & Tech Stack

### Core Stack

| Layer | Technology | Notes |
| --- | --- | --- |
| **Framework** | Next.js `16.3.2` (App Router, `--webpack` build) + React `19.2.8` | Bilingual `/ar` (RTL default) & `/en` (LTR) routing |
| **CMS & ORM** | Payload CMS `3.88.0` (`@payloadcms/next`, `@payloadcms/db-postgres`) | Embedded in Next.js (`src/app/(payload)/`); Drizzle ORM + `pg` Pool (`push: false`) |
| **Ecommerce Plugin** | `@payloadcms/plugin-ecommerce` `3.88.0` | `inventory: false`, `transactions: false` (custom quad-state inventory & ledger replace plugin defaults) |
| **Database** | PostgreSQL 16 (Supabase Free Tier in prod, Docker locally) | `BIGINT` minor units (`1 EGP = 100 piastres`), triggers, partial unique indexes, `pg_trgm` bilingual search |
| **i18n** | `next-intl` `4.13.7` + custom `src/middleware.ts` | Locale prefix router (`ar`, `en`) |
| **Styling & UI** | Tailwind CSS `4.1.18`, `@radix-ui/react-label`, `sonner`, `embla-carousel-react`, `react-icons` | Fonts: `Cairo` (Arabic/Latin) + `Space Grotesk` (tabular numerals) |
| **3D Inspection** | `three` `^0.180.0` (`GLTFLoader`, `DRACOLoader`, `OrbitControls`, `RoomEnvironment`) | Product `.glb` inspection viewer with camera presets & hotspots |
| **Public Media Storage** | Vercel Blob (`@payloadcms/storage-vercel-blob`) | Catalog images (auto-converted to WebP via `sharp`) & `.glb` models (<= 20 MB); avoids Supabase Storage egress |
| **Private Media Storage** | S3-compatible private bucket (`src/lib/storage/private-bucket.ts`, AWS SigV4) | Strictly isolated for InstaPay receipts & C2B sell photos (<= 5 MB); admin-only proxy `/api/admin/private-media` |
| **Rate Limiting** | Upstash Redis (`@upstash/ratelimit`, `@upstash/redis`) | Sliding-window rate limits with in-memory fallback in local dev |
| **Payments** | COD, InstaPay (unique `1..99` piaster discount + receipt proof), Paymob Intention API | HMAC-SHA512 webhooks, redacted inbox (`integration_events`), transactional outbox (`outbox_events`) |
| **Observability** | `pino` / `pino-pretty`, `@vercel/analytics`, `@vercel/speed-insights` | Optional GA4, Google Ads, TikTok Pixel, Meta Pixel |
| **Testing** | Vitest `^1.6.0` (unit, integration, security) + Playwright `^1.44.0` (E2E) | CI runs typecheck, lint, unit, security, Postgres migrations, integration tests, and production build |

### High-Level System Topology

```mermaid
flowchart LR
  Customer["Customer Browser (/ar, /en)"] --> Vercel["ace-gear-store (Vercel / Next.js 16 + Payload 3.88)"]
  Vercel -->|"Public images & .glb"| VBlob["Vercel Blob CDN"]
  Vercel -->|"InstaPay proofs & C2B photos"| PrivBucket["Private S3 / Cloudflare R2 Bucket"]
  Vercel -->|"Rate limits"| Upstash["Upstash Redis"]
  Vercel -->|"Card / Wallet"| Paymob["Paymob Intention API"]
  Paymob -->|"HMAC-SHA512 Webhook"| Vercel
  Vercel -->|"pg Pool (Supavisor 6543)"| PG[("Shared Supabase PostgreSQL 16")]

  Ops["Operator / AI Agent"] --> AIOS["ai-commerce-os (/dashboard + WhatsApp/AI)"]
  AIOS -->|"v_ops_* Views & Atomic RPCs"| PG
  AIOS -.->|"POST /api/revalidate (Planned)"| Vercel
```

---

## 2. Folder Structure & Complete Route Map

### Repository Structure

```text
ace-gear-store/
├── .github/workflows/ci.yml        # CI pipeline (typecheck, lint, unit, security, migrate, integration, build)
├── docs/architecture/              # V2.2.2 frozen contract, ERD, and state-machine diagrams
├── public/                         # Static brand SVGs, hero/card/sourcing WebPs, fallback .glb models
├── scripts/                        # Env patcher, admin promotion helper, migration/repair scripts
├── src/
│   ├── middleware.ts               # Locale prefix redirector (/ -> /ar) bypassing /api, /admin, static files
│   ├── payload.config.ts           # Payload CMS 3.88 configuration (collections, globals, pool, localization)
│   ├── app/
│   │   ├── (app)/
│   │   │   ├── [locale]/           # Bilingual public storefront & customer account pages
│   │   │   ├── api/                # Custom storefront, auth, cart, checkout, C2B, returns, and admin APIs
│   │   │   └── preview/            # Draft mode entry & exit routes for Payload Live Preview
│   │   ├── (payload)/              # Payload Admin Panel (/admin) & Payload REST API (/api/[...slug])
│   │   ├── api/                    # Top-level system routes (/api/health, /api/schedules/maintenance, /api/webhook/paymob)
│   │   ├── robots.ts               # robots.txt generator
│   │   └── sitemap.ts              # Bilingual sitemap.xml generator
│   ├── cms/
│   │   ├── collections/            # 29 Payload collection definitions & ecommerce plugin overrides
│   │   ├── globals/SiteSettings.ts # Global site settings, shipping rates, policies, hero/footer config
│   │   ├── migrations/             # Base Payload DDL + 0001_initial_schema (constraints, indexes, triggers)
│   │   ├── plugins.ts              # Vercel Blob storage & Payload Ecommerce plugin config
│   │   └── seed.ts                 # Destructive dev seeder (guarded by ALLOW_DESTRUCTIVE_SEED=yes)
│   ├── components/                 # Shared layout (Header, Footer, Search, AccountNavIsland) & UI primitives
│   ├── features/                   # Domain UI modules: home, catalog, checkout, auth, sell, account, admin
│   └── lib/
│       ├── auth/                   # Authoritative Payload session resolution & guest token hashing
│       ├── core/                   # DB transaction helper, quad-state inventory, money (BigInt), state machines, search, audit, rate-limit
│       ├── dal/                    # Data Access Layer (queries.ts with unstable_cache, base-api.ts)
│       ├── env/                    # Zod-validated server.ts & public.ts env modules
│       ├── intl/                   # next-intl request config & ar.json / en.json dictionaries
│       ├── jobs/                   # Background workers (expire-pending-orders, process-inbox, process-outbox, reconcile-payments)
│       ├── payments/               # Ledger, Paymob Intention/HMAC/Inquiry, webhook processor, InstaPay verification & unique fraction, refunds
│       ├── providers/              # IntlProvider, SonnerProvider, EcommerceProvider
│       ├── seo/                    # Metadata & JSON-LD generators
│       ├── shipping/               # Shipping provider abstraction (manual active; jt stubbed)
│       └── storage/                # S3 SigV4 private bucket client + magic-byte validation
└── tests/                          # Vitest (unit, integration, security) & Playwright (e2e)
```

### Complete Route Map

#### A. Public Storefront & Account Routes (`src/app/(app)/[locale]/`)

| Route | Rendering Intent | Purpose |
| --- | --- | --- |
| `/[locale]` | ISR (`revalidate = 60`*) | Homepage: scroll cinema hero, sport gateway, new arrivals, brands marquee, sourcing map, bento CTA |
| `/[locale]/padel` & `/[locale]/padel/[type]` | Dynamic (`searchParams`) | Padel catalog & product-type filtered catalog (`racket`, `shoes`, `bag`, `balls`, `grip`, `accessory`) |
| `/[locale]/tennis` & `/[locale]/tennis/[type]` | Dynamic (`searchParams`) | Tennis catalog & product-type filtered catalog |
| `/[locale]/shoes` & `/[locale]/shoes/[sport]` | Dynamic (`searchParams`) | Court shoes catalog (`padel`, `tennis`) |
| `/[locale]/categories` | Dynamic (`searchParams`) | Full store filterable catalog |
| `/[locale]/category/[slug]` | Dynamic (`searchParams`) | Category landing page with filters |
| `/[locale]/product/[slug]` | ISR (`revalidate = 60`*) | Product detail page, 3D `.glb` viewer, variant selector, specs, FAQs, reviews, quick order |
| `/[locale]/policies/[slug]` | ISR (`revalidate = 300`*) | Legal policies (`privacy`, `terms`, `returns`) from `site-settings` |
| `/[locale]/sell` | `force-dynamic` | Authenticated C2B used-equipment intake form (min 5 private photos) |
| `/[locale]/checkout` & `/[locale]/checkout/return` | `force-dynamic` / Client | Cart checkout (COD / InstaPay / Paymob) & read-only Paymob return status poller |
| `/[locale]/orders/guest/[token]` | `force-dynamic` | Guest order tracking & InstaPay receipt upload (SHA-256 token verified, 30-day TTL) |
| `/[locale]/login` & `/[locale]/register` | `force-dynamic` | Email/password & Google OAuth 2.0 authentication |
| `/[locale]/account` (`/orders`, `/returns`, `/sell-requests`) | `force-dynamic` | Customer portal (admins visiting `/account` redirect to `/admin`) |

*\*See [Section 7](#7-known-performance-bottlenecks-bugs--integration-roadmap) for the `next-intl` / `draftMode()` issues currently preventing ISR `HIT`s on Vercel.*

#### B. Storefront, Auth, Webhook & System API Routes

| Method & Path | Auth / Protection | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Database connectivity check (`SELECT 1`) |
| `GET /api/search?q=&locale=` | Rate-limited (`60/min`) | Bilingual AR/EN search over `product_search_documents` + `brand_aliases` (`pg_trgm` + `tsvector` + prefix) |
| `GET /api/shipping/rates` | Public | Governorate shipping rates & free-shipping threshold quotes from `site-settings` |
| `POST /api/auth/register` | Rate-limited (`5/hr`) | Creates `customer` user, issues HttpOnly `payload-token` + visual `ace_auth=1` cookie |
| `GET /api/auth/google` & `/callback` | OAuth `state` cookie | Google OAuth 2.0 sign-in/up with verified email check |
| `POST /api/auth/logout` | Cookie clear | Clears `payload-token` and `ace_auth` cookies |
| `POST /api/cart/guest` | Rate-limited (`30/min`) | Bootstraps server-verified cart (`ace_cart_token` HttpOnly cookie <-> `carts.guestSecretHash`) |
| `POST /api/cart/merge` | Authenticated user | Merges guest cart into user cart, validating published status & capping to `available` stock |
| `POST /api/checkout` | Owner or verified guest cart + Rate-limited (`15/min`) | Creates order + `payments` row + atomic stock reservation + InstaPay unique fraction + outbox event |
| `POST /api/orders/quick` | Rate-limited (`5/min`) | One-item quick COD/InstaPay order with WhatsApp confirmation link |
| `GET /api/orders/[id]/payment-status` | Admin, owner, or `x-guest-token` + Rate-limited | Authoritative order/payment status for Paymob return polling |
| `POST /api/instapay/proof` | Admin, owner, or `guestToken` + Rate-limited (`10/hr`) | Uploads receipt image to private bucket & creates `instapay_proofs` row (`awaiting_verification`) |
| `POST /api/paymob/initiate` | Admin, owner, or `guestToken` + Rate-limited (`10/min`) | Creates `payment_attempts` row and Paymob Unified Checkout intention URL |
| `POST /api/webhook/paymob` | HMAC-SHA512 + Rate-limited (`180/min`) | Redacts & stores Paymob `TRANSACTION` webhook in `integration_events`, processes capture/refund deltas |
| `POST /api/sell-requests/upload` | Authenticated user + Rate-limited (`25/hr`) | Uploads private C2B photo (magic-byte validated JPEG/PNG/WebP <= 5 MB) |
| `POST /api/sell-requests` | Authenticated user + Rate-limited (`5/hr`) | Submits C2B sell request binding >= 5 owned `private_sell_request_media` IDs |
| `POST /api/returns` | Authenticated user + Rate-limited (`5/hr`) | Creates return request for delivered orders with remaining-returnable-qty validation |
| `POST /api/reviews` | Verified delivered buyer + Rate-limited (`5/hr`) | Posts one review per `(product_id, author_email)` and revalidates product tag |
| `GET /preview` & `/preview/exit` | `PREVIEW_SECRET` + Admin session | Enables/disables Next.js Draft Mode for Payload Live Preview |
| `GET / POST /api/schedules/maintenance` | `Authorization: Bearer $CRON_SECRET` | Runs 4 background workers: inbox retries, Paymob inquiry reconciliation, pending order expiry, outbox dispatch |

#### C. Admin Panel & Operations API Routes

| Method & Path | Access | Purpose |
| --- | --- | --- |
| `/admin` (`/admin/[[...segments]]`) | Payload Admin (`roles` includes `admin`) | Payload CMS 3.88 Admin Panel + custom `beforeDashboard` (`AdminDashboard`), `OrderView`, `DuplicateProductButton` |
| `/api/[...slug]` | Payload Access Control | Payload auto-generated REST API (collections, globals, `/api/users/me`, `/api/carts/*`, custom endpoints below) |
| `GET /api/admin/stats` | Admin | Operational KPIs (30d net revenue, AOV, stock value/cost), urgent counters, recent 10 orders |
| `POST /api/admin/orders/[id]/sold` | Admin | Converts active reservations to `sale`, records manual COD collection if needed, marks `confirmed` + `delivered` |
| `POST /api/admin/instapay/[id]/verify` | Admin | Verifies (with `bankStatementRef`) or rejects InstaPay proof; posts ledger tx & confirms order |
| `POST /api/admin/products/import` | Admin | RFC-4180 CSV bulk product importer (<= 250 rows, <= 2 MB, `?dryRun=1` supported) |
| `GET /api/admin/private-media?key=` | Admin | Streams private bucket images (`instapay-proofs/*`, `c2b-sell-photos/*`) with `Cache-Control: private, no-store` |
| `POST /api/admin/refunds` | Admin | Actions: `create`, `execute_paymob`, `complete_manual` |
| `GET / POST /api/admin/settlements` | Admin | Lists/records COD courier `settlement_batches` enforcing Gate 5 settlement cap |
| `POST /api/orders/:id/status` | Admin (Payload endpoint) | Enforces `OrderStatus` state machine, releases reservations or restores converted stock on cancel |
| `POST /api/orders/:id/fulfillment` | Admin (Payload endpoint) | Enforces `FulfillmentStatus` state machine |
| `POST /api/orders/:id/adjust-price` | Admin (Payload endpoint) | Adjusts line prices pre-capture and syncs `payments.expected_amount_minor` |
| `POST /api/sell-requests/:id/status` | Admin (Payload endpoint) | Advances C2B sell request state machine (enforces ownership acceptance & payout idempotency) |
| `POST /api/return-requests/:id/status` | Admin (Payload endpoint) | Advances return request state machine; receives to quarantine & resolves `restockable`/`damaged`/`regrade` |
| `POST /api/globals/site-settings/revalidate-bootstrap` | Admin (Payload endpoint) | Manually revalidates `bootstrap`, `products-list`, `site-settings` cache tags |

---

## 3. Database Schema, Payload Collections & `ai-commerce-os` Contract

### Payload Collections & Global Inventory

| Domain Group | Payload Slug (DB Table) | Admin Visibility | Key Responsibilities & Hooks |
| --- | --- | --- | --- |
| **Catalog** | `products` (`products` + `products_locales`) | Visible (`الكتالوج`) | Localized AR/EN catalog, quad-state stock, specs, gallery, 3D `.glb`; hooks validate invariants, sync `product_search_documents`, revalidate tags |
| **Catalog** | `variants` (`variants`) | Visible (`الكتالوج`) | SKU-level pricing & quad-state stock; enforces `parent.enableVariants = true` |
| **Catalog** | `variantTypes` / `variantOptions` | Plugin-managed | Ecommerce plugin variant option taxonomy (e.g., grip size, shoe EU size) |
| **Catalog** | `categories` (`categories` + `_locales`) | Visible (`الكتالوج`) | Hierarchical categories with drafts, position auto-reordering, SEO & FAQs |
| **Catalog** | `brands` (`brands` + `_locales`) | Visible (`الكتالوج`) | Canonical brand names, localized display names, logos |
| **Catalog** | `brand-aliases` (`brand_aliases`) | Visible (`الكتالوج`) | Bilingual brand synonyms/typos auto-normalized on save for search |
| **Content** | `media-assets` (`media_assets`) | Visible (`المحتوى`) | Public images (Sharp auto-resize <= 1200px & WebP conversion) |
| **Content** | `media3d` (`media3d`) | Visible (`المحتوى`) | `.glb` 3D models (<= 20 MB, glTF binary magic header verified) |
| **Content** | `reviews` (`reviews`) | Visible (`المحتوى`) | Verified-buyer product reviews (1 per `(product_id, author_email)`) |
| **Orders & Ops** | `orders` (`orders`, `orders_items`) | Visible (`الطلبات`) | Customer/guest orders, immutable snapshots, totals in `BIGINT` minor units, custom endpoints |
| **Orders & Ops** | `shipments` (`shipments`) | Visible (`الطلبات`) | Tracking & COD tracking (`cod_expected_minor`, `cod_collected_minor`, `cod_settled_minor`) |
| **Orders & Ops** | `settlement-batches` (`settlement_batches`) | Visible (`الطلبات`) | Immutable courier COD bank settlement batches |
| **Orders & Ops** | `refunds` (`refunds`) | Visible (`الطلبات`) | Refund records linked to payment, order, and optional return request |
| **Orders & Ops** | `instapay-proofs` (`instapay_proofs`) | Visible (`الطلبات`) | Customer transfer receipts (`private_storage_key`, `transfer_reference`, verification metadata) |
| **Orders & Ops** | `sell-requests` (`sell_requests`) | Visible (`الطلبات`) | C2B used-gear seller intake workflow (`submitted` -> `completed`) |
| **Orders & Ops** | `return-requests` (`return_requests`) | Visible (`الطلبات`) | Post-delivery return workflow with item inspection outcomes |
| **Users** | `users` (`users`, `users_roles`, `users_sessions`) | Visible (`المستخدمين`) | Auth collection (`admin`, `customer`); advisory lock promotes first created user to `admin` |
| **Global** | `site-settings` (`site_settings` + `_locales`) | Visible (`الإعدادات`) | Home SEO, hero/logo/3D refs, Egypt governorate shipping rates, AR/EN policies, footer/WhatsApp |
| **Hidden / System** | `carts`, `addresses` | Hidden (`مخفي`) | Customer & guest carts (`guest_secret_hash`), customer addresses |
| **Hidden / Inventory** | `inventory-reservations`, `inventory-movements` | Hidden (`مخفي`) | Active/expired/released/converted stock holds + **append-only** inventory movement ledger |
| **Hidden / Finance** | `payments`, `payment-attempts`, `provider-transactions`, `payment-transactions`, `refund-attempts` | Hidden (`مخفي`) | 1:1 order payment aggregate, Paymob attempt/provider tx tracking, **append-only** financial ledger |
| **Hidden / Private** | `private-sell-request-media` | Hidden (`مخفي`) | Ownership-bound private C2B image metadata (SHA-256, <= 5 MB) |
| **Hidden / Infra** | `integration-events`, `outbox-events`, `audit-logs` | Hidden (`مخفي`) | Redacted webhook inbox (90d retention), transactional outbox, redacted admin/system audit trail |

### Hardened PostgreSQL Constraints & Triggers (`src/cms/migrations/0001_initial_schema.ts`)

Every writer — whether `ace-gear-store` or `ai-commerce-os` — is bound by these database-level invariants:

1. **Money in `BIGINT` Minor Units**: All `*_minor` columns are PostgreSQL `BIGINT` in Egyptian piastres (`1 EGP = 100`). Never store floating-point currency values.
2. **Quad-State Inventory (`products` & `variants`)**:
   - Columns: `on_hand`, `reserved`, `quarantined` (`INTEGER NOT NULL DEFAULT 0`), plus stored generated column `available INTEGER GENERATED ALWAYS AS (on_hand - reserved - quarantined) STORED`.
   - `CHECK (on_hand >= 0 AND reserved >= 0 AND quarantined >= 0 AND (reserved + quarantined) <= on_hand)`.
   - `CHECK (NOT COALESCE(enable_variants, false) OR (on_hand = 0 AND reserved = 0 AND quarantined = 0))` — variant-enabled parents must keep parent stock at `0`.
3. **Append-Only Ledgers**: `trg_payment_transactions_immutable` and `trg_inventory_movements_immutable` (`prevent_ledger_mutation()`) forbid `UPDATE` and `DELETE` on `payment_transactions` and `inventory_movements`. Corrections must append reversal/adjustment rows with unique `idempotency_key`.
4. **Variant Consistency**:
   - `enforce_variant_consistency()` across `orders_items`, `inventory_reservations`, `inventory_movements`, `return_requests_items` requires `variant_id IS NOT NULL` when `products.enable_variants = true` and `NULL` otherwise.
   - `enforce_variant_parent_enabled()` (Gate 4) prevents attaching a variant to a product with `enable_variants = false`.
5. **COD Settlement Cap (Gate 5)**: `enforce_cod_settlement_cap()` locks `shipments FOR UPDATE`, makes `settlement_batches_shipments` immutable, and enforces `cod_settled_minor <= cod_collected_minor`.
6. **Composite Foreign Keys & Partial Unique Indexes**: Enforce cross-table `(payment_id, order_id)` and `(variant_id, product_id)` consistency, at most one active `payment_attempts` per order, at most one active `refund_attempts` per refund, one primary gallery image per product, and deduplicated webhook events (`(provider, dedup_key)`).
7. **Bilingual Search Table**: `product_search_documents` (`(product_id, locale)` unique) indexed with GIN `tsvector`, `pg_trgm` trigram ops, and `text_pattern_ops` prefix indexes.

### Shared Database Contract with `ai-commerce-os`

`ai-commerce-os` connects directly to the same Supabase PostgreSQL database and depends on the following SQL views and RPCs (managed in Supabase SQL alongside the Payload base tables):

| Database Object | Type | Owner / Consumer | Contract Notes |
| --- | --- | --- | --- |
| `v_ops_inventory` | SQL View | Read by `ai-commerce-os` | Unified stock view across non-variant `products` and `variants` (`on_hand`, `reserved`, `quarantined`, `available`, pricing) |
| `v_ops_catalog_rich` | SQL View | Read by `ai-commerce-os` | Enriched catalog view joining `products`, `products_locales`, `brands`, `variants`, `media_assets` for AI sales & ops |
| `v_ops_dashboard` | SQL View | Read by `ai-commerce-os` | Aggregated operational KPIs & urgent queue counters |
| `v_ops_recent_orders` | SQL View | Read by `ai-commerce-os` | Recent orders joined with `payments` and line-item summaries |
| `ops_create_ai_order` | PostgreSQL RPC | Called by `ai-commerce-os` | Atomically creates order + `orders_items` + `payments` + quad-state `inventory_reservations` + `inventory_movements` respecting all triggers |
| `confirm_instapay_order_atomic` | PostgreSQL RPC | Called by `ai-commerce-os` | Atomically verifies InstaPay payment, posts `payment_transactions`, updates `payments`, converts `inventory_reservations` to `sale`, and confirms order |
| `allocate_instapay_discount_minor` | PostgreSQL RPC | Called by `ace-gear-store` (`instapay-unique.ts`) | Allocates unique `1..99` piaster discount among active pending InstaPay orders to enable automatic bank-transfer matching |

> **Schema Compatibility Rule**: Never rename or drop columns on `products`, `products_locales`, `variants`, `brands`, `orders`, `orders_items`, `payments`, `payment_transactions`, `instapay_proofs`, `inventory_reservations`, `inventory_movements`, `shipments`, `sell_requests`, or `return_requests` without verifying compatibility with every `v_ops_*` view and RPC above.

---

## 4. Checkout, Payments, Inventory, C2B & Returns Workflows

### Checkout & Quad-State Inventory Lifecycle

1. **Cart Checkout (`POST /api/checkout`)** or **Quick Order (`POST /api/orders/quick`)**:
   - Validates ownership (authenticated customer or HttpOnly `ace_cart_token` verified against `carts.guestSecretHash`).
   - Loads authoritative DB prices (ignores any client-submitted prices) and calculates governorate shipping via `ManualShippingProvider`.
   - Opens a single PostgreSQL transaction via `withPayloadTransaction()`:
     - If `paymentMethod === "instapay"`, calls `allocate_instapay_discount_minor(totalMinor)` to subtract a unique `1..99` piaster fraction (e.g., `500.00 EGP` -> `499.87 EGP`).
     - Creates `orders` (`status: pending_confirmation`, `fulfillmentStatus: unfulfilled`) + `payments` (`unpaid` for COD, `pending` for InstaPay/Paymob).
     - Calls `reserveOrderInventory()`: sorts targets deterministically (prevents deadlocks), expires blocking past-due reservations on demand, atomically increments `reserved` only when `(on_hand - reserved - quarantined) >= qty`, inserts `inventory_reservations`, and appends `reserve` to `inventory_movements`.
     - Reservation TTLs: `paymob: 15 min`, `instapay: 24 hours`, `cod: 24 hours`.
     - Clears cart and inserts `order.created` / `order.quick_created` into `outbox_events`.
2. **Sale Conversion**: When payment is verified (Paymob capture, InstaPay verified, or admin marks COD sold), `convertOrderReservationsToSale()` transitions active reservations to `converted`, decrements both `on_hand` and `reserved`, and appends `sale` to `inventory_movements`.
3. **Cancellation / Expiry**:
   - `expirePendingOrders()` (maintenance job) or on-demand expiry cancels unpaid expired orders (`cancellation_reason = reservation_expired`) and releases `reserved`.
   - Cancelling a `confirmed` order pre-dispatch (`unfulfilled`/`preparing`) calls `restoreConvertedOrderInventory()` to restore `on_hand` with an idempotent `adjustment` movement.

### Payment Methods

- **COD (Cash on Delivery)**: Order starts `pending_confirmation` / `unpaid`. Upon delivery & cash collection (`POST /api/admin/orders/[id]/sold` or courier settlement), `recordCodCollection()` posts `cod_collected` and marks `payments.status = 'paid'`. Courier payouts are reconciled in `settlement_batches` (`POST /api/admin/settlements`) with `cod_settled_minor <= cod_collected_minor`.
- **InstaPay**: Order gets a unique `1..99` piaster discount at checkout. Customer uploads receipt via `POST /api/instapay/proof` (stored in private bucket). Operator/automation verifies via `POST /api/admin/instapay/[id]/verify` (or `confirm_instapay_order_atomic` RPC in `ai-commerce-os`), posting `instapay_verified` ledger entry, converting reservations to `sale`, and confirming the order.
- **Paymob Intention API** (gated by `NEXT_PUBLIC_PAYMENT_ENABLED=true`):
  - `POST /api/paymob/initiate` inserts `payment_attempts` (`initiating` -> `awaiting_gateway`, or `ambiguous_timeout` on network error) and returns Paymob Unified Checkout URL.
  - `POST /api/webhook/paymob` ignores `TOKEN` callbacks, verifies ordered-field **HMAC-SHA512** (`PAYMOB_TRANSACTION_HMAC_FIELDS`) for `TRANSACTION` callbacks, stores redacted payload in `integration_events` (zero PAN/card tokens), and reconciles cumulative capture/refund deltas per `provider_transactions`.
  - Handles **late captures** after reservation expiry (attempts atomic re-reserve via `SAVEPOINT`; if oversold, marks order `exception` and opens a `late_payment_oversold` refund automatically) and **duplicate captures** (marks `exception` + opens `duplicate_payment` refund).
  - Browser landing page (`/[locale]/checkout/return`) is strictly read-only and polls `/api/orders/[id]/payment-status`.

### C2B Used-Gear Intake & Returns

- **C2B Sell Requests**: Authenticated seller uploads `5–10` photos via `POST /api/sell-requests/upload` (stored in private bucket under `c2b-sell-photos/<userId>/`), then submits `POST /api/sell-requests`. Admin advances status through `submitted -> under_review -> offer_sent -> accepted -> item_received -> inspected -> ownership_transferred -> payout_pending -> completed` (enforcing ownership acceptance & `payoutIdempotencyKey`).
- **Returns & Quarantine**: Authenticated buyer submits `POST /api/returns` for `delivered` orders (validating remaining returnable quantity across prior non-rejected returns). Admin transitions via `POST /api/return-requests/:id/status`:
  - `item_received`: calls `receiveUnitToQuarantine()` (`+on_hand`, `+quarantined`, `available` unchanged).
  - `inspected`: per item outcome (`restockable` -> `quarantine_pass` releasing to `available`; `damaged` -> `write_off` decrementing `on_hand` & `quarantined`; `regrade` -> stays quarantined until relisted as used SKU).

---

## 5. Environment Variables Reference

> **Security Note**: Variable names only — never commit real secrets to Git. Manage production values in Vercel Environment Variables.

### Database & Core Runtime
- `NODE_ENV` (`development` | `production` | `test`)
- `DATABASE_URL` (PostgreSQL connection string; use Supabase **Transaction Pooler port `6543`** on Vercel Serverless)
- `DATABASE_SSL` (`true` in production / Supabase, `false` for local Docker)
- `DATABASE_SSL_REJECT_UNAUTHORIZED` (`false` default; set `true` when supplying verified CA)
- `DATABASE_POOL_MAX` (recommended `2`–`3` on Vercel Serverless; default `10` for local/long-lived servers)
- `PAYLOAD_SECRET` (required, >= 32 characters)
- `PREVIEW_SECRET` (authenticates `/preview` Draft Mode)
- `CRON_SECRET` (required in production, >= 16 characters — `Bearer` token for `/api/schedules/maintenance`)
- `REVALIDATE_SECRET` *(Planned — `Bearer` / HMAC secret for `ai-commerce-os` -> `/api/revalidate`)*
- `LOG_LEVEL` (`fatal` | `error` | `warn` | `info` | `debug` | `trace` | `silent`)
- `ALLOW_DESTRUCTIVE_SEED` (set `yes` only when running `pnpm seed` locally)
- `SKIP_SEARCH_SYNC` (set `1` only in bulk migrations/tests to bypass search document sync hook)

### Public Site & Feature Flags
- `NEXT_PUBLIC_SITE_NAME`
- `NEXT_PUBLIC_BASE_URL`
- `NEXT_PUBLIC_SERVER_URL`
- `NEXT_PUBLIC_LANG` (`ar` | `en`)
- `NEXT_PUBLIC_PAYMENT_ENABLED` (`true` | `false` — toggles Paymob checkout option)
- `NEXT_PUBLIC_SHIPPING_ENABLED` (`true` | `false`)
- `NEXT_PUBLIC_HERO_VIDEO_URL` *(optional)*
- `NEXT_PUBLIC_HERO_FRAMES_BASE_URL` *(optional)*
- `NEXT_PUBLIC_HERO_FRAMES_COUNT` *(optional)*

### Media & Private Storage
- `BLOB_TOKEN` (Vercel Blob RW token for `media-assets` and `media3d`)
- `NEXT_PUBLIC_BLOB_URL` (Vercel Blob public origin; enables `disablePayloadAccessControl: true`)
- `BUCKET_PREFIX` (default `ace_gear_store`)
- `PRIVATE_STORAGE_BUCKET` (required in production — **prefer Cloudflare R2** over Supabase Storage to protect the 5 GB egress cap)
- `PRIVATE_STORAGE_URL`
- `PRIVATE_STORAGE_KEY`
- `PRIVATE_STORAGE_SECRET`

### Rate Limiting (Upstash Redis — Required in Production)
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

### Payments (Paymob Intention API)
- `PAYMOB_SECRET_KEY`
- `PAYMOB_PUBLIC_KEY`
- `PAYMOB_API_KEY` (required for Inquiry reconciliation & gateway refunds)
- `PAYMOB_INTEGRATION_ID`
- `PAYMOB_IFRAME_ID`
- `PAYMOB_HMAC_SECRET`

### Shipping Providers
- `SHIPPING_PROVIDER` (`manual` | `jt` | `bosta` | `aramex` | `dummy`)
- `JT_API_KEY`, `JT_BASE_URL`
- `BOSTA_API_KEY`
- `ARAMEX_USERNAME`, `ARAMEX_PASSWORD`, `ARAMEX_ACCOUNT_NUMBER`

### Store Contact, Notifications, OAuth & Analytics
- `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_WHATSAPP_MESSAGE`
- `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_EMAIL`
- `NEXT_PUBLIC_PAYMENT_INSTRUCTIONS`, `NEXT_PUBLIC_ORDER_THANK_YOU_MESSAGE`
- `NEXT_PUBLIC_SELL_FORM_URL`, `NEXT_PUBLIC_CUSTOM_FORM_URL`
- `SEND_EMAIL_WHATSAPP` (`true` | `false`)
- `EMAIL_FROM_ADDRESS`, `EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`, `EMAIL_SMTP_USER`, `EMAIL_SMTP_PASS`
- `CALLMEBOT_API_KEY`, `WHATSAPP_NUMBER` (admin alert destination)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_GOOGLE_ANALYTICS`, `NEXT_PUBLIC_GOOGLE_ADS`, `NEXT_PUBLIC_TIKTOK_PIXEL`, `NEXT_PUBLIC_META_PIXEL`

---

## 6. Local Development, Build & Verification Commands

### Prerequisites
- Node.js `>= 20` (see `.nvmrc`)
- `pnpm@10.33.0`
- Docker (for local PostgreSQL 16 via `docker-compose.yml`) or a development Supabase branch

### Setup & Run

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:migrate
pnpm generate:types
pnpm generate:importmap
pnpm seed          # Destructive! Only run on local/dev databases
pnpm dev           # Starts Next.js on http://localhost:3344
```

### Verification & Quality Gates

```bash
pnpm typecheck          # TypeScript strict check (tsc --noEmit)
pnpm lint               # ESLint check
pnpm check              # Runs typecheck && lint
pnpm test:unit          # Vitest unit tests (money, state machines, inventory logic, HMAC, search, validation)
pnpm test:security      # Static & API security tests (authz, IDOR, rate-limit, uploads)
pnpm test:integration   # Postgres integration tests (concurrency, webhooks, COD settlement, C2B, returns, search)
pnpm test:e2e           # Playwright E2E suite
pnpm build              # Production Next.js build (--webpack)
pnpm analyze            # Bundle size analysis (ANALYZE=true)
```

---

## 7. Known Performance Bottlenecks, Bugs & Integration Roadmap

### Critical Performance Root Causes (`~2.5s Vercel MISS` on `/ar`)

1. **Silent `headers()` Invocation via `next-intl` Forces Dynamic SSR on All `/[locale]` Pages**:
   - `src/lib/providers/intl.tsx` is a Server Component rendering `<NextIntlClientProvider locale={locale} messages={...}>` without `formats`, `now`, or `timeZone` props, and `setRequestLocale(locale)` is never called in `src/app/(app)/[locale]/layout.tsx` or `page.tsx`.
   - `NextIntlClientProviderServer` calls `getFormats()` / `getTimeZone()` -> `getRequestLocale()` -> `next/headers`'s `headers()`, silently opting the entire `[locale]` tree out of ISR/Full Route Caching (`x-vercel-cache: MISS` on every visit).
2. **Cold Payload Runtime Boot + Cross-Region Postgres Queries on Every `MISS`**:
   - Every dynamic SSR/cache miss boots `getPayload()` (29+ collections, Drizzle, plugins) and runs 6+ round-trip queries (`querySiteSettings`, `queryBrands`, `queryHomeNewArrivals`, `loadVariantAvailableMap`, `querySportCounts`).
3. **Unconditional Client `/api/users/me` Hit on Every Page Visit**:
   - `<EcommerceProvider>` mounted in `src/lib/providers/index.tsx` calls `GET /api/users/me` on mount even for anonymous visitors, waking a second Serverless Function + Supabase connection on every landing.
4. **Product Page `draftMode()` Opt-Out & Uncached Catalog Routes**:
   - `queryProductBySlug()` calls `await draftMode()` unconditionally, opting `/[locale]/product/[slug]` out of static/ISR caching.
   - Catalog routes (`/padel`, `/tennis`, `/shoes`, `/categories`, `/category/[slug]`) call `queryCatalogProducts()` without `unstable_cache`.
5. **Client 404 Probe on Homepage**:
   - `HeroScrollCinema` fires `HEAD /hero-cinema/hero.mp4` on mount despite no `hero.mp4` file in `public/hero-cinema/`.

### Known Code & Security Defects Identified in Audit

- **Transaction Handle Bug (`src/lib/core/db/transaction.ts`)**: Line 48 returns `payload.db.sessions?.[String(await txId)]` (session wrapper object instead of `.db`), risking broken transaction execution.
- **UTF-8 Mojibake**: Corrupted Arabic characters in `src/cms/migrations/0001_initial_schema.ts` (`normalize_arabic_base`, `normalize_arabic_alt`), `src/payload.config.ts` (`label` for `ar` locale), and `package.json`.
- **InstaPay Fraction Truncation (`src/features/checkout/instapay-upload.tsx`)**: Uses integer division `expectedTotalMinor / 100n`, dropping the unique `1..99` piaster discount fraction in the pre-filled form field.
- **Missing Supabase RLS Policies**: Migrations do not enable RLS on Payload tables; Supabase `public` schema must enforce default-deny RLS for `anon`/`authenticated` PostgREST roles.
- **Out-of-Band SQL Objects**: `allocate_instapay_discount_minor`, `v_ops_*` views, `ops_create_ai_order`, and `confirm_instapay_order_atomic` are not yet tracked in repo migrations.
- **Empty Cron Schedule (`vercel.json`)**: `crons: []` means `/api/schedules/maintenance` must be scheduled externally or enabled so pending reservations expire and outbox events dispatch reliably.

### Integration Roadmap (`ace-gear-store` <-> `ai-commerce-os`)

1. **Phase 1 — Storefront ISR & Sub-250ms `HIT`**:
   - Add `setRequestLocale(locale)` in `[locale]/layout.tsx` & static pages, pass explicit `formats`/`timeZone` (or move `IntlProvider` to `"use client"`), guard `draftMode()`, lazy-mount `EcommerceProvider` only when `ace_auth=1` or cart cookie/action exists, raise `revalidate` TTL to `3600`, set `DATABASE_POOL_MAX=2` on Supavisor port `6543`, and remove the `HEAD /hero-cinema/hero.mp4` 404 probe.
2. **Phase 2 — Automated Cache & Event Contract**:
   - Add authenticated `POST /api/revalidate` (Bearer `REVALIDATE_SECRET`) accepting `{ tags, paths, slugs }` so `ai-commerce-os` immediately invalidates `products-list`, `products-<slug>`, `bootstrap`, and `/ar`/`/en` on every stock/price/order update.
   - Fix `transaction.ts`, mojibake SQL functions, InstaPay decimal pre-fill, and enable Supabase default-deny RLS.
3. **Phase 3 — Operations Hub Split**:
   - Keep Payload `/admin` strictly as **Catalog & Content Studio** (products, variants, categories, brands, media, 3D `.glb`, site settings/policies).
   - Consolidate all daily operations (orders, InstaPay verification, AI order creation, stock adjustments, C2B intake, returns, refunds, COD settlements) into `ai-commerce-os /dashboard` backed by shared atomic PostgreSQL RPCs + `/api/revalidate`.
