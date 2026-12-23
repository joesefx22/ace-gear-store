import "server-only";

import { sql } from "@payloadcms/db-postgres/drizzle";

import type { Payload } from "payload";

import { verifySecretToken } from "@/lib/auth/guest-tokens";

export type CartAdjustment = {
  productId: number;
  variantId: number | null;
  reason: "unavailable" | "capped_to_stock" | "invalid_variant";
  requestedQty: number;
  finalQty: number;
};

export type MergedCartResult = {
  cartId: number | null;
  items: Array<{ product: number; variant?: number; quantity: number }>;
  adjustments: CartAdjustment[];
};

function extractId(val: unknown): number {
  if (typeof val === "object" && val !== null && "id" in val) {
    return Number((val as { id: unknown }).id);
  }
  return Number(val || 0);
}

export async function mergeGuestCartIntoUserCart(params: {
  payload: Payload;
  userId: number;
  guestCartId: number;
  guestCartToken: string;
}): Promise<MergedCartResult> {
  const { payload, userId, guestCartId, guestCartToken } = params;

  const guestCart = (await payload
    .findByID({
      collection: "carts",
      id: String(guestCartId),
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => null)) as any;

  if (
    !guestCart ||
    guestCart.customer ||
    !verifySecretToken(guestCartToken, guestCart.guestSecretHash)
  ) {
    return { cartId: null, items: [], adjustments: [] };
  }

  const userCartRes = await payload.find({
    collection: "carts",
    where: { customer: { equals: userId } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  });
  const userCart = userCartRes.docs[0] as any | undefined;

  const combined = new Map<
    string,
    { productId: number; variantId: number | null; quantity: number }
  >();
  for (const rawItem of [...(userCart?.items ?? []), ...(guestCart.items ?? [])]) {
    const productId = extractId(rawItem?.product);
    const variantId = extractId(rawItem?.variant) || null;
    const qty = Math.max(0, Math.floor(Number(rawItem?.quantity ?? 0)));
    if (productId <= 0 || qty <= 0) continue;
    const key = `${productId}:${variantId ?? 0}`;
    const prev = combined.get(key);
    if (prev) prev.quantity += qty;
    else combined.set(key, { productId, variantId, quantity: qty });
  }

  const adjustments: CartAdjustment[] = [];
  const validatedItems: Array<{ product: number; variant?: number; quantity: number }> = [];

  for (const entry of combined.values()) {
    const prodRes = await payload.db.drizzle.execute(sql`
      SELECT id, _status, COALESCE(enable_variants, false) AS enable_variants, available
        FROM products WHERE id = ${entry.productId}
    `);
    const prod = prodRes.rows?.[0] as any;
    if (!prod || prod._status !== "published") {
      adjustments.push({
        productId: entry.productId,
        variantId: entry.variantId,
        reason: "unavailable",
        requestedQty: entry.quantity,
        finalQty: 0,
      });
      continue;
    }

    if (Boolean(prod.enable_variants) !== Boolean(entry.variantId)) {
      adjustments.push({
        productId: entry.productId,
        variantId: entry.variantId,
        reason: "invalid_variant",
        requestedQty: entry.quantity,
        finalQty: 0,
      });
      continue;
    }

    let available = Number(prod.available ?? 0);
    if (entry.variantId) {
      const varRes = await payload.db.drizzle.execute(
        sql`SELECT id, available FROM variants WHERE id = ${entry.variantId} AND product_id = ${entry.productId}`,
      );
      const variant = varRes.rows?.[0] as any;
      if (!variant) {
        adjustments.push({
          productId: entry.productId,
          variantId: entry.variantId,
          reason: "invalid_variant",
          requestedQty: entry.quantity,
          finalQty: 0,
        });
        continue;
      }
      available = Number(variant.available ?? 0);
    }

    if (available <= 0) {
      adjustments.push({
        productId: entry.productId,
        variantId: entry.variantId,
        reason: "unavailable",
        requestedQty: entry.quantity,
        finalQty: 0,
      });
      continue;
    }

    const finalQty = Math.min(entry.quantity, available);
    if (finalQty < entry.quantity) {
      adjustments.push({
        productId: entry.productId,
        variantId: entry.variantId,
        reason: "capped_to_stock",
        requestedQty: entry.quantity,
        finalQty,
      });
    }
    validatedItems.push({
      product: entry.productId,
      ...(entry.variantId ? { variant: entry.variantId } : {}),
      quantity: finalQty,
    });
  }

  let finalCartId: number;
  if (userCart) {
    await payload.update({
      collection: "carts",
      id: String(userCart.id),
      data: { items: validatedItems } as any,
      overrideAccess: true,
    });
    finalCartId = Number(userCart.id);
  } else {
    const created = await payload.create({
      collection: "carts",
      data: { customer: userId, currency: "EGP", items: validatedItems } as any,
      overrideAccess: true,
    });
    finalCartId = Number(created.id);
  }

  await payload
    .delete({ collection: "carts", id: String(guestCart.id), overrideAccess: true })
    .catch(() => null);
  return { cartId: finalCartId, items: validatedItems, adjustments };
}
