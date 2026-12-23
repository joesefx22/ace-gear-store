export type OrderStatus = "pending_confirmation" | "confirmed" | "cancelled" | "exception";
export type CancellationReason =
  | "reservation_expired"
  | "customer_cancelled"
  | "admin_cancelled"
  | "payment_failed";
export type PaymentMethod = "cod" | "instapay" | "paymob";
export type PaymentStatus =
  | "unpaid"
  | "pending"
  | "paid"
  | "partially_refunded"
  | "refunded"
  | "failed";
export type PaymentAttemptStatus =
  | "initiating"
  | "awaiting_gateway"
  | "ambiguous_timeout"
  | "paid"
  | "failed"
  | "expired";
export type FulfillmentStatus =
  | "unfulfilled"
  | "preparing"
  | "ready"
  | "shipped"
  | "delivered"
  | "failed";
export type RefundStatus = "requested" | "processing" | "succeeded" | "failed" | "cancelled";
export type RefundAttemptStatus =
  | "initiating"
  | "awaiting_gateway"
  | "ambiguous_timeout"
  | "succeeded"
  | "failed";
export type IntegrationEventStatus = "received" | "processing" | "processed" | "failed";

export type StateMachineName =
  | "order"
  | "payment"
  | "payment_attempt"
  | "fulfillment"
  | "refund"
  | "refund_attempt"
  | "integration_event";

type TransitionCheck = { allowed: true } | { allowed: false; reason: string };

export class InvalidStateTransitionError extends Error {
  public readonly statusCode = 409;
  constructor(
    public readonly machine: StateMachineName,
    public readonly from: string,
    public readonly to: string,
    public readonly reason: string,
  ) {
    super(`INVALID_${machine.toUpperCase()}_TRANSITION: ${from} -> ${to} (${reason})`);
    this.name = "InvalidStateTransitionError";
  }
}

const ok: TransitionCheck = { allowed: true };
const deny = (reason: string): TransitionCheck => ({ allowed: false, reason });
const ensureAllowed = (m: StateMachineName, from: string, to: string, c: TransitionCheck) => {
  if (!c.allowed) throw new InvalidStateTransitionError(m, from, to, c.reason);
};

export type OrderTransitionContext = {
  fulfillmentStatus?: FulfillmentStatus;
  cancellationReason?: CancellationReason | null;
  reReserveSucceeded?: boolean;
};

const ORDER_ALLOWED: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_confirmation: ["confirmed", "cancelled", "exception"],
  confirmed: ["cancelled", "exception"],
  cancelled: ["confirmed", "exception"],
  exception: ["confirmed", "cancelled"],
};

function checkOrderTransition(
  from: OrderStatus,
  to: OrderStatus,
  ctx: OrderTransitionContext,
): TransitionCheck {
  if (!ORDER_ALLOWED[from].includes(to)) {
    return deny("Transition not permitted by Order state machine");
  }
  if (from === "confirmed" && to === "cancelled") {
    if (ctx.fulfillmentStatus !== "unfulfilled" && ctx.fulfillmentStatus !== "preparing") {
      return deny("Confirmed order can only be cancelled while fulfillment is unfulfilled or preparing");
    }
  }
  if (from === "cancelled" && to === "confirmed") {
    if (ctx.cancellationReason !== "reservation_expired") {
      return deny("Only orders cancelled due to reservation_expired may be reopened");
    }
    if (ctx.reReserveSucceeded !== true) {
      return deny("Full-order inventory re-reservation must succeed before reopening");
    }
  }
  return ok;
}

export const canTransitionOrder = (
  from: OrderStatus,
  to: OrderStatus,
  ctx: OrderTransitionContext = {},
) => checkOrderTransition(from, to, ctx).allowed;

export const assertOrderTransition = (
  from: OrderStatus,
  to: OrderStatus,
  ctx: OrderTransitionContext = {},
) => ensureAllowed("order", from, to, checkOrderTransition(from, to, ctx));

