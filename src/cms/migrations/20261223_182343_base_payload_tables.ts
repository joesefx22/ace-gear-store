import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."_locales" AS ENUM('ar', 'en');
  CREATE TYPE "public"."enum_brand_aliases_language" AS ENUM('ar', 'en');
  CREATE TYPE "public"."enum_categories_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__categories_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__categories_v_published_locale" AS ENUM('ar', 'en');
  CREATE TYPE "public"."enum_media_assets_visibility" AS ENUM('public');
  CREATE TYPE "public"."enum_shipments_provider" AS ENUM('manual', 'jt', 'bosta');
  CREATE TYPE "public"."enum_shipments_status" AS ENUM('pending', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'returned', 'cancelled');
  CREATE TYPE "public"."enum_settlement_batches_provider" AS ENUM('manual', 'jt', 'bosta');
  CREATE TYPE "public"."enum_sell_requests_sport_type" AS ENUM('padel', 'tennis', 'shoes', 'general');
  CREATE TYPE "public"."enum_sell_requests_product_type" AS ENUM('racket', 'shoes', 'bag', 'balls', 'grip', 'accessory');
  CREATE TYPE "public"."enum_sell_requests_condition" AS ENUM('new', 'used');
  CREATE TYPE "public"."enum_sell_requests_condition_grade" AS ENUM('like_new', 'excellent', 'good', 'fair');
  CREATE TYPE "public"."enum_sell_requests_currency" AS ENUM('EGP');
  CREATE TYPE "public"."enum_sell_requests_status" AS ENUM('submitted', 'under_review', 'offer_sent', 'accepted', 'item_received', 'inspected', 'ownership_transferred', 'payout_pending', 'completed', 'rejected', 'cancelled');
  CREATE TYPE "public"."enum_return_requests_items_inspection_outcome" AS ENUM('restockable', 'damaged', 'regrade');
  CREATE TYPE "public"."enum_return_requests_status" AS ENUM('requested', 'approved', 'rejected', 'item_received', 'inspected', 'closed');
  CREATE TYPE "public"."enum_users_roles" AS ENUM('admin', 'customer');
  CREATE TYPE "public"."enum_payments_method" AS ENUM('cod', 'instapay', 'paymob');
  CREATE TYPE "public"."enum_payments_status" AS ENUM('unpaid', 'pending', 'paid', 'partially_refunded', 'refunded', 'failed');
  CREATE TYPE "public"."enum_payments_currency" AS ENUM('EGP');
  CREATE TYPE "public"."enum_payment_attempts_currency" AS ENUM('EGP');
  CREATE TYPE "public"."enum_payment_attempts_status" AS ENUM('initiating', 'awaiting_gateway', 'ambiguous_timeout', 'paid', 'failed', 'expired');
  CREATE TYPE "public"."enum_provider_transactions_provider" AS ENUM('paymob');
  CREATE TYPE "public"."enum_provider_transactions_currency" AS ENUM('EGP');
  CREATE TYPE "public"."enum_provider_transactions_status" AS ENUM('authorized', 'captured', 'partially_refunded', 'refunded', 'voided', 'failed');
  CREATE TYPE "public"."enum_payment_transactions_provider" AS ENUM('paymob', 'instapay', 'cod_manual', 'cod_courier');
  CREATE TYPE "public"."enum_payment_transactions_transaction_type" AS ENUM('gateway_capture', 'instapay_verified', 'cod_collected', 'cod_settled', 'refund_settled', 'reversal', 'adjustment');
  CREATE TYPE "public"."enum_payment_transactions_currency" AS ENUM('EGP');
  CREATE TYPE "public"."enum_refunds_reason" AS ENUM('return', 'late_payment_oversold', 'duplicate_payment', 'cancelled_order', 'admin');
  CREATE TYPE "public"."enum_refunds_status" AS ENUM('requested', 'processing', 'succeeded', 'failed', 'cancelled');
  CREATE TYPE "public"."enum_refund_attempts_status" AS ENUM('initiating', 'awaiting_gateway', 'ambiguous_timeout', 'succeeded', 'failed');
  CREATE TYPE "public"."enum_instapay_proofs_status" AS ENUM('awaiting_proof', 'awaiting_verification', 'verified', 'rejected');
  CREATE TYPE "public"."enum_inventory_reservations_status" AS ENUM('active', 'released', 'expired', 'converted');
  CREATE TYPE "public"."enum_inventory_movements_type" AS ENUM('arrival', 'c2b_intake', 'quarantine_pass', 'reserve', 'release', 'expire', 'sale', 'return_intake', 'write_off', 'adjustment');
  CREATE TYPE "public"."enum_integration_events_status" AS ENUM('received', 'processing', 'processed', 'failed');
  CREATE TYPE "public"."enum_outbox_events_status" AS ENUM('pending', 'processing', 'dispatched', 'failed');
  CREATE TYPE "public"."enum_addresses_country" AS ENUM('EG', 'US', 'GB', 'CA', 'AU', 'AT', 'BE', 'BR', 'BG', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HK', 'HU', 'IN', 'IE', 'IT', 'JP', 'LV', 'LT', 'LU', 'MY', 'MT', 'MX', 'NL', 'NZ', 'NO', 'PL', 'PT', 'RO', 'SG', 'SK', 'SI', 'ES', 'SE', 'CH');
  CREATE TYPE "public"."enum_variants_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__variants_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__variants_v_published_locale" AS ENUM('ar', 'en');
  CREATE TYPE "public"."enum_products_sport_type" AS ENUM('padel', 'tennis', 'shoes', 'general');
  CREATE TYPE "public"."enum_products_product_type" AS ENUM('racket', 'shoes', 'bag', 'balls', 'grip', 'accessory');
  CREATE TYPE "public"."enum_products_condition" AS ENUM('new', 'used');
  CREATE TYPE "public"."enum_products_condition_grade" AS ENUM('like_new', 'excellent', 'good', 'fair');
  CREATE TYPE "public"."enum_products_specs_balance" AS ENUM('head_light', 'balanced', 'head_heavy');
  CREATE TYPE "public"."enum_products_specs_shape" AS ENUM('round', 'teardrop', 'diamond');
  CREATE TYPE "public"."enum_products_specs_surface" AS ENUM('carbon_18k', 'carbon_12k', 'carbon_3k', 'fiberglass', 'hybrid');
  CREATE TYPE "public"."enum_products_specs_core" AS ENUM('soft', 'medium', 'hard');
  CREATE TYPE "public"."enum_products_specs_court_type" AS ENUM('padel_turf', 'clay', 'hard', 'all_court');
  CREATE TYPE "public"."enum_products_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__products_v_version_sport_type" AS ENUM('padel', 'tennis', 'shoes', 'general');
  CREATE TYPE "public"."enum__products_v_version_product_type" AS ENUM('racket', 'shoes', 'bag', 'balls', 'grip', 'accessory');
  CREATE TYPE "public"."enum__products_v_version_condition" AS ENUM('new', 'used');
  CREATE TYPE "public"."enum__products_v_version_condition_grade" AS ENUM('like_new', 'excellent', 'good', 'fair');
  CREATE TYPE "public"."enum__products_v_version_specs_balance" AS ENUM('head_light', 'balanced', 'head_heavy');
  CREATE TYPE "public"."enum__products_v_version_specs_shape" AS ENUM('round', 'teardrop', 'diamond');
  CREATE TYPE "public"."enum__products_v_version_specs_surface" AS ENUM('carbon_18k', 'carbon_12k', 'carbon_3k', 'fiberglass', 'hybrid');
  CREATE TYPE "public"."enum__products_v_version_specs_core" AS ENUM('soft', 'medium', 'hard');
  CREATE TYPE "public"."enum__products_v_version_specs_court_type" AS ENUM('padel_turf', 'clay', 'hard', 'all_court');
  CREATE TYPE "public"."enum__products_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__products_v_published_locale" AS ENUM('ar', 'en');
  CREATE TYPE "public"."enum_carts_currency" AS ENUM('USD');
  CREATE TYPE "public"."enum_orders_status" AS ENUM('pending_confirmation', 'confirmed', 'cancelled', 'exception');
  CREATE TYPE "public"."enum_orders_cancellation_reason" AS ENUM('reservation_expired', 'customer_cancelled', 'admin_cancelled', 'payment_failed');
  CREATE TYPE "public"."enum_orders_fulfillment_status" AS ENUM('unfulfilled', 'preparing', 'ready', 'shipped', 'delivered', 'failed');
  CREATE TYPE "public"."enum_orders_payment_method" AS ENUM('cod', 'instapay', 'paymob');
  CREATE TYPE "public"."enum_orders_locale_at_order" AS ENUM('ar', 'en');
  CREATE TABLE "brands" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"canonical_name" varchar NOT NULL,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"logo_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "brands_locales" (
  	"display_name" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "brand_aliases" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"brand_id" integer NOT NULL,
  	"alias" varchar NOT NULL,
  	"normalized_alias" varchar NOT NULL,
  	"language" "enum_brand_aliases_language" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "categories_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "categories_faqs_locales" (
  	"question" varchar,
  	"answer" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"position" numeric DEFAULT 0,
  	"cover_image_id" integer,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_categories_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "categories_locales" (
  	"title" varchar,
  	"description" jsonb,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_categories_v_version_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_categories_v_version_faqs_locales" (
  	"question" varchar,
  	"answer" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_categories_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_parent_id" integer,
  	"version_position" numeric DEFAULT 0,
  	"version_cover_image_id" integer,
  	"version_generate_slug" boolean DEFAULT true,
  	"version_slug" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__categories_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__categories_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_categories_v_locales" (
  	"version_title" varchar,
  	"version_description" jsonb,
  	"version_seo_title" varchar,
  	"version_seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "media_assets" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"visibility" "enum_media_assets_visibility" DEFAULT 'public' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "media_assets_locales" (
  	"alt" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "media3d" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "media3d_locales" (
  	"alt" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "reviews" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"author_user_id" integer,
  	"author_name" varchar NOT NULL,
  	"author_email" varchar NOT NULL,
  	"title" varchar NOT NULL,
  	"body" varchar NOT NULL,
  	"rating" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "shipments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order_id" integer NOT NULL,
  	"provider" "enum_shipments_provider" DEFAULT 'manual' NOT NULL,
  	"tracking_number" varchar,
  	"provider_reference" varchar,
  	"label_url" varchar,
  	"status" "enum_shipments_status" DEFAULT 'pending' NOT NULL,
  	"cod_expected_minor" numeric,
  	"cod_collected_minor" numeric,
  	"cod_settled_minor" numeric DEFAULT 0 NOT NULL,
  	"cod_collected_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "settlement_batches_shipments" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"shipment_id" integer NOT NULL,
  	"settled_amount_minor" numeric NOT NULL
  );
  
  CREATE TABLE "settlement_batches" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"provider" "enum_settlement_batches_provider" NOT NULL,
  	"batch_reference" varchar NOT NULL,
  	"expected_total_minor" numeric NOT NULL,
  	"received_total_minor" numeric NOT NULL,
  	"bank_statement_ref" varchar NOT NULL,
  	"settled_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "sell_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"customer_id" integer NOT NULL,
  	"title" varchar NOT NULL,
  	"brand_id" integer,
  	"custom_brand_text" varchar,
  	"sport_type" "enum_sell_requests_sport_type" NOT NULL,
  	"product_type" "enum_sell_requests_product_type" NOT NULL,
  	"condition" "enum_sell_requests_condition" NOT NULL,
  	"condition_grade" "enum_sell_requests_condition_grade",
  	"phone" varchar NOT NULL,
  	"description" varchar NOT NULL,
  	"asking_price_minor" numeric NOT NULL,
  	"offered_price_minor" numeric,
  	"accepted_price_minor" numeric,
  	"currency" "enum_sell_requests_currency" DEFAULT 'EGP' NOT NULL,
  	"status" "enum_sell_requests_status" DEFAULT 'submitted' NOT NULL,
  	"ownership_accepted" boolean DEFAULT false NOT NULL,
  	"ownership_accepted_at" timestamp(3) with time zone,
  	"inspection_notes" varchar,
  	"payout_reference" varchar,
  	"payout_idempotency_key" varchar,
  	"paid_out_at" timestamp(3) with time zone,
  	"admin_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "private_sell_request_media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"sell_request_id" integer,
  	"owner_user_id" integer NOT NULL,
  	"private_storage_key" varchar NOT NULL,
  	"mime_type" varchar NOT NULL,
  	"size_bytes" numeric NOT NULL,
  	"sha256" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "return_requests_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"order_item_id" varchar NOT NULL,
  	"product_id" integer NOT NULL,
  	"variant_id" integer,
  	"quantity" numeric NOT NULL,
  	"inspection_outcome" "enum_return_requests_items_inspection_outcome",
  	"inspection_notes" varchar
  );
  
  CREATE TABLE "return_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"customer_id" integer NOT NULL,
  	"order_id" integer NOT NULL,
  	"status" "enum_return_requests_status" DEFAULT 'requested' NOT NULL,
  	"reason" varchar NOT NULL,
  	"admin_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "users_roles" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_users_roles",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "payments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order_id" integer NOT NULL,
  	"method" "enum_payments_method" NOT NULL,
  	"status" "enum_payments_status" DEFAULT 'unpaid' NOT NULL,
  	"expected_amount_minor" numeric NOT NULL,
  	"captured_amount_minor" numeric DEFAULT 0 NOT NULL,
  	"refunded_amount_minor" numeric DEFAULT 0 NOT NULL,
  	"currency" "enum_payments_currency" DEFAULT 'EGP' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payment_attempts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"uid" varchar NOT NULL,
  	"payment_id" integer NOT NULL,
  	"order_id" integer NOT NULL,
  	"attempt_number" numeric NOT NULL,
  	"internal_reference" varchar NOT NULL,
  	"paymob_intention_id" varchar,
  	"paymob_order_id" varchar,
  	"amount_minor" numeric NOT NULL,
  	"currency" "enum_payment_attempts_currency" DEFAULT 'EGP' NOT NULL,
  	"status" "enum_payment_attempts_status" DEFAULT 'initiating' NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "provider_transactions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"uid" varchar NOT NULL,
  	"payment_id" integer NOT NULL,
  	"order_id" integer NOT NULL,
  	"attempt_id" integer,
  	"provider" "enum_provider_transactions_provider" DEFAULT 'paymob' NOT NULL,
  	"provider_transaction_id" varchar NOT NULL,
  	"last_reported_captured_minor" numeric DEFAULT 0 NOT NULL,
  	"last_reported_refunded_minor" numeric DEFAULT 0 NOT NULL,
  	"currency" "enum_provider_transactions_currency" DEFAULT 'EGP' NOT NULL,
  	"status" "enum_provider_transactions_status" DEFAULT 'authorized' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payment_transactions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"uid" varchar NOT NULL,
  	"payment_id" integer NOT NULL,
  	"order_id" integer NOT NULL,
  	"attempt_id" integer,
  	"provider_transaction_record_id" integer,
  	"refund_id" integer,
  	"refund_attempt_id" integer,
  	"shipment_id" integer,
  	"settlement_batch_id" integer,
  	"reversal_of_id" integer,
  	"provider" "enum_payment_transactions_provider" NOT NULL,
  	"transaction_type" "enum_payment_transactions_transaction_type" NOT NULL,
  	"is_late_provider_event" boolean DEFAULT false NOT NULL,
  	"amount_minor" numeric NOT NULL,
  	"currency" "enum_payment_transactions_currency" DEFAULT 'EGP' NOT NULL,
  	"provider_reference" varchar,
  	"idempotency_key" varchar NOT NULL,
  	"occurred_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "refunds" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"payment_id" integer NOT NULL,
  	"order_id" integer NOT NULL,
  	"customer_id" integer,
  	"return_request_id" integer,
  	"amount_minor" numeric NOT NULL,
  	"reason" "enum_refunds_reason" NOT NULL,
  	"status" "enum_refunds_status" DEFAULT 'requested' NOT NULL,
  	"created_by_id" integer,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "refund_attempts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"uid" varchar NOT NULL,
  	"refund_id" integer NOT NULL,
  	"payment_id" integer NOT NULL,
  	"provider_transaction_record_id" integer,
  	"attempt_number" numeric NOT NULL,
  	"internal_reference" varchar NOT NULL,
  	"provider_refund_id" varchar,
  	"amount_minor" numeric NOT NULL,
  	"status" "enum_refund_attempts_status" DEFAULT 'initiating' NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "instapay_proofs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"payment_id" integer NOT NULL,
  	"order_id" integer NOT NULL,
  	"customer_id" integer,
  	"private_storage_key" varchar NOT NULL,
  	"transfer_reference" varchar NOT NULL,
  	"sender_handle" varchar,
  	"claimed_amount_minor" numeric NOT NULL,
  	"status" "enum_instapay_proofs_status" DEFAULT 'awaiting_verification' NOT NULL,
  	"bank_statement_ref" varchar,
  	"rejection_reason" varchar,
  	"verified_by_id" integer,
  	"verified_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "inventory_reservations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order_id" integer NOT NULL,
  	"product_id" integer NOT NULL,
  	"variant_id" integer,
  	"quantity" numeric NOT NULL,
  	"status" "enum_inventory_reservations_status" DEFAULT 'active' NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"released_at" timestamp(3) with time zone,
  	"expired_at" timestamp(3) with time zone,
  	"converted_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "inventory_movements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"variant_id" integer,
  	"type" "enum_inventory_movements_type" NOT NULL,
  	"delta_on_hand" numeric DEFAULT 0 NOT NULL,
  	"delta_reserved" numeric DEFAULT 0 NOT NULL,
  	"delta_quarantined" numeric DEFAULT 0 NOT NULL,
  	"idempotency_key" varchar NOT NULL,
  	"reference_type" varchar NOT NULL,
  	"reference_id" varchar NOT NULL,
  	"reason" varchar,
  	"reversal_of_id" integer,
  	"created_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "integration_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"provider" varchar NOT NULL,
  	"dedup_key" varchar NOT NULL,
  	"event_type" varchar NOT NULL,
  	"status" "enum_integration_events_status" DEFAULT 'received' NOT NULL,
  	"payload_sha256" varchar NOT NULL,
  	"redacted_payload" jsonb NOT NULL,
  	"attempt_count" numeric DEFAULT 0 NOT NULL,
  	"locked_until" timestamp(3) with time zone,
  	"last_error" varchar,
  	"processed_at" timestamp(3) with time zone,
  	"retention_expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "outbox_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"uid" varchar NOT NULL,
  	"topic" varchar NOT NULL,
  	"payload" jsonb NOT NULL,
  	"status" "enum_outbox_events_status" DEFAULT 'pending' NOT NULL,
  	"retry_count" numeric DEFAULT 0 NOT NULL,
  	"next_attempt_at" timestamp(3) with time zone NOT NULL,
  	"locked_until" timestamp(3) with time zone,
  	"dispatched_at" timestamp(3) with time zone,
  	"last_error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "audit_logs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"actor_id" integer,
  	"actor_email" varchar,
  	"action" varchar NOT NULL,
  	"entity" varchar NOT NULL,
  	"entity_id" varchar NOT NULL,
  	"before_redacted" jsonb,
  	"after_redacted" jsonb,
  	"request_id" varchar,
  	"ip" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "addresses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"customer_id" integer,
  	"title" varchar,
  	"first_name" varchar,
  	"last_name" varchar,
  	"company" varchar,
  	"address_line1" varchar,
  	"address_line2" varchar,
  	"city" varchar,
  	"state" varchar,
  	"postal_code" varchar,
  	"country" "enum_addresses_country" DEFAULT 'EG' NOT NULL,
  	"phone" varchar,
  	"governorate" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "variants" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"product_id" integer,
  	"sku" varchar,
  	"price_minor" numeric,
  	"original_price_minor" numeric,
  	"cost_price_minor" numeric,
  	"on_hand" numeric DEFAULT 0,
  	"reserved" numeric DEFAULT 0,
  	"quarantined" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone,
  	"_status" "enum_variants_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "variants_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"variant_options_id" integer
  );
  
  CREATE TABLE "_variants_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_product_id" integer,
  	"version_sku" varchar,
  	"version_price_minor" numeric,
  	"version_original_price_minor" numeric,
  	"version_cost_price_minor" numeric,
  	"version_on_hand" numeric DEFAULT 0,
  	"version_reserved" numeric DEFAULT 0,
  	"version_quarantined" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"version__status" "enum__variants_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__variants_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_variants_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"variant_options_id" integer
  );
  
  CREATE TABLE "variant_types" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "variant_options" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_variantoptions_options_order" varchar,
  	"variant_type_id" integer NOT NULL,
  	"label" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "products_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"is_primary" boolean DEFAULT false
  );
  
  CREATE TABLE "products_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "products_faqs_locales" (
  	"question" varchar,
  	"answer" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "products" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar,
  	"brand_id" integer,
  	"sport_type" "enum_products_sport_type",
  	"product_type" "enum_products_product_type",
  	"condition" "enum_products_condition" DEFAULT 'new',
  	"condition_grade" "enum_products_condition_grade",
  	"enable_variants" boolean,
  	"price_minor" numeric,
  	"original_price_minor" numeric,
  	"cost_price_minor" numeric,
  	"on_hand" numeric DEFAULT 0,
  	"reserved" numeric DEFAULT 0,
  	"quarantined" numeric DEFAULT 0,
  	"primary_image_id" integer,
  	"specs_weight_grams" numeric,
  	"specs_balance" "enum_products_specs_balance",
  	"specs_shape" "enum_products_specs_shape",
  	"specs_surface" "enum_products_specs_surface",
  	"specs_core" "enum_products_specs_core",
  	"specs_thickness_mm" numeric,
  	"specs_head_size_cm2" numeric,
  	"specs_length_cm" numeric,
  	"specs_string_pattern" varchar,
  	"specs_court_type" "enum_products_specs_court_type",
  	"glb_model_id" integer,
  	"source_sell_request_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone,
  	"_status" "enum_products_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "products_locales" (
  	"title" varchar,
  	"condition_notes" varchar,
  	"description" jsonb,
  	"specs_notes" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "products_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"categories_id" integer,
  	"variant_types_id" integer,
  	"products_id" integer
  );
  
  CREATE TABLE "_products_v_version_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"is_primary" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_faqs_locales" (
  	"question" varchar,
  	"answer" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_products_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_generate_slug" boolean DEFAULT true,
  	"version_slug" varchar,
  	"version_brand_id" integer,
  	"version_sport_type" "enum__products_v_version_sport_type",
  	"version_product_type" "enum__products_v_version_product_type",
  	"version_condition" "enum__products_v_version_condition" DEFAULT 'new',
  	"version_condition_grade" "enum__products_v_version_condition_grade",
  	"version_enable_variants" boolean,
  	"version_price_minor" numeric,
  	"version_original_price_minor" numeric,
  	"version_cost_price_minor" numeric,
  	"version_on_hand" numeric DEFAULT 0,
  	"version_reserved" numeric DEFAULT 0,
  	"version_quarantined" numeric DEFAULT 0,
  	"version_primary_image_id" integer,
  	"version_specs_weight_grams" numeric,
  	"version_specs_balance" "enum__products_v_version_specs_balance",
  	"version_specs_shape" "enum__products_v_version_specs_shape",
  	"version_specs_surface" "enum__products_v_version_specs_surface",
  	"version_specs_core" "enum__products_v_version_specs_core",
  	"version_specs_thickness_mm" numeric,
  	"version_specs_head_size_cm2" numeric,
  	"version_specs_length_cm" numeric,
  	"version_specs_string_pattern" varchar,
  	"version_specs_court_type" "enum__products_v_version_specs_court_type",
  	"version_glb_model_id" integer,
  	"version_source_sell_request_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"version__status" "enum__products_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__products_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_products_v_locales" (
  	"version_title" varchar,
  	"version_condition_notes" varchar,
  	"version_description" jsonb,
  	"version_specs_notes" varchar,
  	"version_seo_title" varchar,
  	"version_seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_products_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"categories_id" integer,
  	"variant_types_id" integer,
  	"products_id" integer
  );
  
  CREATE TABLE "carts_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"product_id" integer,
  	"variant_id" integer,
  	"quantity" numeric DEFAULT 1 NOT NULL
  );
  
  CREATE TABLE "carts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"secret" varchar,
  	"customer_id" integer,
  	"purchased_at" timestamp(3) with time zone,
  	"subtotal" numeric,
  	"currency" "enum_carts_currency" DEFAULT 'USD',
  	"guest_secret_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "orders_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"variant_id" integer,
  	"product_snapshot" jsonb NOT NULL,
  	"quantity" numeric NOT NULL,
  	"unit_price_minor" numeric NOT NULL,
  	"discount_minor" numeric DEFAULT 0 NOT NULL,
  	"line_total_minor" numeric NOT NULL
  );
  
  CREATE TABLE "orders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"customer_id" integer,
  	"guest_access_token_hash" varchar,
  	"guest_access_expires_at" timestamp(3) with time zone,
  	"guest_access_revoked_at" timestamp(3) with time zone,
  	"status" "enum_orders_status" DEFAULT 'pending_confirmation' NOT NULL,
  	"cancellation_reason" "enum_orders_cancellation_reason",
  	"fulfillment_status" "enum_orders_fulfillment_status" DEFAULT 'unfulfilled' NOT NULL,
  	"payment_method" "enum_orders_payment_method" NOT NULL,
  	"locale_at_order" "enum_orders_locale_at_order" DEFAULT 'ar' NOT NULL,
  	"customer_name" varchar NOT NULL,
  	"customer_phone" varchar NOT NULL,
  	"customer_email" varchar,
  	"shipping_address_snapshot" jsonb NOT NULL,
  	"subtotal_minor" numeric NOT NULL,
  	"shipping_fee_minor" numeric DEFAULT 0 NOT NULL,
  	"discount_minor" numeric DEFAULT 0 NOT NULL,
  	"tax_minor" numeric DEFAULT 0 NOT NULL,
  	"total_minor" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"brands_id" integer,
  	"brand_aliases_id" integer,
  	"categories_id" integer,
  	"media_assets_id" integer,
  	"media3d_id" integer,
  	"reviews_id" integer,
  	"shipments_id" integer,
  	"settlement_batches_id" integer,
  	"sell_requests_id" integer,
  	"private_sell_request_media_id" integer,
  	"return_requests_id" integer,
  	"users_id" integer,
  	"payments_id" integer,
  	"payment_attempts_id" integer,
  	"provider_transactions_id" integer,
  	"payment_transactions_id" integer,
  	"refunds_id" integer,
  	"refund_attempts_id" integer,
  	"instapay_proofs_id" integer,
  	"inventory_reservations_id" integer,
  	"inventory_movements_id" integer,
  	"integration_events_id" integer,
  	"outbox_events_id" integer,
  	"audit_logs_id" integer,
  	"addresses_id" integer,
  	"variants_id" integer,
  	"variant_types_id" integer,
  	"variant_options_id" integer,
  	"products_id" integer,
  	"carts_id" integer,
  	"orders_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "site_settings_home_faqs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "site_settings_home_faqs_locales" (
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_governorate_rates" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"fee_minor" numeric NOT NULL,
  	"is_active" boolean DEFAULT true
  );
  
  CREATE TABLE "site_settings_governorate_rates_locales" (
  	"name" varchar NOT NULL,
  	"estimated_days" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"home_image_meta_id" integer NOT NULL,
  	"home_logo_id" integer,
  	"home_hero_image_id" integer,
  	"home_hero3d_model_id" integer,
  	"home_tennis3d_model_id" integer,
  	"home_shoes3d_model_id" integer,
  	"default_shipping_fee_minor" numeric DEFAULT 7500 NOT NULL,
  	"free_shipping_threshold_minor" numeric,
  	"footer_phone" varchar,
  	"footer_email" varchar,
  	"footer_website" varchar,
  	"footer_social_instagram" varchar,
  	"footer_social_facebook" varchar,
  	"footer_social_whatsapp_number" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "site_settings_locales" (
  	"home_title" varchar NOT NULL,
  	"home_tagline" varchar,
  	"home_description" jsonb NOT NULL,
  	"sources_intro" varchar,
  	"custom_order_instructions" varchar,
  	"policies_privacy" jsonb,
  	"policies_terms" jsonb,
  	"policies_returns" jsonb,
  	"footer_title" varchar,
  	"footer_address" varchar,
  	"footer_social_whatsapp_message" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "brands" ADD CONSTRAINT "brands_logo_id_media_assets_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brands_locales" ADD CONSTRAINT "brands_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brand_aliases" ADD CONSTRAINT "brand_aliases_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "categories_faqs" ADD CONSTRAINT "categories_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories_faqs_locales" ADD CONSTRAINT "categories_faqs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."categories_faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "categories" ADD CONSTRAINT "categories_cover_image_id_media_assets_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "categories_locales" ADD CONSTRAINT "categories_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_categories_v_version_faqs" ADD CONSTRAINT "_categories_v_version_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_categories_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_categories_v_version_faqs_locales" ADD CONSTRAINT "_categories_v_version_faqs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_categories_v_version_faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_categories_v" ADD CONSTRAINT "_categories_v_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_categories_v" ADD CONSTRAINT "_categories_v_version_parent_id_categories_id_fk" FOREIGN KEY ("version_parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_categories_v" ADD CONSTRAINT "_categories_v_version_cover_image_id_media_assets_id_fk" FOREIGN KEY ("version_cover_image_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_categories_v_locales" ADD CONSTRAINT "_categories_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_categories_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media_assets_locales" ADD CONSTRAINT "media_assets_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."media_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media3d_locales" ADD CONSTRAINT "media3d_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."media3d"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shipments" ADD CONSTRAINT "shipments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "settlement_batches_shipments" ADD CONSTRAINT "settlement_batches_shipments_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "settlement_batches_shipments" ADD CONSTRAINT "settlement_batches_shipments_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."settlement_batches"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sell_requests" ADD CONSTRAINT "sell_requests_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sell_requests" ADD CONSTRAINT "sell_requests_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "private_sell_request_media" ADD CONSTRAINT "private_sell_request_media_sell_request_id_sell_requests_id_fk" FOREIGN KEY ("sell_request_id") REFERENCES "public"."sell_requests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "private_sell_request_media" ADD CONSTRAINT "private_sell_request_media_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "return_requests_items" ADD CONSTRAINT "return_requests_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "return_requests_items" ADD CONSTRAINT "return_requests_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "return_requests_items" ADD CONSTRAINT "return_requests_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."return_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users_roles" ADD CONSTRAINT "users_roles_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_attempts" ADD CONSTRAINT "payment_attempts_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_attempts" ADD CONSTRAINT "payment_attempts_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "provider_transactions" ADD CONSTRAINT "provider_transactions_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "provider_transactions" ADD CONSTRAINT "provider_transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "provider_transactions" ADD CONSTRAINT "provider_transactions_attempt_id_payment_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."payment_attempts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_attempt_id_payment_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."payment_attempts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_provider_transaction_record_id_provider_transactions_id_fk" FOREIGN KEY ("provider_transaction_record_id") REFERENCES "public"."provider_transactions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_refund_id_refunds_id_fk" FOREIGN KEY ("refund_id") REFERENCES "public"."refunds"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_refund_attempt_id_refund_attempts_id_fk" FOREIGN KEY ("refund_attempt_id") REFERENCES "public"."refund_attempts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_settlement_batch_id_settlement_batches_id_fk" FOREIGN KEY ("settlement_batch_id") REFERENCES "public"."settlement_batches"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_reversal_of_id_payment_transactions_id_fk" FOREIGN KEY ("reversal_of_id") REFERENCES "public"."payment_transactions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_return_request_id_return_requests_id_fk" FOREIGN KEY ("return_request_id") REFERENCES "public"."return_requests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refund_attempts" ADD CONSTRAINT "refund_attempts_refund_id_refunds_id_fk" FOREIGN KEY ("refund_id") REFERENCES "public"."refunds"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refund_attempts" ADD CONSTRAINT "refund_attempts_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refund_attempts" ADD CONSTRAINT "refund_attempts_provider_transaction_record_id_provider_transactions_id_fk" FOREIGN KEY ("provider_transaction_record_id") REFERENCES "public"."provider_transactions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "instapay_proofs" ADD CONSTRAINT "instapay_proofs_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "instapay_proofs" ADD CONSTRAINT "instapay_proofs_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "instapay_proofs" ADD CONSTRAINT "instapay_proofs_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "instapay_proofs" ADD CONSTRAINT "instapay_proofs_verified_by_id_users_id_fk" FOREIGN KEY ("verified_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "inventory_reservations" ADD CONSTRAINT "inventory_reservations_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "inventory_reservations" ADD CONSTRAINT "inventory_reservations_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "inventory_reservations" ADD CONSTRAINT "inventory_reservations_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_reversal_of_id_inventory_movements_id_fk" FOREIGN KEY ("reversal_of_id") REFERENCES "public"."inventory_movements"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "addresses" ADD CONSTRAINT "addresses_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "variants" ADD CONSTRAINT "variants_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "variants_rels" ADD CONSTRAINT "variants_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variants_rels" ADD CONSTRAINT "variants_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v" ADD CONSTRAINT "_variants_v_parent_id_variants_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_variants_v" ADD CONSTRAINT "_variants_v_version_product_id_products_id_fk" FOREIGN KEY ("version_product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_variants_v_rels" ADD CONSTRAINT "_variants_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_variants_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v_rels" ADD CONSTRAINT "_variants_v_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variant_options" ADD CONSTRAINT "variant_options_variant_type_id_variant_types_id_fk" FOREIGN KEY ("variant_type_id") REFERENCES "public"."variant_types"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_gallery" ADD CONSTRAINT "products_gallery_media_id_media_assets_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_gallery" ADD CONSTRAINT "products_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_faqs" ADD CONSTRAINT "products_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_faqs_locales" ADD CONSTRAINT "products_faqs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products_faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_primary_image_id_media_assets_id_fk" FOREIGN KEY ("primary_image_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_glb_model_id_media3d_id_fk" FOREIGN KEY ("glb_model_id") REFERENCES "public"."media3d"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_source_sell_request_id_sell_requests_id_fk" FOREIGN KEY ("source_sell_request_id") REFERENCES "public"."sell_requests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_locales" ADD CONSTRAINT "products_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_variant_types_fk" FOREIGN KEY ("variant_types_id") REFERENCES "public"."variant_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_gallery" ADD CONSTRAINT "_products_v_version_gallery_media_id_media_assets_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_version_gallery" ADD CONSTRAINT "_products_v_version_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_faqs" ADD CONSTRAINT "_products_v_version_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_faqs_locales" ADD CONSTRAINT "_products_v_version_faqs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v_version_faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_parent_id_products_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_version_brand_id_brands_id_fk" FOREIGN KEY ("version_brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_version_primary_image_id_media_assets_id_fk" FOREIGN KEY ("version_primary_image_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_version_glb_model_id_media3d_id_fk" FOREIGN KEY ("version_glb_model_id") REFERENCES "public"."media3d"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_version_source_sell_request_id_sell_requests_id_fk" FOREIGN KEY ("version_source_sell_request_id") REFERENCES "public"."sell_requests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_locales" ADD CONSTRAINT "_products_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_variant_types_fk" FOREIGN KEY ("variant_types_id") REFERENCES "public"."variant_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "carts" ADD CONSTRAINT "carts_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_brands_fk" FOREIGN KEY ("brands_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_brand_aliases_fk" FOREIGN KEY ("brand_aliases_id") REFERENCES "public"."brand_aliases"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_assets_fk" FOREIGN KEY ("media_assets_id") REFERENCES "public"."media_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media3d_fk" FOREIGN KEY ("media3d_id") REFERENCES "public"."media3d"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reviews_fk" FOREIGN KEY ("reviews_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shipments_fk" FOREIGN KEY ("shipments_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_settlement_batches_fk" FOREIGN KEY ("settlement_batches_id") REFERENCES "public"."settlement_batches"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sell_requests_fk" FOREIGN KEY ("sell_requests_id") REFERENCES "public"."sell_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_private_sell_request_media_fk" FOREIGN KEY ("private_sell_request_media_id") REFERENCES "public"."private_sell_request_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_return_requests_fk" FOREIGN KEY ("return_requests_id") REFERENCES "public"."return_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payments_fk" FOREIGN KEY ("payments_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payment_attempts_fk" FOREIGN KEY ("payment_attempts_id") REFERENCES "public"."payment_attempts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_provider_transactions_fk" FOREIGN KEY ("provider_transactions_id") REFERENCES "public"."provider_transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payment_transactions_fk" FOREIGN KEY ("payment_transactions_id") REFERENCES "public"."payment_transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_refunds_fk" FOREIGN KEY ("refunds_id") REFERENCES "public"."refunds"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_refund_attempts_fk" FOREIGN KEY ("refund_attempts_id") REFERENCES "public"."refund_attempts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_instapay_proofs_fk" FOREIGN KEY ("instapay_proofs_id") REFERENCES "public"."instapay_proofs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_inventory_reservations_fk" FOREIGN KEY ("inventory_reservations_id") REFERENCES "public"."inventory_reservations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_inventory_movements_fk" FOREIGN KEY ("inventory_movements_id") REFERENCES "public"."inventory_movements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_integration_events_fk" FOREIGN KEY ("integration_events_id") REFERENCES "public"."integration_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_outbox_events_fk" FOREIGN KEY ("outbox_events_id") REFERENCES "public"."outbox_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_audit_logs_fk" FOREIGN KEY ("audit_logs_id") REFERENCES "public"."audit_logs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_addresses_fk" FOREIGN KEY ("addresses_id") REFERENCES "public"."addresses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_variants_fk" FOREIGN KEY ("variants_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_variant_types_fk" FOREIGN KEY ("variant_types_id") REFERENCES "public"."variant_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_carts_fk" FOREIGN KEY ("carts_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_orders_fk" FOREIGN KEY ("orders_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_home_faqs" ADD CONSTRAINT "site_settings_home_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_home_faqs_locales" ADD CONSTRAINT "site_settings_home_faqs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings_home_faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_governorate_rates" ADD CONSTRAINT "site_settings_governorate_rates_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_governorate_rates_locales" ADD CONSTRAINT "site_settings_governorate_rates_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings_governorate_rates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_image_meta_id_media_assets_id_fk" FOREIGN KEY ("home_image_meta_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_logo_id_media_assets_id_fk" FOREIGN KEY ("home_logo_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_hero_image_id_media_assets_id_fk" FOREIGN KEY ("home_hero_image_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_hero3d_model_id_media3d_id_fk" FOREIGN KEY ("home_hero3d_model_id") REFERENCES "public"."media3d"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_tennis3d_model_id_media3d_id_fk" FOREIGN KEY ("home_tennis3d_model_id") REFERENCES "public"."media3d"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_shoes3d_model_id_media3d_id_fk" FOREIGN KEY ("home_shoes3d_model_id") REFERENCES "public"."media3d"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings_locales" ADD CONSTRAINT "site_settings_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "brands_canonical_name_idx" ON "brands" USING btree ("canonical_name");
  CREATE UNIQUE INDEX "brands_slug_idx" ON "brands" USING btree ("slug");
  CREATE INDEX "brands_logo_idx" ON "brands" USING btree ("logo_id");
  CREATE INDEX "brands_updated_at_idx" ON "brands" USING btree ("updated_at");
  CREATE INDEX "brands_created_at_idx" ON "brands" USING btree ("created_at");
  CREATE UNIQUE INDEX "brands_locales_locale_parent_id_unique" ON "brands_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "brand_aliases_brand_idx" ON "brand_aliases" USING btree ("brand_id");
  CREATE INDEX "brand_aliases_normalized_alias_idx" ON "brand_aliases" USING btree ("normalized_alias");
  CREATE INDEX "brand_aliases_updated_at_idx" ON "brand_aliases" USING btree ("updated_at");
  CREATE INDEX "brand_aliases_created_at_idx" ON "brand_aliases" USING btree ("created_at");
  CREATE INDEX "categories_faqs_order_idx" ON "categories_faqs" USING btree ("_order");
  CREATE INDEX "categories_faqs_parent_id_idx" ON "categories_faqs" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "categories_faqs_locales_locale_parent_id_unique" ON "categories_faqs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "categories_parent_idx" ON "categories" USING btree ("parent_id");
  CREATE INDEX "categories_cover_image_idx" ON "categories" USING btree ("cover_image_id");
  CREATE UNIQUE INDEX "categories_slug_idx" ON "categories" USING btree ("slug");
  CREATE INDEX "categories_updated_at_idx" ON "categories" USING btree ("updated_at");
  CREATE INDEX "categories_created_at_idx" ON "categories" USING btree ("created_at");
  CREATE INDEX "categories__status_idx" ON "categories" USING btree ("_status");
  CREATE UNIQUE INDEX "categories_locales_locale_parent_id_unique" ON "categories_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_categories_v_version_faqs_order_idx" ON "_categories_v_version_faqs" USING btree ("_order");
  CREATE INDEX "_categories_v_version_faqs_parent_id_idx" ON "_categories_v_version_faqs" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_categories_v_version_faqs_locales_locale_parent_id_unique" ON "_categories_v_version_faqs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_categories_v_parent_idx" ON "_categories_v" USING btree ("parent_id");
  CREATE INDEX "_categories_v_version_version_parent_idx" ON "_categories_v" USING btree ("version_parent_id");
  CREATE INDEX "_categories_v_version_version_cover_image_idx" ON "_categories_v" USING btree ("version_cover_image_id");
  CREATE INDEX "_categories_v_version_version_slug_idx" ON "_categories_v" USING btree ("version_slug");
  CREATE INDEX "_categories_v_version_version_updated_at_idx" ON "_categories_v" USING btree ("version_updated_at");
  CREATE INDEX "_categories_v_version_version_created_at_idx" ON "_categories_v" USING btree ("version_created_at");
  CREATE INDEX "_categories_v_version_version__status_idx" ON "_categories_v" USING btree ("version__status");
  CREATE INDEX "_categories_v_created_at_idx" ON "_categories_v" USING btree ("created_at");
  CREATE INDEX "_categories_v_updated_at_idx" ON "_categories_v" USING btree ("updated_at");
  CREATE INDEX "_categories_v_snapshot_idx" ON "_categories_v" USING btree ("snapshot");
  CREATE INDEX "_categories_v_published_locale_idx" ON "_categories_v" USING btree ("published_locale");
  CREATE INDEX "_categories_v_latest_idx" ON "_categories_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_categories_v_locales_locale_parent_id_unique" ON "_categories_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "media_assets_updated_at_idx" ON "media_assets" USING btree ("updated_at");
  CREATE INDEX "media_assets_created_at_idx" ON "media_assets" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_assets_filename_idx" ON "media_assets" USING btree ("filename");
  CREATE UNIQUE INDEX "media_assets_locales_locale_parent_id_unique" ON "media_assets_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "media3d_updated_at_idx" ON "media3d" USING btree ("updated_at");
  CREATE INDEX "media3d_created_at_idx" ON "media3d" USING btree ("created_at");
  CREATE UNIQUE INDEX "media3d_filename_idx" ON "media3d" USING btree ("filename");
  CREATE UNIQUE INDEX "media3d_locales_locale_parent_id_unique" ON "media3d_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "reviews_product_idx" ON "reviews" USING btree ("product_id");
  CREATE INDEX "reviews_author_user_idx" ON "reviews" USING btree ("author_user_id");
  CREATE INDEX "reviews_updated_at_idx" ON "reviews" USING btree ("updated_at");
  CREATE INDEX "reviews_created_at_idx" ON "reviews" USING btree ("created_at");
  CREATE INDEX "shipments_order_idx" ON "shipments" USING btree ("order_id");
  CREATE INDEX "shipments_tracking_number_idx" ON "shipments" USING btree ("tracking_number");
  CREATE INDEX "shipments_updated_at_idx" ON "shipments" USING btree ("updated_at");
  CREATE INDEX "shipments_created_at_idx" ON "shipments" USING btree ("created_at");
  CREATE INDEX "settlement_batches_shipments_order_idx" ON "settlement_batches_shipments" USING btree ("_order");
  CREATE INDEX "settlement_batches_shipments_parent_id_idx" ON "settlement_batches_shipments" USING btree ("_parent_id");
  CREATE INDEX "settlement_batches_shipments_shipment_idx" ON "settlement_batches_shipments" USING btree ("shipment_id");
  CREATE UNIQUE INDEX "settlement_batches_batch_reference_idx" ON "settlement_batches" USING btree ("batch_reference");
  CREATE INDEX "settlement_batches_updated_at_idx" ON "settlement_batches" USING btree ("updated_at");
  CREATE INDEX "settlement_batches_created_at_idx" ON "settlement_batches" USING btree ("created_at");
  CREATE INDEX "sell_requests_customer_idx" ON "sell_requests" USING btree ("customer_id");
  CREATE INDEX "sell_requests_brand_idx" ON "sell_requests" USING btree ("brand_id");
  CREATE UNIQUE INDEX "sell_requests_payout_idempotency_key_idx" ON "sell_requests" USING btree ("payout_idempotency_key");
  CREATE INDEX "sell_requests_updated_at_idx" ON "sell_requests" USING btree ("updated_at");
  CREATE INDEX "sell_requests_created_at_idx" ON "sell_requests" USING btree ("created_at");
  CREATE INDEX "private_sell_request_media_sell_request_idx" ON "private_sell_request_media" USING btree ("sell_request_id");
  CREATE INDEX "private_sell_request_media_owner_user_idx" ON "private_sell_request_media" USING btree ("owner_user_id");
  CREATE UNIQUE INDEX "private_sell_request_media_private_storage_key_idx" ON "private_sell_request_media" USING btree ("private_storage_key");
  CREATE INDEX "private_sell_request_media_updated_at_idx" ON "private_sell_request_media" USING btree ("updated_at");
  CREATE INDEX "private_sell_request_media_created_at_idx" ON "private_sell_request_media" USING btree ("created_at");
  CREATE INDEX "return_requests_items_order_idx" ON "return_requests_items" USING btree ("_order");
  CREATE INDEX "return_requests_items_parent_id_idx" ON "return_requests_items" USING btree ("_parent_id");
  CREATE INDEX "return_requests_items_product_idx" ON "return_requests_items" USING btree ("product_id");
  CREATE INDEX "return_requests_items_variant_idx" ON "return_requests_items" USING btree ("variant_id");
  CREATE INDEX "return_requests_customer_idx" ON "return_requests" USING btree ("customer_id");
  CREATE INDEX "return_requests_order_idx" ON "return_requests" USING btree ("order_id");
  CREATE INDEX "return_requests_updated_at_idx" ON "return_requests" USING btree ("updated_at");
  CREATE INDEX "return_requests_created_at_idx" ON "return_requests" USING btree ("created_at");
  CREATE INDEX "users_roles_order_idx" ON "users_roles" USING btree ("order");
  CREATE INDEX "users_roles_parent_idx" ON "users_roles" USING btree ("parent_id");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE UNIQUE INDEX "payments_order_idx" ON "payments" USING btree ("order_id");
  CREATE INDEX "payments_updated_at_idx" ON "payments" USING btree ("updated_at");
  CREATE INDEX "payments_created_at_idx" ON "payments" USING btree ("created_at");
  CREATE UNIQUE INDEX "payment_attempts_uid_idx" ON "payment_attempts" USING btree ("uid");
  CREATE INDEX "payment_attempts_payment_idx" ON "payment_attempts" USING btree ("payment_id");
  CREATE INDEX "payment_attempts_order_idx" ON "payment_attempts" USING btree ("order_id");
  CREATE UNIQUE INDEX "payment_attempts_internal_reference_idx" ON "payment_attempts" USING btree ("internal_reference");
  CREATE INDEX "payment_attempts_paymob_intention_id_idx" ON "payment_attempts" USING btree ("paymob_intention_id");
  CREATE INDEX "payment_attempts_paymob_order_id_idx" ON "payment_attempts" USING btree ("paymob_order_id");
  CREATE INDEX "payment_attempts_updated_at_idx" ON "payment_attempts" USING btree ("updated_at");
  CREATE INDEX "payment_attempts_created_at_idx" ON "payment_attempts" USING btree ("created_at");
  CREATE UNIQUE INDEX "provider_transactions_uid_idx" ON "provider_transactions" USING btree ("uid");
  CREATE INDEX "provider_transactions_payment_idx" ON "provider_transactions" USING btree ("payment_id");
  CREATE INDEX "provider_transactions_order_idx" ON "provider_transactions" USING btree ("order_id");
  CREATE INDEX "provider_transactions_attempt_idx" ON "provider_transactions" USING btree ("attempt_id");
  CREATE INDEX "provider_transactions_provider_transaction_id_idx" ON "provider_transactions" USING btree ("provider_transaction_id");
  CREATE INDEX "provider_transactions_updated_at_idx" ON "provider_transactions" USING btree ("updated_at");
  CREATE INDEX "provider_transactions_created_at_idx" ON "provider_transactions" USING btree ("created_at");
  CREATE UNIQUE INDEX "payment_transactions_uid_idx" ON "payment_transactions" USING btree ("uid");
  CREATE INDEX "payment_transactions_payment_idx" ON "payment_transactions" USING btree ("payment_id");
  CREATE INDEX "payment_transactions_order_idx" ON "payment_transactions" USING btree ("order_id");
  CREATE INDEX "payment_transactions_attempt_idx" ON "payment_transactions" USING btree ("attempt_id");
  CREATE INDEX "payment_transactions_provider_transaction_record_idx" ON "payment_transactions" USING btree ("provider_transaction_record_id");
  CREATE INDEX "payment_transactions_refund_idx" ON "payment_transactions" USING btree ("refund_id");
  CREATE INDEX "payment_transactions_refund_attempt_idx" ON "payment_transactions" USING btree ("refund_attempt_id");
  CREATE INDEX "payment_transactions_shipment_idx" ON "payment_transactions" USING btree ("shipment_id");
  CREATE INDEX "payment_transactions_settlement_batch_idx" ON "payment_transactions" USING btree ("settlement_batch_id");
  CREATE INDEX "payment_transactions_reversal_of_idx" ON "payment_transactions" USING btree ("reversal_of_id");
  CREATE UNIQUE INDEX "payment_transactions_idempotency_key_idx" ON "payment_transactions" USING btree ("idempotency_key");
  CREATE INDEX "payment_transactions_updated_at_idx" ON "payment_transactions" USING btree ("updated_at");
  CREATE INDEX "payment_transactions_created_at_idx" ON "payment_transactions" USING btree ("created_at");
  CREATE INDEX "refunds_payment_idx" ON "refunds" USING btree ("payment_id");
  CREATE INDEX "refunds_order_idx" ON "refunds" USING btree ("order_id");
  CREATE INDEX "refunds_customer_idx" ON "refunds" USING btree ("customer_id");
  CREATE INDEX "refunds_return_request_idx" ON "refunds" USING btree ("return_request_id");
  CREATE INDEX "refunds_created_by_idx" ON "refunds" USING btree ("created_by_id");
  CREATE INDEX "refunds_updated_at_idx" ON "refunds" USING btree ("updated_at");
  CREATE INDEX "refunds_created_at_idx" ON "refunds" USING btree ("created_at");
  CREATE UNIQUE INDEX "refund_attempts_uid_idx" ON "refund_attempts" USING btree ("uid");
  CREATE INDEX "refund_attempts_refund_idx" ON "refund_attempts" USING btree ("refund_id");
  CREATE INDEX "refund_attempts_payment_idx" ON "refund_attempts" USING btree ("payment_id");
  CREATE INDEX "refund_attempts_provider_transaction_record_idx" ON "refund_attempts" USING btree ("provider_transaction_record_id");
  CREATE UNIQUE INDEX "refund_attempts_internal_reference_idx" ON "refund_attempts" USING btree ("internal_reference");
  CREATE INDEX "refund_attempts_provider_refund_id_idx" ON "refund_attempts" USING btree ("provider_refund_id");
  CREATE INDEX "refund_attempts_updated_at_idx" ON "refund_attempts" USING btree ("updated_at");
  CREATE INDEX "refund_attempts_created_at_idx" ON "refund_attempts" USING btree ("created_at");
  CREATE INDEX "instapay_proofs_payment_idx" ON "instapay_proofs" USING btree ("payment_id");
  CREATE INDEX "instapay_proofs_order_idx" ON "instapay_proofs" USING btree ("order_id");
  CREATE INDEX "instapay_proofs_customer_idx" ON "instapay_proofs" USING btree ("customer_id");
  CREATE UNIQUE INDEX "instapay_proofs_private_storage_key_idx" ON "instapay_proofs" USING btree ("private_storage_key");
  CREATE INDEX "instapay_proofs_verified_by_idx" ON "instapay_proofs" USING btree ("verified_by_id");
  CREATE INDEX "instapay_proofs_updated_at_idx" ON "instapay_proofs" USING btree ("updated_at");
  CREATE INDEX "instapay_proofs_created_at_idx" ON "instapay_proofs" USING btree ("created_at");
  CREATE INDEX "inventory_reservations_order_idx" ON "inventory_reservations" USING btree ("order_id");
  CREATE INDEX "inventory_reservations_product_idx" ON "inventory_reservations" USING btree ("product_id");
  CREATE INDEX "inventory_reservations_variant_idx" ON "inventory_reservations" USING btree ("variant_id");
  CREATE INDEX "inventory_reservations_updated_at_idx" ON "inventory_reservations" USING btree ("updated_at");
  CREATE INDEX "inventory_reservations_created_at_idx" ON "inventory_reservations" USING btree ("created_at");
  CREATE INDEX "inventory_movements_product_idx" ON "inventory_movements" USING btree ("product_id");
  CREATE INDEX "inventory_movements_variant_idx" ON "inventory_movements" USING btree ("variant_id");
  CREATE UNIQUE INDEX "inventory_movements_idempotency_key_idx" ON "inventory_movements" USING btree ("idempotency_key");
  CREATE INDEX "inventory_movements_reversal_of_idx" ON "inventory_movements" USING btree ("reversal_of_id");
  CREATE INDEX "inventory_movements_created_by_idx" ON "inventory_movements" USING btree ("created_by_id");
  CREATE INDEX "inventory_movements_updated_at_idx" ON "inventory_movements" USING btree ("updated_at");
  CREATE INDEX "inventory_movements_created_at_idx" ON "inventory_movements" USING btree ("created_at");
  CREATE INDEX "integration_events_provider_idx" ON "integration_events" USING btree ("provider");
  CREATE INDEX "integration_events_dedup_key_idx" ON "integration_events" USING btree ("dedup_key");
  CREATE INDEX "integration_events_updated_at_idx" ON "integration_events" USING btree ("updated_at");
  CREATE INDEX "integration_events_created_at_idx" ON "integration_events" USING btree ("created_at");
  CREATE UNIQUE INDEX "outbox_events_uid_idx" ON "outbox_events" USING btree ("uid");
  CREATE INDEX "outbox_events_topic_idx" ON "outbox_events" USING btree ("topic");
  CREATE INDEX "outbox_events_updated_at_idx" ON "outbox_events" USING btree ("updated_at");
  CREATE INDEX "outbox_events_created_at_idx" ON "outbox_events" USING btree ("created_at");
  CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" USING btree ("actor_id");
  CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" USING btree ("entity");
  CREATE INDEX "audit_logs_entity_id_idx" ON "audit_logs" USING btree ("entity_id");
  CREATE INDEX "audit_logs_updated_at_idx" ON "audit_logs" USING btree ("updated_at");
  CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");
  CREATE INDEX "addresses_customer_idx" ON "addresses" USING btree ("customer_id");
  CREATE INDEX "addresses_updated_at_idx" ON "addresses" USING btree ("updated_at");
  CREATE INDEX "addresses_created_at_idx" ON "addresses" USING btree ("created_at");
  CREATE INDEX "variants_product_idx" ON "variants" USING btree ("product_id");
  CREATE UNIQUE INDEX "variants_sku_idx" ON "variants" USING btree ("sku");
  CREATE INDEX "variants_updated_at_idx" ON "variants" USING btree ("updated_at");
  CREATE INDEX "variants_created_at_idx" ON "variants" USING btree ("created_at");
  CREATE INDEX "variants_deleted_at_idx" ON "variants" USING btree ("deleted_at");
  CREATE INDEX "variants__status_idx" ON "variants" USING btree ("_status");
  CREATE INDEX "variants_rels_order_idx" ON "variants_rels" USING btree ("order");
  CREATE INDEX "variants_rels_parent_idx" ON "variants_rels" USING btree ("parent_id");
  CREATE INDEX "variants_rels_path_idx" ON "variants_rels" USING btree ("path");
  CREATE INDEX "variants_rels_variant_options_id_idx" ON "variants_rels" USING btree ("variant_options_id");
  CREATE INDEX "_variants_v_parent_idx" ON "_variants_v" USING btree ("parent_id");
  CREATE INDEX "_variants_v_version_version_product_idx" ON "_variants_v" USING btree ("version_product_id");
  CREATE INDEX "_variants_v_version_version_sku_idx" ON "_variants_v" USING btree ("version_sku");
  CREATE INDEX "_variants_v_version_version_updated_at_idx" ON "_variants_v" USING btree ("version_updated_at");
  CREATE INDEX "_variants_v_version_version_created_at_idx" ON "_variants_v" USING btree ("version_created_at");
  CREATE INDEX "_variants_v_version_version_deleted_at_idx" ON "_variants_v" USING btree ("version_deleted_at");
  CREATE INDEX "_variants_v_version_version__status_idx" ON "_variants_v" USING btree ("version__status");
  CREATE INDEX "_variants_v_created_at_idx" ON "_variants_v" USING btree ("created_at");
  CREATE INDEX "_variants_v_updated_at_idx" ON "_variants_v" USING btree ("updated_at");
  CREATE INDEX "_variants_v_snapshot_idx" ON "_variants_v" USING btree ("snapshot");
  CREATE INDEX "_variants_v_published_locale_idx" ON "_variants_v" USING btree ("published_locale");
  CREATE INDEX "_variants_v_latest_idx" ON "_variants_v" USING btree ("latest");
  CREATE INDEX "_variants_v_autosave_idx" ON "_variants_v" USING btree ("autosave");
  CREATE INDEX "_variants_v_rels_order_idx" ON "_variants_v_rels" USING btree ("order");
  CREATE INDEX "_variants_v_rels_parent_idx" ON "_variants_v_rels" USING btree ("parent_id");
  CREATE INDEX "_variants_v_rels_path_idx" ON "_variants_v_rels" USING btree ("path");
  CREATE INDEX "_variants_v_rels_variant_options_id_idx" ON "_variants_v_rels" USING btree ("variant_options_id");
  CREATE INDEX "variant_types_updated_at_idx" ON "variant_types" USING btree ("updated_at");
  CREATE INDEX "variant_types_created_at_idx" ON "variant_types" USING btree ("created_at");
  CREATE INDEX "variant_types_deleted_at_idx" ON "variant_types" USING btree ("deleted_at");
  CREATE INDEX "variant_options__variantoptions_options_order_idx" ON "variant_options" USING btree ("_variantoptions_options_order");
  CREATE INDEX "variant_options_variant_type_idx" ON "variant_options" USING btree ("variant_type_id");
  CREATE INDEX "variant_options_updated_at_idx" ON "variant_options" USING btree ("updated_at");
  CREATE INDEX "variant_options_created_at_idx" ON "variant_options" USING btree ("created_at");
  CREATE INDEX "variant_options_deleted_at_idx" ON "variant_options" USING btree ("deleted_at");
  CREATE INDEX "products_gallery_order_idx" ON "products_gallery" USING btree ("_order");
  CREATE INDEX "products_gallery_parent_id_idx" ON "products_gallery" USING btree ("_parent_id");
  CREATE INDEX "products_gallery_media_idx" ON "products_gallery" USING btree ("media_id");
  CREATE INDEX "products_faqs_order_idx" ON "products_faqs" USING btree ("_order");
  CREATE INDEX "products_faqs_parent_id_idx" ON "products_faqs" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "products_faqs_locales_locale_parent_id_unique" ON "products_faqs_locales" USING btree ("_locale","_parent_id");
  CREATE UNIQUE INDEX "products_slug_idx" ON "products" USING btree ("slug");
  CREATE INDEX "products_brand_idx" ON "products" USING btree ("brand_id");
  CREATE INDEX "products_sport_type_idx" ON "products" USING btree ("sport_type");
  CREATE INDEX "products_product_type_idx" ON "products" USING btree ("product_type");
  CREATE INDEX "products_primary_image_idx" ON "products" USING btree ("primary_image_id");
  CREATE INDEX "products_glb_model_idx" ON "products" USING btree ("glb_model_id");
  CREATE UNIQUE INDEX "products_source_sell_request_idx" ON "products" USING btree ("source_sell_request_id");
  CREATE INDEX "products_updated_at_idx" ON "products" USING btree ("updated_at");
  CREATE INDEX "products_created_at_idx" ON "products" USING btree ("created_at");
  CREATE INDEX "products_deleted_at_idx" ON "products" USING btree ("deleted_at");
  CREATE INDEX "products__status_idx" ON "products" USING btree ("_status");
  CREATE UNIQUE INDEX "products_locales_locale_parent_id_unique" ON "products_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "products_rels_order_idx" ON "products_rels" USING btree ("order");
  CREATE INDEX "products_rels_parent_idx" ON "products_rels" USING btree ("parent_id");
  CREATE INDEX "products_rels_path_idx" ON "products_rels" USING btree ("path");
  CREATE INDEX "products_rels_categories_id_idx" ON "products_rels" USING btree ("categories_id");
  CREATE INDEX "products_rels_variant_types_id_idx" ON "products_rels" USING btree ("variant_types_id");
  CREATE INDEX "products_rels_products_id_idx" ON "products_rels" USING btree ("products_id");
  CREATE INDEX "_products_v_version_gallery_order_idx" ON "_products_v_version_gallery" USING btree ("_order");
  CREATE INDEX "_products_v_version_gallery_parent_id_idx" ON "_products_v_version_gallery" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_gallery_media_idx" ON "_products_v_version_gallery" USING btree ("media_id");
  CREATE INDEX "_products_v_version_faqs_order_idx" ON "_products_v_version_faqs" USING btree ("_order");
  CREATE INDEX "_products_v_version_faqs_parent_id_idx" ON "_products_v_version_faqs" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_products_v_version_faqs_locales_locale_parent_id_unique" ON "_products_v_version_faqs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_products_v_parent_idx" ON "_products_v" USING btree ("parent_id");
  CREATE INDEX "_products_v_version_version_slug_idx" ON "_products_v" USING btree ("version_slug");
  CREATE INDEX "_products_v_version_version_brand_idx" ON "_products_v" USING btree ("version_brand_id");
  CREATE INDEX "_products_v_version_version_sport_type_idx" ON "_products_v" USING btree ("version_sport_type");
  CREATE INDEX "_products_v_version_version_product_type_idx" ON "_products_v" USING btree ("version_product_type");
  CREATE INDEX "_products_v_version_version_primary_image_idx" ON "_products_v" USING btree ("version_primary_image_id");
  CREATE INDEX "_products_v_version_version_glb_model_idx" ON "_products_v" USING btree ("version_glb_model_id");
  CREATE INDEX "_products_v_version_version_source_sell_request_idx" ON "_products_v" USING btree ("version_source_sell_request_id");
  CREATE INDEX "_products_v_version_version_updated_at_idx" ON "_products_v" USING btree ("version_updated_at");
  CREATE INDEX "_products_v_version_version_created_at_idx" ON "_products_v" USING btree ("version_created_at");
  CREATE INDEX "_products_v_version_version_deleted_at_idx" ON "_products_v" USING btree ("version_deleted_at");
  CREATE INDEX "_products_v_version_version__status_idx" ON "_products_v" USING btree ("version__status");
  CREATE INDEX "_products_v_created_at_idx" ON "_products_v" USING btree ("created_at");
  CREATE INDEX "_products_v_updated_at_idx" ON "_products_v" USING btree ("updated_at");
  CREATE INDEX "_products_v_snapshot_idx" ON "_products_v" USING btree ("snapshot");
  CREATE INDEX "_products_v_published_locale_idx" ON "_products_v" USING btree ("published_locale");
  CREATE INDEX "_products_v_latest_idx" ON "_products_v" USING btree ("latest");
  CREATE INDEX "_products_v_autosave_idx" ON "_products_v" USING btree ("autosave");
  CREATE UNIQUE INDEX "_products_v_locales_locale_parent_id_unique" ON "_products_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_products_v_rels_order_idx" ON "_products_v_rels" USING btree ("order");
  CREATE INDEX "_products_v_rels_parent_idx" ON "_products_v_rels" USING btree ("parent_id");
  CREATE INDEX "_products_v_rels_path_idx" ON "_products_v_rels" USING btree ("path");
  CREATE INDEX "_products_v_rels_categories_id_idx" ON "_products_v_rels" USING btree ("categories_id");
  CREATE INDEX "_products_v_rels_variant_types_id_idx" ON "_products_v_rels" USING btree ("variant_types_id");
  CREATE INDEX "_products_v_rels_products_id_idx" ON "_products_v_rels" USING btree ("products_id");
  CREATE INDEX "carts_items_order_idx" ON "carts_items" USING btree ("_order");
  CREATE INDEX "carts_items_parent_id_idx" ON "carts_items" USING btree ("_parent_id");
  CREATE INDEX "carts_items_product_idx" ON "carts_items" USING btree ("product_id");
  CREATE INDEX "carts_items_variant_idx" ON "carts_items" USING btree ("variant_id");
  CREATE INDEX "carts_secret_idx" ON "carts" USING btree ("secret");
  CREATE INDEX "carts_customer_idx" ON "carts" USING btree ("customer_id");
  CREATE INDEX "carts_guest_secret_hash_idx" ON "carts" USING btree ("guest_secret_hash");
  CREATE INDEX "carts_updated_at_idx" ON "carts" USING btree ("updated_at");
  CREATE INDEX "carts_created_at_idx" ON "carts" USING btree ("created_at");
  CREATE INDEX "orders_items_order_idx" ON "orders_items" USING btree ("_order");
  CREATE INDEX "orders_items_parent_id_idx" ON "orders_items" USING btree ("_parent_id");
  CREATE INDEX "orders_items_product_idx" ON "orders_items" USING btree ("product_id");
  CREATE INDEX "orders_items_variant_idx" ON "orders_items" USING btree ("variant_id");
  CREATE INDEX "orders_customer_idx" ON "orders" USING btree ("customer_id");
  CREATE UNIQUE INDEX "orders_guest_access_token_hash_idx" ON "orders" USING btree ("guest_access_token_hash");
  CREATE INDEX "orders_updated_at_idx" ON "orders" USING btree ("updated_at");
  CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_brands_id_idx" ON "payload_locked_documents_rels" USING btree ("brands_id");
  CREATE INDEX "payload_locked_documents_rels_brand_aliases_id_idx" ON "payload_locked_documents_rels" USING btree ("brand_aliases_id");
  CREATE INDEX "payload_locked_documents_rels_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("categories_id");
  CREATE INDEX "payload_locked_documents_rels_media_assets_id_idx" ON "payload_locked_documents_rels" USING btree ("media_assets_id");
  CREATE INDEX "payload_locked_documents_rels_media3d_id_idx" ON "payload_locked_documents_rels" USING btree ("media3d_id");
  CREATE INDEX "payload_locked_documents_rels_reviews_id_idx" ON "payload_locked_documents_rels" USING btree ("reviews_id");
  CREATE INDEX "payload_locked_documents_rels_shipments_id_idx" ON "payload_locked_documents_rels" USING btree ("shipments_id");
  CREATE INDEX "payload_locked_documents_rels_settlement_batches_id_idx" ON "payload_locked_documents_rels" USING btree ("settlement_batches_id");
  CREATE INDEX "payload_locked_documents_rels_sell_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("sell_requests_id");
  CREATE INDEX "payload_locked_documents_rels_private_sell_request_media_idx" ON "payload_locked_documents_rels" USING btree ("private_sell_request_media_id");
  CREATE INDEX "payload_locked_documents_rels_return_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("return_requests_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_payments_id_idx" ON "payload_locked_documents_rels" USING btree ("payments_id");
  CREATE INDEX "payload_locked_documents_rels_payment_attempts_id_idx" ON "payload_locked_documents_rels" USING btree ("payment_attempts_id");
  CREATE INDEX "payload_locked_documents_rels_provider_transactions_id_idx" ON "payload_locked_documents_rels" USING btree ("provider_transactions_id");
  CREATE INDEX "payload_locked_documents_rels_payment_transactions_id_idx" ON "payload_locked_documents_rels" USING btree ("payment_transactions_id");
  CREATE INDEX "payload_locked_documents_rels_refunds_id_idx" ON "payload_locked_documents_rels" USING btree ("refunds_id");
  CREATE INDEX "payload_locked_documents_rels_refund_attempts_id_idx" ON "payload_locked_documents_rels" USING btree ("refund_attempts_id");
  CREATE INDEX "payload_locked_documents_rels_instapay_proofs_id_idx" ON "payload_locked_documents_rels" USING btree ("instapay_proofs_id");
  CREATE INDEX "payload_locked_documents_rels_inventory_reservations_id_idx" ON "payload_locked_documents_rels" USING btree ("inventory_reservations_id");
  CREATE INDEX "payload_locked_documents_rels_inventory_movements_id_idx" ON "payload_locked_documents_rels" USING btree ("inventory_movements_id");
  CREATE INDEX "payload_locked_documents_rels_integration_events_id_idx" ON "payload_locked_documents_rels" USING btree ("integration_events_id");
  CREATE INDEX "payload_locked_documents_rels_outbox_events_id_idx" ON "payload_locked_documents_rels" USING btree ("outbox_events_id");
  CREATE INDEX "payload_locked_documents_rels_audit_logs_id_idx" ON "payload_locked_documents_rels" USING btree ("audit_logs_id");
  CREATE INDEX "payload_locked_documents_rels_addresses_id_idx" ON "payload_locked_documents_rels" USING btree ("addresses_id");
  CREATE INDEX "payload_locked_documents_rels_variants_id_idx" ON "payload_locked_documents_rels" USING btree ("variants_id");
  CREATE INDEX "payload_locked_documents_rels_variant_types_id_idx" ON "payload_locked_documents_rels" USING btree ("variant_types_id");
  CREATE INDEX "payload_locked_documents_rels_variant_options_id_idx" ON "payload_locked_documents_rels" USING btree ("variant_options_id");
  CREATE INDEX "payload_locked_documents_rels_products_id_idx" ON "payload_locked_documents_rels" USING btree ("products_id");
  CREATE INDEX "payload_locked_documents_rels_carts_id_idx" ON "payload_locked_documents_rels" USING btree ("carts_id");
  CREATE INDEX "payload_locked_documents_rels_orders_id_idx" ON "payload_locked_documents_rels" USING btree ("orders_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "site_settings_home_faqs_order_idx" ON "site_settings_home_faqs" USING btree ("_order");
  CREATE INDEX "site_settings_home_faqs_parent_id_idx" ON "site_settings_home_faqs" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "site_settings_home_faqs_locales_locale_parent_id_unique" ON "site_settings_home_faqs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "site_settings_governorate_rates_order_idx" ON "site_settings_governorate_rates" USING btree ("_order");
  CREATE INDEX "site_settings_governorate_rates_parent_id_idx" ON "site_settings_governorate_rates" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "site_settings_governorate_rates_locales_locale_parent_id_uni" ON "site_settings_governorate_rates_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "site_settings_home_home_image_meta_idx" ON "site_settings" USING btree ("home_image_meta_id");
  CREATE INDEX "site_settings_home_home_logo_idx" ON "site_settings" USING btree ("home_logo_id");
  CREATE INDEX "site_settings_home_home_hero_image_idx" ON "site_settings" USING btree ("home_hero_image_id");
  CREATE INDEX "site_settings_home_home_hero3d_model_idx" ON "site_settings" USING btree ("home_hero3d_model_id");
  CREATE INDEX "site_settings_home_home_tennis3d_model_idx" ON "site_settings" USING btree ("home_tennis3d_model_id");
  CREATE INDEX "site_settings_home_home_shoes3d_model_idx" ON "site_settings" USING btree ("home_shoes3d_model_id");
  CREATE UNIQUE INDEX "site_settings_locales_locale_parent_id_unique" ON "site_settings_locales" USING btree ("_locale","_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "brands" CASCADE;
  DROP TABLE "brands_locales" CASCADE;
  DROP TABLE "brand_aliases" CASCADE;
  DROP TABLE "categories_faqs" CASCADE;
  DROP TABLE "categories_faqs_locales" CASCADE;
  DROP TABLE "categories" CASCADE;
  DROP TABLE "categories_locales" CASCADE;
  DROP TABLE "_categories_v_version_faqs" CASCADE;
  DROP TABLE "_categories_v_version_faqs_locales" CASCADE;
  DROP TABLE "_categories_v" CASCADE;
  DROP TABLE "_categories_v_locales" CASCADE;
  DROP TABLE "media_assets" CASCADE;
  DROP TABLE "media_assets_locales" CASCADE;
  DROP TABLE "media3d" CASCADE;
  DROP TABLE "media3d_locales" CASCADE;
  DROP TABLE "reviews" CASCADE;
  DROP TABLE "shipments" CASCADE;
  DROP TABLE "settlement_batches_shipments" CASCADE;
  DROP TABLE "settlement_batches" CASCADE;
  DROP TABLE "sell_requests" CASCADE;
  DROP TABLE "private_sell_request_media" CASCADE;
  DROP TABLE "return_requests_items" CASCADE;
  DROP TABLE "return_requests" CASCADE;
  DROP TABLE "users_roles" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "payments" CASCADE;
  DROP TABLE "payment_attempts" CASCADE;
  DROP TABLE "provider_transactions" CASCADE;
  DROP TABLE "payment_transactions" CASCADE;
  DROP TABLE "refunds" CASCADE;
  DROP TABLE "refund_attempts" CASCADE;
  DROP TABLE "instapay_proofs" CASCADE;
  DROP TABLE "inventory_reservations" CASCADE;
  DROP TABLE "inventory_movements" CASCADE;
  DROP TABLE "integration_events" CASCADE;
  DROP TABLE "outbox_events" CASCADE;
  DROP TABLE "audit_logs" CASCADE;
  DROP TABLE "addresses" CASCADE;
  DROP TABLE "variants" CASCADE;
  DROP TABLE "variants_rels" CASCADE;
  DROP TABLE "_variants_v" CASCADE;
  DROP TABLE "_variants_v_rels" CASCADE;
  DROP TABLE "variant_types" CASCADE;
  DROP TABLE "variant_options" CASCADE;
  DROP TABLE "products_gallery" CASCADE;
  DROP TABLE "products_faqs" CASCADE;
  DROP TABLE "products_faqs_locales" CASCADE;
  DROP TABLE "products" CASCADE;
  DROP TABLE "products_locales" CASCADE;
  DROP TABLE "products_rels" CASCADE;
  DROP TABLE "_products_v_version_gallery" CASCADE;
  DROP TABLE "_products_v_version_faqs" CASCADE;
  DROP TABLE "_products_v_version_faqs_locales" CASCADE;
  DROP TABLE "_products_v" CASCADE;
  DROP TABLE "_products_v_locales" CASCADE;
  DROP TABLE "_products_v_rels" CASCADE;
  DROP TABLE "carts_items" CASCADE;
  DROP TABLE "carts" CASCADE;
  DROP TABLE "orders_items" CASCADE;
  DROP TABLE "orders" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "site_settings_home_faqs" CASCADE;
  DROP TABLE "site_settings_home_faqs_locales" CASCADE;
  DROP TABLE "site_settings_governorate_rates" CASCADE;
  DROP TABLE "site_settings_governorate_rates_locales" CASCADE;
  DROP TABLE "site_settings" CASCADE;
  DROP TABLE "site_settings_locales" CASCADE;
  DROP TYPE "public"."_locales";
  DROP TYPE "public"."enum_brand_aliases_language";
  DROP TYPE "public"."enum_categories_status";
  DROP TYPE "public"."enum__categories_v_version_status";
  DROP TYPE "public"."enum__categories_v_published_locale";
  DROP TYPE "public"."enum_media_assets_visibility";
  DROP TYPE "public"."enum_shipments_provider";
  DROP TYPE "public"."enum_shipments_status";
  DROP TYPE "public"."enum_settlement_batches_provider";
  DROP TYPE "public"."enum_sell_requests_sport_type";
  DROP TYPE "public"."enum_sell_requests_product_type";
  DROP TYPE "public"."enum_sell_requests_condition";
  DROP TYPE "public"."enum_sell_requests_condition_grade";
  DROP TYPE "public"."enum_sell_requests_currency";
  DROP TYPE "public"."enum_sell_requests_status";
  DROP TYPE "public"."enum_return_requests_items_inspection_outcome";
  DROP TYPE "public"."enum_return_requests_status";
  DROP TYPE "public"."enum_users_roles";
  DROP TYPE "public"."enum_payments_method";
  DROP TYPE "public"."enum_payments_status";
  DROP TYPE "public"."enum_payments_currency";
  DROP TYPE "public"."enum_payment_attempts_currency";
  DROP TYPE "public"."enum_payment_attempts_status";
  DROP TYPE "public"."enum_provider_transactions_provider";
  DROP TYPE "public"."enum_provider_transactions_currency";
  DROP TYPE "public"."enum_provider_transactions_status";
  DROP TYPE "public"."enum_payment_transactions_provider";
  DROP TYPE "public"."enum_payment_transactions_transaction_type";
  DROP TYPE "public"."enum_payment_transactions_currency";
  DROP TYPE "public"."enum_refunds_reason";
  DROP TYPE "public"."enum_refunds_status";
  DROP TYPE "public"."enum_refund_attempts_status";
  DROP TYPE "public"."enum_instapay_proofs_status";
  DROP TYPE "public"."enum_inventory_reservations_status";
  DROP TYPE "public"."enum_inventory_movements_type";
  DROP TYPE "public"."enum_integration_events_status";
  DROP TYPE "public"."enum_outbox_events_status";
  DROP TYPE "public"."enum_addresses_country";
  DROP TYPE "public"."enum_variants_status";
  DROP TYPE "public"."enum__variants_v_version_status";
  DROP TYPE "public"."enum__variants_v_published_locale";
  DROP TYPE "public"."enum_products_sport_type";
  DROP TYPE "public"."enum_products_product_type";
  DROP TYPE "public"."enum_products_condition";
  DROP TYPE "public"."enum_products_condition_grade";
  DROP TYPE "public"."enum_products_specs_balance";
  DROP TYPE "public"."enum_products_specs_shape";
  DROP TYPE "public"."enum_products_specs_surface";
  DROP TYPE "public"."enum_products_specs_core";
  DROP TYPE "public"."enum_products_specs_court_type";
  DROP TYPE "public"."enum_products_status";
  DROP TYPE "public"."enum__products_v_version_sport_type";
  DROP TYPE "public"."enum__products_v_version_product_type";
  DROP TYPE "public"."enum__products_v_version_condition";
  DROP TYPE "public"."enum__products_v_version_condition_grade";
  DROP TYPE "public"."enum__products_v_version_specs_balance";
  DROP TYPE "public"."enum__products_v_version_specs_shape";
  DROP TYPE "public"."enum__products_v_version_specs_surface";
  DROP TYPE "public"."enum__products_v_version_specs_core";
  DROP TYPE "public"."enum__products_v_version_specs_court_type";
  DROP TYPE "public"."enum__products_v_version_status";
  DROP TYPE "public"."enum__products_v_published_locale";
  DROP TYPE "public"."enum_carts_currency";
  DROP TYPE "public"."enum_orders_status";
  DROP TYPE "public"."enum_orders_cancellation_reason";
  DROP TYPE "public"."enum_orders_fulfillment_status";
  DROP TYPE "public"."enum_orders_payment_method";
  DROP TYPE "public"."enum_orders_locale_at_order";`)
}
