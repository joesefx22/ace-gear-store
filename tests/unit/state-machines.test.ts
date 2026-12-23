import { describe, expect, it } from "vitest";

import {
  InvalidStateTransitionError,
  assertFulfillmentTransition,
  assertIntegrationEventTransition,
  assertOrderTransition,
  assertPaymentAttemptTransition,
  assertPaymentTransition,
  assertRefundAttemptTransition,
  assertRefundTransition,
  canTransitionOrder,
  canTransitionPayment,
  canTransitionPaymentAttempt,
  deriveDisplayOrderStatus,
  derivePaymentStatusFromTotals,
} from "@/lib/core/state-machines";

describe("Separated 6-domain State Machines (V2.2.2)", () => {
  it("enforces Order transitions including reservation_expired reopen guard", () => {
    expect(canTransitionOrder("pending_confirmation", "confirmed")).toBe(true);
    expect(
      canTransitionOrder("confirmed", "cancelled", {
        fulfillmentStatus: "preparing",
      }),
    ).toBe(true);
    expect(
      canTransitionOrder("confirmed", "cancelled", {
        fulfillmentStatus: "shipped",
      }),
    ).toBe(false);

    // Reopening cancelled order ONLY allowed for reservation_expired + full re-reserve
    expect(
      canTransitionOrder("cancelled", "confirmed", {
        cancellationReason: "reservation_expired",
        reReserveSucceeded: true,
      }),
    ).toBe(true);
    expect(
      canTransitionOrder("cancelled", "confirmed", {
        cancellationReason: "admin_cancelled",
        reReserveSucceeded: true,
      }),
    ).toBe(false);
    expect(() =>
      assertOrderTransition("cancelled", "confirmed", {
        cancellationReason: "reservation_expired",
        reReserveSucceeded: false,
      }),
    ).toThrow(InvalidStateTransitionError);
  });

  it("enforces Payment transitions, method-switch guards, and Gate 2 totals invariant", () => {
    expect(
      canTransitionPayment("unpaid", "pending", {
        fulfillmentStatus: "unfulfilled",
        hasActiveOrAmbiguousAttempt: false,
        hasPendingInstaPayProof: false,
      }),
    ).toBe(true);
    expect(
      canTransitionPayment("unpaid", "pending", {
        fulfillmentStatus: "preparing",
        hasActiveOrAmbiguousAttempt: false,
        hasPendingInstaPayProof: false,
      }),
    ).toBe(false);

    expect(() =>
      assertPaymentTransition("failed", "paid", {
        isLateVerifiedCapture: true,
        expectedAmountMinor: 100000n,
        capturedAmountMinor: 100000n,
      }),
    ).not.toThrow();

    expect(
      derivePaymentStatusFromTotals({
        expectedAmountMinor: 100000n,
        capturedAmountMinor: 100000n,
        refundedAmountMinor: 0n,
        fallbackStatus: "failed",
      }),
    ).toBe("paid");

    expect(
      derivePaymentStatusFromTotals({
        expectedAmountMinor: 100000n,
        capturedAmountMinor: 100000n,
        refundedAmountMinor: 30000n,
        fallbackStatus: "pending",
      }),
    ).toBe("partially_refunded");

    expect(
      derivePaymentStatusFromTotals({
        expectedAmountMinor: 100000n,
        capturedAmountMinor: 100000n,
        refundedAmountMinor: 100000n,
        fallbackStatus: "pending",
      }),
    ).toBe("refunded");
  });

  it("never reopens terminal PaymentAttempt states and requires Inquiry for ambiguous_timeout", () => {
    expect(canTransitionPaymentAttempt("failed", "paid")).toBe(false);
    expect(canTransitionPaymentAttempt("expired", "paid")).toBe(false);
    expect(canTransitionPaymentAttempt("ambiguous_timeout", "paid")).toBe(false);
    expect(
      canTransitionPaymentAttempt("ambiguous_timeout", "paid", {
        resolvedByInquiry: true,
      }),
    ).toBe(true);
    expect(() =>
      assertPaymentAttemptTransition("expired", "paid"),
    ).toThrow(InvalidStateTransitionError);
  });

  it("guards Fulfillment, Refund, RefundAttempt, Inbox lease, and display derivation", () => {
    expect(() =>
      assertFulfillmentTransition("unfulfilled", "preparing", {
        orderStatus: "pending_confirmation",
      }),
    ).toThrow(InvalidStateTransitionError);
    expect(() =>
      assertFulfillmentTransition("unfulfilled", "preparing", {
        orderStatus: "confirmed",
      }),
    ).not.toThrow();

    expect(() =>
      assertRefundTransition("failed", "processing", {
        hasActiveOrAmbiguousRefundAttempt: true,
      }),
    ).toThrow(InvalidStateTransitionError);
    expect(() =>
      assertRefundAttemptTransition("ambiguous_timeout", "succeeded", {
        resolvedByInquiry: false,
      }),
    ).toThrow(InvalidStateTransitionError);
    expect(() =>
      assertIntegrationEventTransition("processing", "processing", {
        leaseExpired: false,
      }),
    ).toThrow(InvalidStateTransitionError);

    expect(
      deriveDisplayOrderStatus({
        orderStatus: "confirmed",
        fulfillmentStatus: "delivered",
        paymentStatus: "paid",
      }),
    ).toBe("completed");
    expect(
      deriveDisplayOrderStatus({
        orderStatus: "exception",
        fulfillmentStatus: "failed",
        paymentStatus: "paid",
      }),
    ).toBe("exception");
  });
});