export type PaymentTransitionContext = {
  fulfillmentStatus?: FulfillmentStatus;
  hasActiveOrAmbiguousAttempt?: boolean;
  hasPendingInstaPayProof?: boolean;
  expectedAmountMinor?: bigint;
  capturedAmountMinor?: bigint;
  refundedAmountMinor?: bigint;
  isLateVerifiedCapture?: boolean;
};

const PAYMENT_ALLOWED: Record<PaymentStatus, readonly PaymentStatus[]> = {
  unpaid: ["pending", "paid", "failed"],
  pending: ["unpaid", "paid", "failed"],
  failed: ["paid"],
  paid: ["partially_refunded", "refunded"],
  partially_refunded: ["partially_refunded", "refunded"],
  refunded: [],
};

function checkPaymentTransition(
  from: PaymentStatus,
  to: PaymentStatus,
  ctx: PaymentTransitionContext,
): TransitionCheck {
  if (!PAYMENT_ALLOWED[from].includes(to)) {
    return deny("Transition not permitted by Payment state machine");
  }
  const isSwitch =
    (from === "unpaid" && to === "pending") || (from === "pending" && to === "unpaid");
  if (isSwitch) {
    if (ctx.fulfillmentStatus !== "unfulfilled") {
      return deny("Cannot switch payment method after fulfillment has started");
    }
    if (ctx.hasActiveOrAmbiguousAttempt !== false) {
      return deny("Cannot switch payment method while a payment attempt is active or ambiguous_timeout");
    }
    if (ctx.hasPendingInstaPayProof !== false) {
      return deny("Cannot switch payment method while an InstaPay proof awaits verification");
    }
  }
  if (to === "paid") {
    if (from === "failed" && ctx.isLateVerifiedCapture !== true) {
      return deny("failed -> paid requires a verified late capture event");
    }
    if (
      ctx.expectedAmountMinor === undefined ||
      ctx.capturedAmountMinor === undefined ||
      ctx.capturedAmountMinor < ctx.expectedAmountMinor
    ) {
      return deny("capturedAmountMinor must meet or exceed expectedAmountMinor");
    }
  }
  if (to === "partially_refunded") {
    if (
      ctx.capturedAmountMinor === undefined ||
      ctx.refundedAmountMinor === undefined ||
      ctx.refundedAmountMinor <= 0n ||
      ctx.refundedAmountMinor >= ctx.capturedAmountMinor
    ) {
      return deny("partially_refunded requires 0 < refundedAmountMinor < capturedAmountMinor");
    }
  }
  if (to === "refunded") {
    if (
      ctx.capturedAmountMinor === undefined ||
      ctx.refundedAmountMinor === undefined ||
      ctx.capturedAmountMinor <= 0n ||
      ctx.refundedAmountMinor !== ctx.capturedAmountMinor
    ) {
      return deny("refunded requires refundedAmountMinor === capturedAmountMinor > 0");
    }
  }
  return ok;
}

export const canTransitionPayment = (
  from: PaymentStatus,
  to: PaymentStatus,
  ctx: PaymentTransitionContext = {},
) => checkPaymentTransition(from, to, ctx).allowed;

export const assertPaymentTransition = (
  from: PaymentStatus,
  to: PaymentStatus,
  ctx: PaymentTransitionContext = {},
) => ensureAllowed("payment", from, to, checkPaymentTransition(from, to, ctx));

export function derivePaymentStatusFromTotals(params: {
  expectedAmountMinor: bigint;
  capturedAmountMinor: bigint;
  refundedAmountMinor: bigint;
  fallbackStatus: "unpaid" | "pending" | "failed";
}): PaymentStatus {
  const { expectedAmountMinor, capturedAmountMinor, refundedAmountMinor, fallbackStatus } =
    params;
  if (capturedAmountMinor > 0n) {
    if (refundedAmountMinor >= capturedAmountMinor) return "refunded";
    if (refundedAmountMinor > 0n) return "partially_refunded";
    if (capturedAmountMinor >= expectedAmountMinor) return "paid";
    return "pending";
  }
  return fallbackStatus;
}

