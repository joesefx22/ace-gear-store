import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { generateSecretToken } from "@/lib/auth/guest-tokens";
import { mergeGuestCartIntoUserCart } from "@/lib/core/cart-merge";

import {
  createTestBrand,
  createTestProduct,
  getTestPayload,
} from "./helpers/db-setup";

const RUN_DB = Boolean(process.env.DATABASE_URL);

describe.skipIf(!RUN_DB)("Guest cart merge service", () => {
  it("verifies guestSecretHash, merges duplicate items, and caps quantity to live available stock", async () => {
    const payload = await getTestPayload();
    const brandId = await createTestBrand(payload);
    const productId = await createTestProduct(payload, { brandId, onHand: 3 });

    const email = `merge-${randomUUID().slice(0, 8)}@test.local`;
    const user = await payload.create({
      collection: "users",
      overrideAccess: true,
      data: {
        email,
        password: "Password123!",
        name: "Cart Merge User",
        roles: ["customer"],
      } as any,
    });

    await payload.create({
      collection: "carts",
      overrideAccess: true,
      data: {
        customer: Number(user.id),
        currency: "EGP",
        items: [{ product: productId, quantity: 2 }],
      } as any,
    });

    const { rawToken, hash } = generateSecretToken();
    const guestCart = await payload.create({
      collection: "carts",
      overrideAccess: true,
      data: {
        guestSecretHash: hash,
        currency: "EGP",
        items: [{ product: productId, quantity: 2 }],
      } as any,
    });

    const denied = await mergeGuestCartIntoUserCart({
      payload,
      userId: Number(user.id),
      guestCartId: Number(guestCart.id),
      guestCartToken: "wrong-token",
    });
    expect(denied.cartId).toBeNull();

    const merged = await mergeGuestCartIntoUserCart({
      payload,
      userId: Number(user.id),
      guestCartId: Number(guestCart.id),
      guestCartToken: rawToken,
    });

    expect(merged.cartId).not.toBeNull();
    expect(merged.items).toEqual([{ product: productId, quantity: 3 }]);
    expect(merged.adjustments).toEqual([
      {
        productId,
        variantId: null,
        reason: "capped_to_stock",
        requestedQty: 4,
        finalQty: 3,
      },
    ]);
  });
});
