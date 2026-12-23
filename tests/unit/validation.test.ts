import { describe, expect, it } from "vitest";

import {
  checkoutRequestSchema,
  codSettlementBatchSchema,
  paymobTransactionObjSchema,
  quickOrderRequestSchema,
  sellRequestCreateSchema,
} from "@/lib/core/validation";

describe("Zod domain validation schemas", () => {
  it("enforces conditionGrade when sell request item is used", () => {
    const missingGrade = sellRequestCreateSchema.safeParse({
      title: "Babolat Technical Viper",
      brandId: 1,
      sportType: "padel",
      productType: "racket",
      condition: "used",
      phone: "01012345678",
      description: "Played 5 times, minor surface marks.",
      askingPriceMinor: "650000",
      privateMediaIds: [1, 2, 3, 4, 5],
    });
    expect(missingGrade.success).toBe(false);

    const validUsed = sellRequestCreateSchema.safeParse({
      title: "Babolat Technical Viper",
      brandId: 1,
      sportType: "padel",
      productType: "racket",
      condition: "used",
      conditionGrade: "like_new",
      phone: "01012345678",
      description: "Played 5 times, minor surface marks.",
      askingPriceMinor: "650000",
      privateMediaIds: [1, 2, 3, 4, 5],
    });
    expect(validUsed.success).toBe(true);
  });

  it("rejects sell requests with fewer than 5 photos or missing brand info", () => {
    const tooFew = sellRequestCreateSchema.safeParse({
      title: "Wilson Blade 98",
      sportType: "tennis",
      productType: "racket",
      condition: "new",
      phone: "+201122334455",
      description: "Brand new factory sealed racket.",
      askingPriceMinor: "900000",
      privateMediaIds: [1, 2, 3],
    });
    expect(tooFew.success).toBe(false);
  });

  it("validates checkout & quick order Egyptian phones and methods", () => {
    expect(
      checkoutRequestSchema.safeParse({
        cartId: 12,
        paymentMethod: "instapay",
        locale: "ar",
        shippingAddress: {
          fullName: "Youssef Samir",
          phone: "01099887766",
          governorateCode: "CAI",
          addressLine1: "Street 9, Mokattam, Cairo",
        },
      }).success,
    ).toBe(true);

    expect(
      quickOrderRequestSchema.safeParse({
        productId: 5,
        variantId: 10,
        quantity: 1,
        customerName: "Ahmed Ali",
        customerPhone: "not-a-phone",
      }).success,
    ).toBe(false);
  });

  it("parses Paymob Transaction Callback obj with cumulative capture/refund fields", () => {
    const parsed = paymobTransactionObjSchema.safeParse({
      id: 987654,
      success: true,
      pending: false,
      is_captured: true,
      captured_amount: 1150000,
      amount_cents: 1150000,
      is_refunded: true,
      refunded_amount_cents: 300000,
      is_voided: false,
      currency: "EGP",
      order: { id: 12345, merchant_order_id: "ace-ord-42-att-1" },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.order.merchant_order_id).toBe("ace-ord-42-att-1");
      expect(parsed.data.refunded_amount_cents).toBe(300000);
    }
  });

  it("validates COD settlement batch input", () => {
    const valid = codSettlementBatchSchema.safeParse({
      provider: "jt",
      batchReference: "JT-2026-12-W3",
      bankStatementRef: "CIB-998811",
      receivedTotalMinor: "250000",
      shipments: [{ shipmentId: 4, settledAmountMinor: "250000" }],
    });
    expect(valid.success).toBe(true);
  });
});
