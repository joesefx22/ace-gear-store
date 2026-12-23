# Ace Gear Store — Frozen Architecture Contract (V2.2.2)

Status: **Architecture Frozen — Implemented**

## Key Contracts Enforced in Code & PostgreSQL
1. **Payload Ecommerce Plugin (`src/cms/plugins.ts`)**: `inventory: false`, `transactions: false`, admin-only drafts (`adminOrPublishedStatus`), custom checkout/order/inventory services exclusively.
2. **Quad-State Inventory (`src/lib/core/inventory.ts` & `0001_initial_schema.ts`)**: `on_hand`, `reserved`, `quarantined`, and PostgreSQL `GENERATED ALWAYS AS (on_hand - reserved - quarantined) STORED` column `available`. All-or-Nothing order reservations with deterministic lock ordering + full-order On-Demand Expiry.
3. **Operational Payment Ledger (`src/lib/payments/ledger.ts`)**: Append-only `payment_transactions` & `inventory_movements` guarded by `prevent_ledger_mutation()` triggers. All monetary columns are `BIGINT` minor units (`EGP` piastres).
4. **Paymob Intention API (`src/lib/payments/paymob.ts` & `webhook-processor.ts`)**: Ordered-field HMAC-SHA512 (`PAYMOB_TRANSACTION_HMAC_FIELDS`), explicit separation of `type: TOKEN` vs `type: TRANSACTION`, per-provider-transaction cumulative Capture & Refund Deltas, redacted Inbox (`integration_events`, no card tokens/PAN) with lease-based retries (`process-inbox.ts`) + Transactional Outbox (`process-outbox.ts`), terminal `PaymentAttempt` states never reopened, independent `refund_attempts`.
5. **Separated Private Storage (`src/lib/storage/private-bucket.ts`)**: `media_assets` (public) strictly separated from `private_sell_request_media` and `instapay_proofs`.
6. **COD Concurrency Cap (Gate 5)**: `FOR UPDATE` row lock + `trg_settlement_batch_shipments_cap` enforce `cod_settled_minor <= cod_collected_minor`.
7. **Bilingual AR/EN & ISR**: `localization: ar/en` with shared ASCII slugs, per-locale `product_search_documents` synced automatically via `search-sync.ts`, conservative Arabic normalization + `alt_title` for ta marbuta, 2-char prefix path, and zero `cookies()` in `[locale]/layout.tsx` (`ace_auth` is visual-only; guest carts verified via `ace_cart_token` HttpOnly cookie).
