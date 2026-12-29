# AGENTS.md — Non-Negotiable Engineering Rules for `ace-gear-store`

This repository is the bilingual (`AR` / `EN`) customer storefront & Catalog CMS for **Ace Gear Store**. It shares its **Supabase PostgreSQL 16 (Free Tier)** database with **`ai-commerce-os`** (our multi-tenant operations & AI hub). Every agent and contributor MUST obey these rules without exception.

---

## 1. Shared Supabase Free-Tier Protection (`500 MB` DB / `5 GB` Org-Wide Egress)

- **Never store public catalog images, hero media, or 3D `.glb` assets in Supabase Storage.** Public media (`media-assets`, `media3d`) MUST use **Vercel Blob** (`BLOB_TOKEN` + `NEXT_PUBLIC_BLOB_URL` with `disablePayloadAccessControl: true`) or static files under `public/`.
- **Never point `PRIVATE_STORAGE_*` to Supabase Storage if Cloudflare R2 is available.** Private uploads (`instapay-proofs`, `c2b-sell-photos`) MUST stay <= `5 MB`, magic-byte validated, and isolated from public buckets.
- **Keep Supabase `public` schema locked down with RLS:** Whenever adding a table or touching Supabase migrations, ensure Row-Level Security (RLS) is enabled with **default-deny** for `anon` and `authenticated` PostgREST roles (server-side `postgres` / `service_role` connections bypass RLS). Never expose Payload tables directly to browser Supabase clients.
- **Zero unnecessary DB round-trips on anonymous storefront visits:**
  - Never call `cookies()`, `headers()`, or unguarded `draftMode()` inside `src/app/(app)/[locale]/layout.tsx` or public ISR pages (`/`, `/product/[slug]`, `/policies/[slug]`).
  - Never let client providers (e.g., `EcommerceProvider`) fire `/api/users/me` or `/api/carts` automatically for anonymous visitors who have no session/cart hint.
  - Keep `unstable_cache` TTLs generous (`>= 3600s` once `/api/revalidate` is live) rather than polling Postgres every 60s.

---

## 2. Database Pool, Migration & Transaction Safety

