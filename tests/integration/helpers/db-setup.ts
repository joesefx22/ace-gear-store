import { randomUUID } from "node:crypto";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { getPayload, type Payload } from "payload";

import configPromise from "@payload-config";

let payloadInstance: Payload | null = null;

export async function getTestPayload(): Promise<Payload> {
  if (!payloadInstance) {
    payloadInstance = await getPayload({ config: configPromise });
  }
  return payloadInstance;
}

export async function createTestBrand(payload: Payload): Promise<number> {
  const tag = randomUUID().slice(0, 8);
  const res = await payload.create({
    collection: "brands",
    locale: "ar",
    overrideAccess: true,
    data: {
      canonicalName: `TestBrand-${tag}`,
      displayName: `ماركة-${tag}`,
      slug: `test-brand-${tag}`,
    } as any,
  });
  return Number(res.id);
}

export async function createTestProduct(
  payload: Payload,
  params: {
    brandId: number;
    onHand?: number;
    priceMinor?: number;
    enableVariants?: boolean;
  },
): Promise<number> {
  const tag = randomUUID().slice(0, 8);
  const doc = await payload.create({
    collection: "products",
    locale: "ar",
    overrideAccess: true,
    data: {
      title: `Test Racket ${tag}`,
      slug: `test-racket-${tag}`,
      brand: params.brandId,
      sportType: "padel",
      productType: "racket",
      condition: "new",
      enableVariants: Boolean(params.enableVariants),
      priceMinor: params.priceMinor ?? 500000,
      onHand: params.enableVariants ? 0 : (params.onHand ?? 1),
      reserved: 0,
      quarantined: 0,
      description: {
        root: {
          type: "root",
          format: "",
          indent: 0,
          version: 1,
          direction: null,
          children: [
            {
              type: "paragraph",
              format: "",
              indent: 0,
              version: 1,
              direction: null,
              textStyle: "",
              textFormat: 0,
              children: [
                {
                  mode: "normal",
                  text: "Test description",
                  type: "text",
                  style: "",
                  detail: 0,
                  format: 0,
                  version: 1,
                },
              ],
            },
          ],
        },
      },
      _status: params.enableVariants ? "draft" : "published",
    } as any,
  });

  return Number(doc.id);
}

export async function createTestOrderWithPayment(
  payload: Payload,
  params: {
    productId: number;
    variantId?: number | null;
    quantity?: number;
    totalMinor?: bigint;
    paymentMethod?: "cod" | "instapay" | "paymob";
    customerId?: number | null;
  },
): Promise<{ orderId: number; paymentId: number }> {
  const total = params.totalMinor ?? 500000n;
  const qty = params.quantity ?? 1;
  const method = params.paymentMethod ?? "paymob";
  const tokenHash = randomUUID().replace(/-/g, "").padEnd(64, "a");

  const orderRes = await payload.db.drizzle.execute(sql`
    INSERT INTO orders (
      customer_id, guest_access_token_hash, guest_access_expires_at,
      status, fulfillment_status, payment_method, locale_at_order,
      customer_name, customer_phone, shipping_address_snapshot,
      subtotal_minor, shipping_fee_minor, discount_minor, tax_minor, total_minor,
      created_at, updated_at
    )
    VALUES (
      ${params.customerId ?? null},
      ${params.customerId ? null : tokenHash},
      ${params.customerId ? null : new Date(Date.now() + 86400000).toISOString()},
      'pending_confirmation',
      'unfulfilled',
      ${method},
      'ar',
      'Test Buyer',
      '01012345678',
      ${JSON.stringify({
        fullName: "Test Buyer",
        phone: "01012345678",
        governorateCode: "CAI",
        governorateName: "Cairo",
        addressLine1: "Street 9",
        country: "EG",
      })}::jsonb,
      ${total.toString()}::bigint,
      0,
      0,
      0,
      ${total.toString()}::bigint,
      NOW(),
      NOW()
    )
    RETURNING id
  `);
  const orderId = Number(orderRes.rows?.[0]?.id);

  await payload.db.drizzle.execute(sql`
    INSERT INTO orders_items (
      _order, _parent_id, id, product_id, variant_id,
      product_snapshot, quantity, unit_price_minor, discount_minor, line_total_minor
    )
    VALUES (
      1,
      ${orderId},
      ${randomUUID()},
      ${params.productId},
      ${params.variantId ?? null},
      ${JSON.stringify({
        productId: params.productId,
        variantId: params.variantId ?? null,
        titleAr: "Test",
        titleEn: "Test",
        brandCanonical: "Test",
        condition: "new",
      })}::jsonb,
      ${qty},
      ${(total / BigInt(qty)).toString()}::bigint,
      0,
      ${total.toString()}::bigint
    )
  `);

  const payRes = await payload.db.drizzle.execute(sql`
    INSERT INTO payments (
      order_id, method, status, expected_amount_minor,
      captured_amount_minor, refunded_amount_minor, currency, created_at, updated_at
    )
    VALUES (
      ${orderId},
      ${method},
      ${method === "cod" ? "unpaid" : "pending"},
      ${total.toString()}::bigint,
      0,
      0,
      'EGP',
      NOW(),
      NOW()
    )
    RETURNING id
  `);

  return { orderId, paymentId: Number(payRes.rows?.[0]?.id) };
}
