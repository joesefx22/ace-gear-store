# Ace Gear Store — Final Schema Contract (V2.2.2)

- All monetary columns are PostgreSQL `BIGINT` in minor units (`1 EGP = 100 piastres`).
- Inventory uses 4 columns on `products` and `variants`: `on_hand`, `reserved`, `quarantined`, and generated `available = on_hand - reserved - quarantined`.
- `payment_transactions` and `inventory_movements` are strictly append-only (enforced by `prevent_ledger_mutation()` triggers).
- `enforce_variant_consistency()` enforces `variant_id IS NOT NULL` when `products.enable_variants = true` and `NULL` otherwise across `orders_items`, `inventory_reservations`, `inventory_movements`, and `return_requests_items`.
- `enforce_variant_parent_enabled()` (Gate 4) blocks attaching a variant to a product with `enable_variants = false`.
- `enforce_cod_settlement_cap()` (Gate 5) locks `shipments` row `FOR UPDATE` and caps `cod_settled_minor <= cod_collected_minor`.
- See `src/cms/migrations/0001_initial_schema.ts` for exact DDL, Composite Foreign Keys, Partial Unique Indexes, and Bilingual Search triggers/indexes.