- **Vercel Serverless Pool Cap:** Never raise `DATABASE_POOL_MAX` above `2`–`3` in Vercel production environments. Always connect Vercel serverless functions through the **Supabase Transaction Pooler (port `6543`)**; reserve direct/session connections for migrations only.
- **Never enable `push: true`** in `src/payload.config.ts`. All schema changes MUST go through explicit Payload/SQL migrations under `src/cms/migrations/`.
- **Never run `pnpm seed` or `pnpm db:migrate:fresh` against production or shared Supabase databases.** `ALLOW_DESTRUCTIVE_SEED=yes` is strictly for disposable local Docker/test databases.
- **Atomic Transactions Only:** All multi-step writes affecting orders, payments, inventory, returns, or settlements MUST execute inside `withPayloadTransaction()` with deterministic `FOR UPDATE` row lock ordering (see `src/lib/core/inventory.ts`) to prevent deadlocks and overselling.
- **Never Mutate Append-Only Ledgers:** `payment_transactions` and `inventory_movements` are protected by `prevent_ledger_mutation()` triggers. Never `UPDATE` or `DELETE` rows — always append a reversal or adjustment entry with a deterministic `idempotency_key`.
- **Money Is Always `BIGINT` Minor Units:** All monetary math MUST use `BigInt` piastres (`1 EGP = 100`) via `src/lib/core/money.ts`. Never use JS floating-point arithmetic (`Number` decimals) for prices, totals, discounts, or refunds, and never truncate fractional piasters (especially InstaPay's unique `1..99` piaster discount).

---

## 3. UTF-8 & Arabic Text Integrity

- **UTF-8 (No BOM) Mandatory:** Every `.ts`, `.tsx`, `.json`, `.sql`, `.md`, and `.ps1` file MUST be read and written strictly as **UTF-8 without BOM**.
- **Zero Mojibake Tolerance:** Never use Windows PowerShell 5.1 `Get-Content` / `Set-Content` without explicit UTF-8 encoding (`[System.IO.File]::ReadAllText(..., UTF8)` / `WriteAllText(..., UTF8Encoding($false))`). Reject any diff introducing double-encoded Latin-1/Windows-1252 sequences (such as `U+00C3` / `U+00E2` artifacts in Arabic text or punctuation).
- **Preserve Bilingual Parity:** Any user-facing copy or catalog query MUST support both `ar` (default, RTL) and `en` (LTR) via `src/lib/intl/{ar,en}.json` and Payload localized fields, and keep ASCII URL slugs (`slugifyAscii`).
- **Search Normalization Sync:** Keep PostgreSQL `normalize_arabic_base` / `normalize_arabic_alt` identical to `src/lib/core/search-normalize.ts` (conservative Arabic normalization + `alt_title` for `ة -> ه`).

---

## 4. Integration Contract with `ai-commerce-os`

`ai-commerce-os` shares the same Supabase PostgreSQL database and relies on stable views, RPCs, and cache invalidation.

- **Do NOT break existing views or RPCs:** Before altering any column, enum value, or table name on `products`, `products_locales`, `variants`, `brands`, `orders`, `orders_items`, `payments`, `payment_transactions`, `instapay_proofs`, `inventory_reservations`, `inventory_movements`, `shipments`, `sell_requests`, or `return_requests`, verify compatibility with:
  - **Views:** `v_ops_inventory`, `v_ops_catalog_rich`, `v_ops_dashboard`, `v_ops_recent_orders`
  - **RPCs:** `ops_create_ai_order`, `confirm_instapay_order_atomic`, `allocate_instapay_discount_minor`
- **Preserve Quad-State Inventory Invariants:** `available` is a PostgreSQL `GENERATED ALWAYS AS (on_hand - reserved - quarantined) STORED` column. Never write to `available` directly; never put non-zero stock on a product row with `enable_variants = true`; always obey `enforce_variant_consistency()`.
- **Cache Sync on External Writes:** Because `ai-commerce-os` writes directly to Supabase (bypassing Payload `afterChange` hooks), any price, stock, product publish/unpublish, or order-availability change performed by `ai-commerce-os` MUST trigger `ace-gear-store`'s authenticated `/api/revalidate` endpoint (`tags`: `products-list`, `products-<slug>`, `bootstrap`, `site-settings`).
- **Clear Separation of Responsibilities:**
  - `ace-gear-store` owns: Public storefront, checkout/payment gateways, guest/customer auth, Payload Catalog & Content Studio (`/admin` for products, variants, categories, brands, media, 3D `.glb`, site settings/policies).
  - `ai-commerce-os` owns: Multi-tenant daily ops dashboard, AI/WhatsApp order intake, InstaPay auto/manual verification, stock adjustments, fulfillment/shipments, C2B & return workflows.
- **No Secrets in Code or Docs:** Never log, commit, or write secret values (`DATABASE_URL`, `PAYLOAD_SECRET`, `PAYMOB_*`, `BLOB_TOKEN`, `PRIVATE_STORAGE_*`, `CRON_SECRET`, `REVALIDATE_SECRET`) into source files, `README.md`, `AGENTS.md`, or audit logs.

---

## 5. Required Verification Commands

Before considering any code change complete, run the relevant verification gates:

```bash
pnpm typecheck          # Must pass with 0 TS errors
pnpm lint               # Must pass with 0 ESLint errors
pnpm test:unit          # Must pass all money, state-machine, inventory, HMAC & search unit tests
pnpm test:security      # Must pass authz, IDOR, rate-limit & upload security tests
pnpm test:integration   # Required whenever touching SQL, migrations, checkout, inventory, payments, or C2B/returns
pnpm build              # Required whenever touching Next.js routes, layouts, next.config.ts, or Payload config
```

After any change to `src/cms/collections/*`, `src/cms/globals/*`, or `src/payload.config.ts`, regenerate Payload artifacts:

```bash
pnpm generate:types
pnpm generate:importmap
```
