import { sql, type MigrateDownArgs, type MigrateUpArgs } from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS pg_trgm;`);

  await db.execute(sql`
    CREATE OR REPLACE FUNCTION normalize_arabic_base(input TEXT)
    RETURNS TEXT LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
      SELECT trim(regexp_replace(translate(regexp_replace(lower(COALESCE(input, '')), '[\\u064B-\\u065F\\u0670\\u0640]', '', 'g'), 'Ã˜Â£Ã˜Â¥Ã˜Â¢Ã™â€°', 'Ã˜Â§Ã˜Â§Ã˜Â§Ã™Å '), '[[:space:]]+', ' ', 'g'));
    $$;
    CREATE OR REPLACE FUNCTION normalize_arabic_alt(input TEXT)
    RETURNS TEXT LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
      SELECT replace(normalize_arabic_base(input), 'Ã˜Â©', 'Ã™â€¡');
    $$;
  `);

  await db.execute(sql`
    ALTER TABLE products
      ALTER COLUMN price_minor TYPE BIGINT USING COALESCE(price_minor, 0)::BIGINT,
      ALTER COLUMN price_minor SET NOT NULL,
      ALTER COLUMN original_price_minor TYPE BIGINT USING original_price_minor::BIGINT,
      ALTER COLUMN cost_price_minor TYPE BIGINT USING cost_price_minor::BIGINT;
    ALTER TABLE variants
      ALTER COLUMN price_minor TYPE BIGINT USING COALESCE(price_minor, 0)::BIGINT,
      ALTER COLUMN price_minor SET NOT NULL,
      ALTER COLUMN original_price_minor TYPE BIGINT USING original_price_minor::BIGINT,
      ALTER COLUMN cost_price_minor TYPE BIGINT USING cost_price_minor::BIGINT;
    ALTER TABLE orders
      ALTER COLUMN subtotal_minor TYPE BIGINT USING COALESCE(subtotal_minor, 0)::BIGINT, ALTER COLUMN subtotal_minor SET NOT NULL,
      ALTER COLUMN shipping_fee_minor TYPE BIGINT USING COALESCE(shipping_fee_minor, 0)::BIGINT, ALTER COLUMN shipping_fee_minor SET NOT NULL,
      ALTER COLUMN discount_minor TYPE BIGINT USING COALESCE(discount_minor, 0)::BIGINT, ALTER COLUMN discount_minor SET NOT NULL,
      ALTER COLUMN tax_minor TYPE BIGINT USING COALESCE(tax_minor, 0)::BIGINT, ALTER COLUMN tax_minor SET NOT NULL,
      ALTER COLUMN total_minor TYPE BIGINT USING COALESCE(total_minor, 0)::BIGINT, ALTER COLUMN total_minor SET NOT NULL;
    ALTER TABLE orders_items
      ALTER COLUMN unit_price_minor TYPE BIGINT USING COALESCE(unit_price_minor, 0)::BIGINT, ALTER COLUMN unit_price_minor SET NOT NULL,
      ALTER COLUMN discount_minor TYPE BIGINT USING COALESCE(discount_minor, 0)::BIGINT, ALTER COLUMN discount_minor SET NOT NULL,
      ALTER COLUMN line_total_minor TYPE BIGINT USING COALESCE(line_total_minor, 0)::BIGINT, ALTER COLUMN line_total_minor SET NOT NULL;
    ALTER TABLE payments
      ALTER COLUMN expected_amount_minor TYPE BIGINT USING COALESCE(expected_amount_minor, 0)::BIGINT, ALTER COLUMN expected_amount_minor SET NOT NULL,
      ALTER COLUMN captured_amount_minor TYPE BIGINT USING COALESCE(captured_amount_minor, 0)::BIGINT, ALTER COLUMN captured_amount_minor SET NOT NULL,
      ALTER COLUMN refunded_amount_minor TYPE BIGINT USING COALESCE(refunded_amount_minor, 0)::BIGINT, ALTER COLUMN refunded_amount_minor SET NOT NULL;
    ALTER TABLE payment_attempts ALTER COLUMN amount_minor TYPE BIGINT USING COALESCE(amount_minor, 0)::BIGINT, ALTER COLUMN amount_minor SET NOT NULL;
    ALTER TABLE provider_transactions
      ALTER COLUMN last_reported_captured_minor TYPE BIGINT USING COALESCE(last_reported_captured_minor, 0)::BIGINT, ALTER COLUMN last_reported_captured_minor SET NOT NULL,
      ALTER COLUMN last_reported_refunded_minor TYPE BIGINT USING COALESCE(last_reported_refunded_minor, 0)::BIGINT, ALTER COLUMN last_reported_refunded_minor SET NOT NULL;
    ALTER TABLE payment_transactions ALTER COLUMN amount_minor TYPE BIGINT USING COALESCE(amount_minor, 0)::BIGINT, ALTER COLUMN amount_minor SET NOT NULL;
    ALTER TABLE refunds ALTER COLUMN amount_minor TYPE BIGINT USING COALESCE(amount_minor, 0)::BIGINT, ALTER COLUMN amount_minor SET NOT NULL;
    ALTER TABLE refund_attempts ALTER COLUMN amount_minor TYPE BIGINT USING COALESCE(amount_minor, 0)::BIGINT, ALTER COLUMN amount_minor SET NOT NULL;
    ALTER TABLE instapay_proofs ALTER COLUMN claimed_amount_minor TYPE BIGINT USING COALESCE(claimed_amount_minor, 0)::BIGINT, ALTER COLUMN claimed_amount_minor SET NOT NULL;
    ALTER TABLE shipments
      ALTER COLUMN cod_expected_minor TYPE BIGINT USING cod_expected_minor::BIGINT,
      ALTER COLUMN cod_collected_minor TYPE BIGINT USING cod_collected_minor::BIGINT,
      ALTER COLUMN cod_settled_minor TYPE BIGINT USING COALESCE(cod_settled_minor, 0)::BIGINT, ALTER COLUMN cod_settled_minor SET NOT NULL;
    ALTER TABLE settlement_batches
      ALTER COLUMN expected_total_minor TYPE BIGINT USING COALESCE(expected_total_minor, 0)::BIGINT, ALTER COLUMN expected_total_minor SET NOT NULL,
      ALTER COLUMN received_total_minor TYPE BIGINT USING COALESCE(received_total_minor, 0)::BIGINT, ALTER COLUMN received_total_minor SET NOT NULL;
    ALTER TABLE settlement_batches_shipments ALTER COLUMN settled_amount_minor TYPE BIGINT USING COALESCE(settled_amount_minor, 0)::BIGINT, ALTER COLUMN settled_amount_minor SET NOT NULL;
    ALTER TABLE sell_requests
      ALTER COLUMN asking_price_minor TYPE BIGINT USING COALESCE(asking_price_minor, 0)::BIGINT, ALTER COLUMN asking_price_minor SET NOT NULL,
      ALTER COLUMN offered_price_minor TYPE BIGINT USING offered_price_minor::BIGINT,
      ALTER COLUMN accepted_price_minor TYPE BIGINT USING accepted_price_minor::BIGINT;
  `);

  await db.execute(sql`
    ALTER TABLE products
      ALTER COLUMN on_hand TYPE INTEGER USING COALESCE(on_hand, 0)::INTEGER, ALTER COLUMN on_hand SET NOT NULL, ALTER COLUMN on_hand SET DEFAULT 0,
      ALTER COLUMN reserved TYPE INTEGER USING COALESCE(reserved, 0)::INTEGER, ALTER COLUMN reserved SET NOT NULL, ALTER COLUMN reserved SET DEFAULT 0,
      ALTER COLUMN quarantined TYPE INTEGER USING COALESCE(quarantined, 0)::INTEGER, ALTER COLUMN quarantined SET NOT NULL, ALTER COLUMN quarantined SET DEFAULT 0,
      ADD COLUMN IF NOT EXISTS available INTEGER GENERATED ALWAYS AS (on_hand - reserved - quarantined) STORED;

    ALTER TABLE products
      ADD CONSTRAINT chk_products_quad_stock CHECK (on_hand >= 0 AND reserved >= 0 AND quarantined >= 0 AND (reserved + quarantined) <= on_hand),
      ADD CONSTRAINT chk_products_zero_parent_when_variants CHECK (NOT COALESCE(enable_variants, false) OR (on_hand = 0 AND reserved = 0 AND quarantined = 0)),
      ADD CONSTRAINT chk_products_prices CHECK (price_minor >= 0 AND (original_price_minor IS NULL OR original_price_minor > price_minor) AND (cost_price_minor IS NULL OR cost_price_minor >= 0)),
      ADD CONSTRAINT chk_products_used_grade CHECK (condition::text <> 'used' OR condition_grade IS NOT NULL);

    ALTER TABLE variants
      ALTER COLUMN on_hand TYPE INTEGER USING COALESCE(on_hand, 0)::INTEGER, ALTER COLUMN on_hand SET NOT NULL, ALTER COLUMN on_hand SET DEFAULT 0,
      ALTER COLUMN reserved TYPE INTEGER USING COALESCE(reserved, 0)::INTEGER, ALTER COLUMN reserved SET NOT NULL, ALTER COLUMN reserved SET DEFAULT 0,
      ALTER COLUMN quarantined TYPE INTEGER USING COALESCE(quarantined, 0)::INTEGER, ALTER COLUMN quarantined SET NOT NULL, ALTER COLUMN quarantined SET DEFAULT 0,
      ADD COLUMN IF NOT EXISTS available INTEGER GENERATED ALWAYS AS (on_hand - reserved - quarantined) STORED;

    ALTER TABLE variants
      ADD CONSTRAINT chk_variants_quad_stock CHECK (on_hand >= 0 AND reserved >= 0 AND quarantined >= 0 AND (reserved + quarantined) <= on_hand),
      ADD CONSTRAINT chk_variants_prices CHECK (price_minor >= 0 AND (original_price_minor IS NULL OR original_price_minor > price_minor) AND (cost_price_minor IS NULL OR cost_price_minor >= 0));

    ALTER TABLE media3d ADD CONSTRAINT chk_media3d_max_size CHECK (filesize IS NULL OR filesize <= 20971520);
    ALTER TABLE private_sell_request_media ADD CONSTRAINT chk_private_sell_media_size CHECK (size_bytes > 0 AND size_bytes <= 5242880);
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS product_search_documents (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      locale VARCHAR(2) NOT NULL CHECK (locale IN ('ar', 'en')),
      normalized_title TEXT NOT NULL,
      alt_title TEXT NULL,
      normalized_description TEXT NULL,
      search_vector TSVECTOR NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT uq_product_search_documents_product_locale UNIQUE (product_id, locale)
    );
    CREATE INDEX IF NOT EXISTS idx_psd_search_vector_gin ON product_search_documents USING GIN (search_vector);
    CREATE INDEX IF NOT EXISTS idx_psd_norm_title_trgm ON product_search_documents USING GIN (normalized_title gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_psd_locale_title_prefix ON product_search_documents (locale, normalized_title text_pattern_ops);
    CREATE INDEX IF NOT EXISTS idx_psd_locale_alt_title_prefix ON product_search_documents (locale, alt_title text_pattern_ops) WHERE alt_title IS NOT NULL;
  `);

  await db.execute(sql`
    ALTER TABLE variants ADD CONSTRAINT uq_variants_id_product UNIQUE (id, product_id);
    ALTER TABLE payments ADD CONSTRAINT uq_payments_id_order UNIQUE (id, order_id),
      ADD CONSTRAINT chk_payments_totals CHECK (expected_amount_minor >= 0 AND captured_amount_minor >= 0 AND refunded_amount_minor >= 0 AND refunded_amount_minor <= captured_amount_minor);
    ALTER TABLE payment_attempts ADD CONSTRAINT uq_payment_attempts_id_payment UNIQUE (id, payment_id),
      ADD CONSTRAINT uq_payment_attempts_order_num UNIQUE (order_id, attempt_number),
      ADD CONSTRAINT chk_payment_attempts_amount CHECK (amount_minor > 0),
      ADD CONSTRAINT fk_payment_attempts_payment_order FOREIGN KEY (payment_id, order_id) REFERENCES payments (id, order_id);
    ALTER TABLE provider_transactions ADD CONSTRAINT uq_provider_tx_id_payment UNIQUE (id, payment_id),
      ADD CONSTRAINT uq_provider_tx_provider_ext UNIQUE (provider, provider_transaction_id),
      ADD CONSTRAINT chk_provider_tx_totals CHECK (last_reported_captured_minor >= 0 AND last_reported_refunded_minor >= 0 AND last_reported_refunded_minor <= last_reported_captured_minor),
      ADD CONSTRAINT fk_provider_tx_payment_order FOREIGN KEY (payment_id, order_id) REFERENCES payments (id, order_id),
      ADD CONSTRAINT fk_provider_tx_attempt_payment FOREIGN KEY (attempt_id, payment_id) REFERENCES payment_attempts (id, payment_id);
    ALTER TABLE return_requests ADD CONSTRAINT uq_return_requests_id_order UNIQUE (id, order_id);
    ALTER TABLE refunds ADD CONSTRAINT uq_refunds_id_payment UNIQUE (id, payment_id),
      ADD CONSTRAINT chk_refunds_amount CHECK (amount_minor > 0),
      ADD CONSTRAINT fk_refunds_payment_order FOREIGN KEY (payment_id, order_id) REFERENCES payments (id, order_id),
      ADD CONSTRAINT fk_refunds_return_order FOREIGN KEY (return_request_id, order_id) REFERENCES return_requests (id, order_id);
    ALTER TABLE refund_attempts ADD CONSTRAINT uq_refund_attempts_id_refund UNIQUE (id, refund_id),
      ADD CONSTRAINT uq_refund_attempts_refund_num UNIQUE (refund_id, attempt_number),
      ADD CONSTRAINT chk_refund_attempts_amount CHECK (amount_minor > 0),
      ADD CONSTRAINT fk_refund_attempts_refund_payment FOREIGN KEY (refund_id, payment_id) REFERENCES refunds (id, payment_id),
      ADD CONSTRAINT fk_refund_attempts_prov_tx_payment FOREIGN KEY (provider_transaction_record_id, payment_id) REFERENCES provider_transactions (id, payment_id);
    ALTER TABLE shipments ADD CONSTRAINT uq_shipments_id_order UNIQUE (id, order_id),
      ADD CONSTRAINT chk_shipments_cod_bounds CHECK ((cod_expected_minor IS NULL OR cod_expected_minor >= 0) AND (cod_collected_minor IS NULL OR cod_collected_minor >= 0) AND cod_settled_minor >= 0 AND (cod_collected_minor IS NULL OR cod_settled_minor <= cod_collected_minor));
    ALTER TABLE payment_transactions
      ADD CONSTRAINT chk_payment_tx_amount CHECK (amount_minor > 0),
      ADD CONSTRAINT chk_payment_tx_cod_collected CHECK (transaction_type::text <> 'cod_collected' OR shipment_id IS NOT NULL),
      ADD CONSTRAINT chk_payment_tx_cod_settled CHECK (transaction_type::text <> 'cod_settled' OR settlement_batch_id IS NOT NULL),
      ADD CONSTRAINT chk_payment_tx_refund_settled CHECK (transaction_type::text <> 'refund_settled' OR refund_id IS NOT NULL),
      ADD CONSTRAINT chk_payment_tx_reversal CHECK (transaction_type::text <> 'reversal' OR reversal_of_id IS NOT NULL),
      ADD CONSTRAINT fk_payment_tx_payment_order FOREIGN KEY (payment_id, order_id) REFERENCES payments (id, order_id),
      ADD CONSTRAINT fk_payment_tx_attempt_payment FOREIGN KEY (attempt_id, payment_id) REFERENCES payment_attempts (id, payment_id),
      ADD CONSTRAINT fk_payment_tx_prov_tx_payment FOREIGN KEY (provider_transaction_record_id, payment_id) REFERENCES provider_transactions (id, payment_id),
      ADD CONSTRAINT fk_payment_tx_refund_payment FOREIGN KEY (refund_id, payment_id) REFERENCES refunds (id, payment_id),
      ADD CONSTRAINT fk_payment_tx_refund_att_refund FOREIGN KEY (refund_attempt_id, refund_id) REFERENCES refund_attempts (id, refund_id),
      ADD CONSTRAINT fk_payment_tx_shipment_order FOREIGN KEY (shipment_id, order_id) REFERENCES shipments (id, order_id);
    ALTER TABLE instapay_proofs
      ADD CONSTRAINT chk_instapay_amount CHECK (claimed_amount_minor > 0),
      ADD CONSTRAINT chk_instapay_verified_fields CHECK (status::text <> 'verified' OR (bank_statement_ref IS NOT NULL AND verified_by_id IS NOT NULL)),
      ADD CONSTRAINT fk_instapay_payment_order FOREIGN KEY (payment_id, order_id) REFERENCES payments (id, order_id);
    ALTER TABLE orders
      ADD CONSTRAINT chk_orders_owner_or_guest CHECK (customer_id IS NOT NULL OR guest_access_token_hash IS NOT NULL),
      ADD CONSTRAINT chk_orders_totals CHECK (subtotal_minor >= 0 AND shipping_fee_minor >= 0 AND discount_minor >= 0 AND tax_minor >= 0 AND total_minor >= 0);
    ALTER TABLE orders_items
      ADD CONSTRAINT chk_orders_items_qty_prices CHECK (quantity > 0 AND unit_price_minor >= 0 AND discount_minor >= 0 AND line_total_minor >= 0),
      ADD CONSTRAINT fk_orders_items_variant_product FOREIGN KEY (variant_id, product_id) REFERENCES variants (id, product_id);
    ALTER TABLE inventory_reservations
      ADD CONSTRAINT chk_inv_res_qty CHECK (quantity > 0),
      ADD CONSTRAINT fk_inv_res_variant_product FOREIGN KEY (variant_id, product_id) REFERENCES variants (id, product_id);
    ALTER TABLE inventory_movements ADD CONSTRAINT fk_inv_mov_variant_product FOREIGN KEY (variant_id, product_id) REFERENCES variants (id, product_id);
    ALTER TABLE return_requests_items
      ADD CONSTRAINT chk_return_items_qty CHECK (quantity > 0),
      ADD CONSTRAINT fk_return_items_variant_product FOREIGN KEY (variant_id, product_id) REFERENCES variants (id, product_id);
    ALTER TABLE carts ADD CONSTRAINT chk_carts_owner_or_guest CHECK (customer_id IS NOT NULL OR guest_secret_hash IS NOT NULL);
    ALTER TABLE settlement_batches_shipments
      ADD CONSTRAINT uq_settlement_batch_shipment UNIQUE (_parent_id, shipment_id),
      ADD CONSTRAINT chk_settlement_amount CHECK (settled_amount_minor > 0);
  `);

  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_attempts_one_active_per_order ON payment_attempts (order_id) WHERE status IN ('initiating', 'awaiting_gateway', 'ambiguous_timeout');
    CREATE UNIQUE INDEX IF NOT EXISTS uq_refund_attempts_one_active_per_refund ON refund_attempts (refund_id) WHERE status IN ('initiating', 'awaiting_gateway', 'ambiguous_timeout');
    CREATE UNIQUE INDEX IF NOT EXISTS uq_refund_attempts_provider_refund_id ON refund_attempts (provider_refund_id) WHERE provider_refund_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS uq_integration_events_provider_dedup ON integration_events (provider, dedup_key);
    DELETE FROM brand_aliases a USING brand_aliases b WHERE a.id > b.id AND a.brand_id = b.brand_id AND a.normalized_alias = b.normalized_alias;
    CREATE UNIQUE INDEX IF NOT EXISTS uq_brand_aliases_brand_norm ON brand_aliases (brand_id, normalized_alias);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_product_author_email ON reviews (product_id, author_email);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_products_gallery_one_primary ON products_gallery (_parent_id) WHERE is_primary = true;
    CREATE INDEX IF NOT EXISTS idx_brand_aliases_lang_prefix ON brand_aliases (language, normalized_alias text_pattern_ops);
    CREATE INDEX IF NOT EXISTS idx_brand_aliases_norm_trgm ON brand_aliases USING GIN (normalized_alias gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_products_catalog_filter ON products (_status, sport_type, product_type, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_products_price_minor ON products (price_minor);
    CREATE INDEX IF NOT EXISTS idx_orders_customer_created ON orders (customer_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_status_fulfillment ON orders (status, fulfillment_status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_inv_res_active_target_expiry ON inventory_reservations (product_id, variant_id, expires_at) WHERE status = 'active';
    CREATE INDEX IF NOT EXISTS idx_inv_res_order_status ON inventory_reservations (order_id, status);
    CREATE INDEX IF NOT EXISTS idx_payment_attempts_status_expiry ON payment_attempts (status, expires_at);
    CREATE INDEX IF NOT EXISTS idx_integration_events_worker ON integration_events (provider, status, locked_until);
    CREATE INDEX IF NOT EXISTS idx_integration_events_retention ON integration_events (retention_expires_at);
    ALTER TABLE outbox_events ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ NULL;
    CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox_events (status, next_attempt_at, locked_until) WHERE status IN ('pending', 'failed', 'processing');
    CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_created ON audit_logs (entity, entity_id, created_at DESC);
  `);

  await db.execute(sql`
    CREATE OR REPLACE FUNCTION prevent_ledger_mutation() RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Table % is append-only; UPDATE and DELETE are forbidden. Post a reversal row instead.', TG_TABLE_NAME;
    END;
    $$;
    DROP TRIGGER IF EXISTS trg_payment_transactions_immutable ON payment_transactions;
    CREATE TRIGGER trg_payment_transactions_immutable BEFORE UPDATE OR DELETE ON payment_transactions FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();
    DROP TRIGGER IF EXISTS trg_inventory_movements_immutable ON inventory_movements;
    CREATE TRIGGER trg_inventory_movements_immutable BEFORE UPDATE OR DELETE ON inventory_movements FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

    CREATE OR REPLACE FUNCTION enforce_variant_consistency() RETURNS TRIGGER LANGUAGE plpgsql AS $$
    DECLARE parent_uses_variants BOOLEAN;
    BEGIN
      SELECT COALESCE(enable_variants, false) INTO parent_uses_variants FROM products WHERE id = NEW.product_id;
      IF parent_uses_variants IS NULL THEN RAISE EXCEPTION 'Referenced product % does not exist', NEW.product_id; END IF;
      IF parent_uses_variants AND NEW.variant_id IS NULL THEN RAISE EXCEPTION 'Product % has enable_variants=true; variant_id MUST NOT be NULL in %', NEW.product_id, TG_TABLE_NAME; END IF;
      IF (NOT parent_uses_variants) AND NEW.variant_id IS NOT NULL THEN RAISE EXCEPTION 'Product % has enable_variants=false; variant_id MUST be NULL in %', NEW.product_id, TG_TABLE_NAME; END IF;
      RETURN NEW;
    END;
    $$;
    DROP TRIGGER IF EXISTS trg_orders_items_variant_consistency ON orders_items;
    CREATE TRIGGER trg_orders_items_variant_consistency BEFORE INSERT OR UPDATE ON orders_items FOR EACH ROW EXECUTE FUNCTION enforce_variant_consistency();
    DROP TRIGGER IF EXISTS trg_inv_res_variant_consistency ON inventory_reservations;
    CREATE TRIGGER trg_inv_res_variant_consistency BEFORE INSERT OR UPDATE ON inventory_reservations FOR EACH ROW EXECUTE FUNCTION enforce_variant_consistency();
    DROP TRIGGER IF EXISTS trg_inv_mov_variant_consistency ON inventory_movements;
    CREATE TRIGGER trg_inv_mov_variant_consistency BEFORE INSERT ON inventory_movements FOR EACH ROW EXECUTE FUNCTION enforce_variant_consistency();
    DROP TRIGGER IF EXISTS trg_return_items_variant_consistency ON return_requests_items;
    CREATE TRIGGER trg_return_items_variant_consistency BEFORE INSERT OR UPDATE ON return_requests_items FOR EACH ROW EXECUTE FUNCTION enforce_variant_consistency();

    CREATE OR REPLACE FUNCTION enforce_variant_parent_enabled() RETURNS TRIGGER LANGUAGE plpgsql AS $$
    DECLARE parent_uses_variants BOOLEAN;
    BEGIN
      SELECT COALESCE(enable_variants, false) INTO parent_uses_variants FROM products WHERE id = NEW.product_id;
      IF NOT COALESCE(parent_uses_variants, false) THEN RAISE EXCEPTION 'Cannot attach variant to product % because enable_variants is false', NEW.product_id; END IF;
      RETURN NEW;
    END;
    $$;
    DROP TRIGGER IF EXISTS trg_variants_parent_enabled ON variants;
    CREATE TRIGGER trg_variants_parent_enabled BEFORE INSERT OR UPDATE OF product_id ON variants FOR EACH ROW EXECUTE FUNCTION enforce_variant_parent_enabled();

    CREATE OR REPLACE FUNCTION enforce_cod_settlement_cap() RETURNS TRIGGER LANGUAGE plpgsql AS $$
    DECLARE v_collected BIGINT; v_settled BIGINT;
    BEGIN
      IF TG_OP = 'UPDATE' OR TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'settlement_batches_shipments rows are immutable after settlement; post a reversal adjustment instead.';
      END IF;
      SELECT cod_collected_minor, cod_settled_minor INTO v_collected, v_settled FROM shipments WHERE id = NEW.shipment_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Shipment % not found for COD settlement', NEW.shipment_id; END IF;
      IF v_collected IS NULL OR v_collected <= 0 THEN RAISE EXCEPTION 'Shipment % has no collected COD amount to settle', NEW.shipment_id; END IF;
      IF (v_settled + NEW.settled_amount_minor) > v_collected THEN RAISE EXCEPTION 'COD settlement overflow for shipment %', NEW.shipment_id; END IF;
      UPDATE shipments SET cod_settled_minor = cod_settled_minor + NEW.settled_amount_minor WHERE id = NEW.shipment_id;
      RETURN NEW;
    END;
    $$;
    DROP TRIGGER IF EXISTS trg_settlement_batch_shipments_cap ON settlement_batches_shipments;
    CREATE TRIGGER trg_settlement_batch_shipments_cap BEFORE INSERT OR UPDATE OR DELETE ON settlement_batches_shipments FOR EACH ROW EXECUTE FUNCTION enforce_cod_settlement_cap();
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TRIGGER IF EXISTS trg_settlement_batch_shipments_cap ON settlement_batches_shipments;
    DROP TRIGGER IF EXISTS trg_variants_parent_enabled ON variants;
    DROP TRIGGER IF EXISTS trg_return_items_variant_consistency ON return_requests_items;
    DROP TRIGGER IF EXISTS trg_inv_mov_variant_consistency ON inventory_movements;
    DROP TRIGGER IF EXISTS trg_inv_res_variant_consistency ON inventory_reservations;
    DROP TRIGGER IF EXISTS trg_orders_items_variant_consistency ON orders_items;
    DROP TRIGGER IF EXISTS trg_inventory_movements_immutable ON inventory_movements;
    DROP TRIGGER IF EXISTS trg_payment_transactions_immutable ON payment_transactions;
    DROP FUNCTION IF EXISTS enforce_cod_settlement_cap();
    DROP FUNCTION IF EXISTS enforce_variant_parent_enabled();
    DROP FUNCTION IF EXISTS enforce_variant_consistency();
    DROP FUNCTION IF EXISTS prevent_ledger_mutation();
    DROP TABLE IF EXISTS product_search_documents;
    DROP FUNCTION IF EXISTS normalize_arabic_alt(TEXT);
    DROP FUNCTION IF EXISTS normalize_arabic_base(TEXT);
    DROP INDEX IF EXISTS idx_audit_logs_entity_created;
    DROP INDEX IF EXISTS idx_outbox_pending;
    DROP INDEX IF EXISTS idx_integration_events_retention;
    DROP INDEX IF EXISTS idx_integration_events_worker;
    DROP INDEX IF EXISTS idx_payment_attempts_status_expiry;
    DROP INDEX IF EXISTS idx_inv_res_order_status;
    DROP INDEX IF EXISTS idx_inv_res_active_target_expiry;
    DROP INDEX IF EXISTS idx_orders_status_fulfillment;
    DROP INDEX IF EXISTS idx_orders_customer_created;
    DROP INDEX IF EXISTS idx_products_price_minor;
    DROP INDEX IF EXISTS idx_products_catalog_filter;
    DROP INDEX IF EXISTS idx_brand_aliases_norm_trgm;
    DROP INDEX IF EXISTS idx_brand_aliases_lang_prefix;
    DROP INDEX IF EXISTS uq_products_gallery_one_primary;
    DROP INDEX IF EXISTS uq_reviews_product_author_email;
    DROP INDEX IF EXISTS uq_brand_aliases_brand_norm;
    DROP INDEX IF EXISTS uq_integration_events_provider_dedup;
    DROP INDEX IF EXISTS uq_refund_attempts_provider_refund_id;
    DROP INDEX IF EXISTS uq_refund_attempts_one_active_per_refund;
    DROP INDEX IF EXISTS uq_payment_attempts_one_active_per_order;

    ALTER TABLE settlement_batches_shipments DROP CONSTRAINT IF EXISTS uq_settlement_batch_shipment, DROP CONSTRAINT IF EXISTS chk_settlement_amount;
    ALTER TABLE carts DROP CONSTRAINT IF EXISTS chk_carts_owner_or_guest;
    ALTER TABLE return_requests_items DROP CONSTRAINT IF EXISTS chk_return_items_qty, DROP CONSTRAINT IF EXISTS fk_return_items_variant_product;
    ALTER TABLE inventory_movements DROP CONSTRAINT IF EXISTS fk_inv_mov_variant_product;
    ALTER TABLE inventory_reservations DROP CONSTRAINT IF EXISTS chk_inv_res_qty, DROP CONSTRAINT IF EXISTS fk_inv_res_variant_product;
    ALTER TABLE orders_items DROP CONSTRAINT IF EXISTS chk_orders_items_qty_prices, DROP CONSTRAINT IF EXISTS fk_orders_items_variant_product;
    ALTER TABLE orders DROP CONSTRAINT IF EXISTS chk_orders_owner_or_guest, DROP CONSTRAINT IF EXISTS chk_orders_totals;
    ALTER TABLE instapay_proofs DROP CONSTRAINT IF EXISTS chk_instapay_amount, DROP CONSTRAINT IF EXISTS chk_instapay_verified_fields, DROP CONSTRAINT IF EXISTS fk_instapay_payment_order;
    ALTER TABLE payment_transactions
      DROP CONSTRAINT IF EXISTS chk_payment_tx_amount,
      DROP CONSTRAINT IF EXISTS chk_payment_tx_cod_collected,
      DROP CONSTRAINT IF EXISTS chk_payment_tx_cod_settled,
      DROP CONSTRAINT IF EXISTS chk_payment_tx_refund_settled,
      DROP CONSTRAINT IF EXISTS chk_payment_tx_reversal,
      DROP CONSTRAINT IF EXISTS fk_payment_tx_payment_order,
      DROP CONSTRAINT IF EXISTS fk_payment_tx_attempt_payment,
      DROP CONSTRAINT IF EXISTS fk_payment_tx_prov_tx_payment,
      DROP CONSTRAINT IF EXISTS fk_payment_tx_refund_payment,
      DROP CONSTRAINT IF EXISTS fk_payment_tx_refund_att_refund,
      DROP CONSTRAINT IF EXISTS fk_payment_tx_shipment_order;
    ALTER TABLE shipments DROP CONSTRAINT IF EXISTS uq_shipments_id_order, DROP CONSTRAINT IF EXISTS chk_shipments_cod_bounds;
    ALTER TABLE refund_attempts
      DROP CONSTRAINT IF EXISTS uq_refund_attempts_id_refund,
      DROP CONSTRAINT IF EXISTS uq_refund_attempts_refund_num,
      DROP CONSTRAINT IF EXISTS chk_refund_attempts_amount,
      DROP CONSTRAINT IF EXISTS fk_refund_attempts_refund_payment,
      DROP CONSTRAINT IF EXISTS fk_refund_attempts_prov_tx_payment;
    ALTER TABLE refunds
      DROP CONSTRAINT IF EXISTS uq_refunds_id_payment,
      DROP CONSTRAINT IF EXISTS chk_refunds_amount,
      DROP CONSTRAINT IF EXISTS fk_refunds_payment_order,
      DROP CONSTRAINT IF EXISTS fk_refunds_return_order;
    ALTER TABLE return_requests DROP CONSTRAINT IF EXISTS uq_return_requests_id_order;
    ALTER TABLE provider_transactions
      DROP CONSTRAINT IF EXISTS uq_provider_tx_id_payment,
      DROP CONSTRAINT IF EXISTS uq_provider_tx_provider_ext,
      DROP CONSTRAINT IF EXISTS chk_provider_tx_totals,
      DROP CONSTRAINT IF EXISTS fk_provider_tx_payment_order,
      DROP CONSTRAINT IF EXISTS fk_provider_tx_attempt_payment;
    ALTER TABLE payment_attempts
      DROP CONSTRAINT IF EXISTS uq_payment_attempts_id_payment,
      DROP CONSTRAINT IF EXISTS uq_payment_attempts_order_num,
      DROP CONSTRAINT IF EXISTS chk_payment_attempts_amount,
      DROP CONSTRAINT IF EXISTS fk_payment_attempts_payment_order;
    ALTER TABLE payments DROP CONSTRAINT IF EXISTS uq_payments_id_order, DROP CONSTRAINT IF EXISTS chk_payments_totals;
    ALTER TABLE variants
      DROP CONSTRAINT IF EXISTS uq_variants_id_product,
      DROP CONSTRAINT IF EXISTS chk_variants_quad_stock,
      DROP CONSTRAINT IF EXISTS chk_variants_prices,
      DROP COLUMN IF EXISTS available;
    ALTER TABLE products
      DROP CONSTRAINT IF EXISTS chk_products_quad_stock,
      DROP CONSTRAINT IF EXISTS chk_products_zero_parent_when_variants,
      DROP CONSTRAINT IF EXISTS chk_products_prices,
      DROP CONSTRAINT IF EXISTS chk_products_used_grade,
      DROP COLUMN IF EXISTS available;
    ALTER TABLE media3d DROP CONSTRAINT IF EXISTS chk_media3d_max_size;
    ALTER TABLE private_sell_request_media DROP CONSTRAINT IF EXISTS chk_private_sell_media_size;
    ALTER TABLE outbox_events DROP COLUMN IF EXISTS locked_until;
  `);
}
