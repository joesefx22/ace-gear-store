import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  buildRedactedPaymobAudit,
  computePaymobTransactionHmac,
  isPaymobTransactionCaptured,
  verifyPaymobTransactionHmac,
} from "@/lib/payments/paymob";

describe("Paymob HMAC verification & payload redaction (Gate 1)", () => {
  const SECRET = "test-paymob-hmac-secret-key";

  const sampleObj: Record<string, unknown> = {
    amount_cents: 1150000,
    created_at: "2026-12-21T10:00:00.000Z",
    currency: "EGP",
    error_occured: false,
    has_parent_transaction: false,
    id: 55667788,
    integration_id: 123456,
    is_3d_secure: true,
    is_auth: false,
    is_capture: true,
    is_captured: true,
    captured_amount: 1150000,
    is_refunded: false,
    refunded_amount_cents: 0,
    is_standalone_payment: true,
    is_voided: false,
    order: { id: 998877, merchant_order_id: "ace-ord-10-att-1" },
    owner: 42,
    pending: false,
    source_data: { pan: "4111-xxxx-1111", sub_type: "Visa", type: "card" },
    success: true,
    card_token: "tok_sensitive_must_never_be_stored",
  };

  it("verifies valid ordered-field HMAC and rejects tampered fields", () => {
    const validHmac = computePaymobTransactionHmac(sampleObj, SECRET);
    expect(verifyPaymobTransactionHmac(sampleObj, validHmac, SECRET)).toBe(true);

    const tampered = { ...sampleObj, amount_cents: 100 };
    expect(verifyPaymobTransactionHmac(tampered, validHmac, SECRET)).toBe(false);
    expect(verifyPaymobTransactionHmac(sampleObj, "deadbeef", SECRET)).toBe(false);
    expect(verifyPaymobTransactionHmac(sampleObj, "", SECRET)).toBe(false);
  });

  it("redacts card_token & PAN and differentiates partial refund dedup keys", () => {
    const rawBody = JSON.stringify({ type: "TRANSACTION", obj: sampleObj });
    const first = buildRedactedPaymobAudit({
      rawBody,
      eventType: "TRANSACTION",
      obj: {
        id: "55667788",
        success: true,
        pending: false,
        is_captured: true,
        captured_amount: 1150000,
        amount_cents: 1150000,
        is_refunded: false,
        refunded_amount_cents: 0,
        is_voided: false,
        currency: "EGP",
        order: { id: "998877", merchant_order_id: "ace-ord-10-att-1" },
      },
    });

    const serialized = JSON.stringify(first.redactedPayload);
    expect(serialized).not.toContain("tok_sensitive");
    expect(serialized).not.toContain("4111");
    expect(first.payloadSha256).toHaveLength(64);

    const refund1 = buildRedactedPaymobAudit({
      rawBody,
      eventType: "TRANSACTION",
      obj: {
        id: "55667788",
        success: true,
        pending: false,
        is_captured: true,
        captured_amount: 1150000,
        amount_cents: 1150000,
        is_refunded: true,
        refunded_amount_cents: 300000,
        is_voided: false,
        currency: "EGP",
        order: { id: "998877", merchant_order_id: "ace-ord-10-att-1" },
      },
    });

    const refund2 = buildRedactedPaymobAudit({
      rawBody,
      eventType: "TRANSACTION",
      obj: {
        id: "55667788",
        success: true,
        pending: false,
        is_captured: true,
        captured_amount: 1150000,
        amount_cents: 1150000,
        is_refunded: true,
        refunded_amount_cents: 500000,
        is_voided: false,
        currency: "EGP",
        order: { id: "998877", merchant_order_id: "ace-ord-10-att-1" },
      },
    });

    expect(refund1.dedupKey).not.toBe(first.dedupKey);
    expect(refund2.dedupKey).not.toBe(refund1.dedupKey);
  });

  it("treats real Paymob standalone sales (is_standalone_payment=true, is_capture=false, is_auth=false) as captured", () => {
    expect(
      isPaymobTransactionCaptured({
        success: true,
        pending: false,
        is_voided: false,
        is_auth: false,
        is_capture: false,
        is_standalone_payment: true,
      }),
    ).toBe(true);

    // Pure authorization hold (is_auth=true, is_capture=false) MUST NOT be treated as captured
    expect(
      isPaymobTransactionCaptured({
        success: true,
        pending: false,
        is_voided: false,
        is_auth: true,
        is_capture: false,
        is_standalone_payment: false,
      }),
    ).toBe(false);
  });
});