export type AttemptResolutionContext = { resolvedByInquiry?: boolean };

const PAYMENT_ATTEMPT_ALLOWED: Record<PaymentAttemptStatus, readonly PaymentAttemptStatus[]> = {
  initiating: ["awaiting_gateway", "ambiguous_timeout", "failed"],
  awaiting_gateway: ["paid", "failed", "expired"],
  ambiguous_timeout: ["paid", "failed", "expired"],
  paid: [],
  failed: [],
  expired: [],
};

function checkPaymentAttemptTransition(
  from: PaymentAttemptStatus,
  to: PaymentAttemptStatus,
  ctx: AttemptResolutionContext,
): TransitionCheck {
  if (!PAYMENT_ATTEMPT_ALLOWED[from].includes(to)) {
    return deny("Transition not permitted (terminal attempts are never reopened)");
  }
  if (from === "ambiguous_timeout" && ctx.resolvedByInquiry !== true) {
    return deny("ambiguous_timeout can only transition after definitive Inquiry reconciliation");
  }
  return ok;
}

export const canTransitionPaymentAttempt = (
  from: PaymentAttemptStatus,
  to: PaymentAttemptStatus,
  ctx: AttemptResolutionContext = {},
) => checkPaymentAttemptTransition(from, to, ctx).allowed;

export const assertPaymentAttemptTransition = (
  from: PaymentAttemptStatus,
  to: PaymentAttemptStatus,
  ctx: AttemptResolutionContext = {},
) => ensureAllowed("payment_attempt", from, to, checkPaymentAttemptTransition(from, to, ctx));

export type FulfillmentTransitionContext = { orderStatus?: OrderStatus };
const FULFILLMENT_ALLOWED: Record<FulfillmentStatus, readonly FulfillmentStatus[]> = {
  unfulfilled: ["preparing", "failed"],
  preparing: ["ready", "failed"],
  ready: ["shipped", "failed"],
  shipped: ["delivered", "failed"],
  delivered: [],
  failed: [],
};

function checkFulfillmentTransition(
  from: FulfillmentStatus,
  to: FulfillmentStatus,
  ctx: FulfillmentTransitionContext,
): TransitionCheck {
  if (!FULFILLMENT_ALLOWED[from].includes(to)) {
    return deny("Transition not permitted by Fulfillment state machine");
  }
  if ((from === "unfulfilled" && to === "preparing") || (from === "ready" && to === "shipped")) {
    if (ctx.orderStatus !== "confirmed") {
      return deny(`Fulfillment cannot advance to ${to} unless Order is confirmed`);
    }
  }
  return ok;
}

export const canTransitionFulfillment = (
  from: FulfillmentStatus,
  to: FulfillmentStatus,
  ctx: FulfillmentTransitionContext = {},
) => checkFulfillmentTransition(from, to, ctx).allowed;

export const assertFulfillmentTransition = (
  from: FulfillmentStatus,
  to: FulfillmentStatus,
  ctx: FulfillmentTransitionContext = {},
) => ensureAllowed("fulfillment", from, to, checkFulfillmentTransition(from, to, ctx));

export type RefundTransitionContext = { hasActiveOrAmbiguousRefundAttempt?: boolean };
const REFUND_ALLOWED: Record<RefundStatus, readonly RefundStatus[]> = {
  requested: ["processing", "cancelled"],
  processing: ["succeeded", "failed"],
  failed: ["processing"],
  succeeded: [],
  cancelled: [],
};

function checkRefundTransition(
  from: RefundStatus,
  to: RefundStatus,
  ctx: RefundTransitionContext,
): TransitionCheck {
  if (!REFUND_ALLOWED[from].includes(to)) {
    return deny("Transition not permitted by Refund state machine");
  }
  if (from === "failed" && to === "processing" && ctx.hasActiveOrAmbiguousRefundAttempt !== false) {
    return deny("Cannot retry refund while a previous RefundAttempt is active or ambiguous_timeout");
  }
  return ok;
}

export const canTransitionRefund = (
  from: RefundStatus,
  to: RefundStatus,
  ctx: RefundTransitionContext = {},
) => checkRefundTransition(from, to, ctx).allowed;

export const assertRefundTransition = (
  from: RefundStatus,
  to: RefundStatus,
  ctx: RefundTransitionContext = {},
) => ensureAllowed("refund", from, to, checkRefundTransition(from, to, ctx));

const REFUND_ATTEMPT_ALLOWED: Record<RefundAttemptStatus, readonly RefundAttemptStatus[]> = {
  initiating: ["awaiting_gateway", "ambiguous_timeout", "failed"],
  awaiting_gateway: ["succeeded", "failed"],
  ambiguous_timeout: ["succeeded", "failed"],
  succeeded: [],
  failed: [],
};

function checkRefundAttemptTransition(
  from: RefundAttemptStatus,
  to: RefundAttemptStatus,
  ctx: AttemptResolutionContext,
): TransitionCheck {
  if (!REFUND_ATTEMPT_ALLOWED[from].includes(to)) {
    return deny("Transition not permitted by RefundAttempt state machine");
  }
  if (from === "ambiguous_timeout" && ctx.resolvedByInquiry !== true) {
    return deny("ambiguous_timeout refund attempt requires definitive Inquiry reconciliation");
  }
  return ok;
}

export const canTransitionRefundAttempt = (
  from: RefundAttemptStatus,
  to: RefundAttemptStatus,
  ctx: AttemptResolutionContext = {},
) => checkRefundAttemptTransition(from, to, ctx).allowed;

export const assertRefundAttemptTransition = (
  from: RefundAttemptStatus,
  to: RefundAttemptStatus,
  ctx: AttemptResolutionContext = {},
) => ensureAllowed("refund_attempt", from, to, checkRefundAttemptTransition(from, to, ctx));

export type InboxTransitionContext = { leaseExpired?: boolean };
const INBOX_ALLOWED: Record<IntegrationEventStatus, readonly IntegrationEventStatus[]> = {
  received: ["processing"],
  processing: ["processed", "failed", "processing"],
  failed: ["processing"],
  processed: [],
};

function checkIntegrationEventTransition(
  from: IntegrationEventStatus,
  to: IntegrationEventStatus,
  ctx: InboxTransitionContext,
): TransitionCheck {
  if (!INBOX_ALLOWED[from].includes(to)) {
    return deny("Transition not permitted by Webhook Inbox state machine");
  }
  if (from === "processing" && to === "processing" && ctx.leaseExpired !== true) {
    return deny("Cannot reclaim processing lease before locked_until expires");
  }
  return ok;
}

export const canTransitionIntegrationEvent = (
  from: IntegrationEventStatus,
  to: IntegrationEventStatus,
  ctx: InboxTransitionContext = {},
) => checkIntegrationEventTransition(from, to, ctx).allowed;

export const assertIntegrationEventTransition = (
  from: IntegrationEventStatus,
  to: IntegrationEventStatus,
  ctx: InboxTransitionContext = {},
) =>
  ensureAllowed("integration_event", from, to, checkIntegrationEventTransition(from, to, ctx));

export type DisplayOrderStatus =
  | "completed"
  | "exception"
  | "cancelled"
  | "pending_confirmation"
  | "in_progress";

export function deriveDisplayOrderStatus(params: {
  orderStatus: OrderStatus;
  fulfillmentStatus: FulfillmentStatus;
  paymentStatus: PaymentStatus;
}): DisplayOrderStatus {
  const { orderStatus, fulfillmentStatus, paymentStatus } = params;
  if (orderStatus === "exception") return "exception";
  if (orderStatus === "cancelled") return "cancelled";
  if (orderStatus === "confirmed" && fulfillmentStatus === "delivered" && paymentStatus === "paid") {
    return "completed";
  }
  if (orderStatus === "pending_confirmation") return "pending_confirmation";
  return "in_progress";
}
