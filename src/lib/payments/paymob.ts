import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { logger } from "@/lib/core/logger";
import { type MinorAmount, parseMinorUnits, toSafePaymobCents } from "@/lib/core/money";
import { publicEnv } from "@/lib/env/public";
import { getServerEnv } from "@/lib/env/server";

const PAYMOB_INTENTION_URL = "https://accept.paymob.com/v1/intention/";
const PAYMOB_ACCEPT_BASE = "https://accept.paymob.com/api";
const PAYMOB_UNIFIED_CHECKOUT_BASE = "https://accept.paymob.com/unifiedcheckout/";
const PAYMOB_TIMEOUT_MS = 12_000;

export class PaymobGatewayError extends Error {
  constructor(
    public readonly kind: "timeout_or_ambiguous" | "definitive_rejection" | "config_error",
    message: string,
    public readonly httpStatus?: number,
  ) {
    super(message);
    this.name = "PaymobGatewayError";
  }
}

export type PaymobBillingData = {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  apartment?: string;
  floor?: string;
  street?: string;
  building?: string;
  city?: string;
  country?: string;
  state?: string;
};

export type PaymobIntentionItem = {
  name: string;
  amount: number;
  quantity: number;
  description?: string;
};

function getPaymobCredentials() {
  const env = getServerEnv();
  if (!env.PAYMOB_SECRET_KEY || !env.PAYMOB_PUBLIC_KEY || !env.PAYMOB_INTEGRATION_ID) {
    throw new PaymobGatewayError("config_error", "Paymob Intention API credentials missing.");
  }
  return {
    secretKey: env.PAYMOB_SECRET_KEY,
    publicKey: env.PAYMOB_PUBLIC_KEY,
    apiKey: env.PAYMOB_API_KEY,
    integrationId: Number(env.PAYMOB_INTEGRATION_ID),
  };
}

export async function createPaymobIntention(params: {
  internalReference: string;
  amountMinor: MinorAmount;
  billingData: PaymobBillingData;
  items: PaymobIntentionItem[];
  redirectionUrl: string;
  notificationUrl: string;
}) {
  const { secretKey, publicKey, integrationId } = getPaymobCredentials();
  const payload = {
    amount: toSafePaymobCents(params.amountMinor),
    currency: "EGP",
    payment_methods: [integrationId],
    special_reference: params.internalReference,
    items: params.items,
    billing_data: {
      apartment: "NA",
      floor: "NA",
      street: "NA",
      building: "NA",
      city: "Cairo",
      country: "EG",
      state: "NA",
      ...params.billingData,
    },
    redirection_url: params.redirectionUrl,
    notification_url: params.notificationUrl,
  };

  let res: Response;
  try {
    res = await fetch(PAYMOB_INTENTION_URL, {
      method: "POST",
      headers: { Authorization: `Token ${secretKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(PAYMOB_TIMEOUT_MS),
    });
  } catch (err) {
    logger.error({ err, internalReference: params.internalReference }, "Paymob intention timeout");
    throw new PaymobGatewayError("timeout_or_ambiguous", "Paymob request timed out");
  }

  if (res.status >= 500 || res.status === 408 || res.status === 429) {
    throw new PaymobGatewayError(
      "timeout_or_ambiguous",
      `Paymob returned transient status ${res.status}`,
      res.status,
    );
  }
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new PaymobGatewayError(
      "definitive_rejection",
      `Paymob rejected intention (${res.status})`,
      res.status,
    );
  }

  const paymobIntentionId = String(body.id ?? "");
  const paymobOrderId = String(body.intention_order_id ?? body.order_id ?? "");
  const clientSecret = String(body.client_secret ?? "");
  if (!paymobIntentionId || !clientSecret) {
    throw new PaymobGatewayError(
      "timeout_or_ambiguous",
      "Missing id or client_secret in Paymob response",
      res.status,
    );
  }
  return {
    paymobIntentionId,
    paymobOrderId,
    clientSecret,
    checkoutUrl: `${PAYMOB_UNIFIED_CHECKOUT_BASE}?publicKey=${encodeURIComponent(publicKey)}&clientSecret=${encodeURIComponent(clientSecret)}`,
  };
}

async function getAcceptAuthToken(): Promise<string> {
  const { apiKey } = getPaymobCredentials();
  if (!apiKey) {
    throw new PaymobGatewayError("config_error", "PAYMOB_API_KEY required for Inquiry/Refund.");
  }
  let res: Response;
  try {
    res = await fetch(`${PAYMOB_ACCEPT_BASE}/auth/tokens`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey }),
      signal: AbortSignal.timeout(PAYMOB_TIMEOUT_MS),
    });
  } catch {
    throw new PaymobGatewayError("timeout_or_ambiguous", "Paymob auth token timed out");
  }
  if (!res.ok) {
    throw new PaymobGatewayError(
      res.status >= 500 ? "timeout_or_ambiguous" : "definitive_rejection",
      `Paymob auth failed (${res.status})`,
      res.status,
    );
  }
  const data = (await res.json()) as { token?: string };
  if (!data.token) throw new PaymobGatewayError("timeout_or_ambiguous", "Missing auth token");
  return data.token;
}

export async function inquirePaymobTransaction(params: {
  merchantOrderId?: string | null;
  paymobOrderId?: string | null;
}) {
  const authToken = await getAcceptAuthToken();
  let res: Response;
  try {
    res = await fetch(`${PAYMOB_ACCEPT_BASE}/ecommerce/orders/transaction_inquiry`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(params.merchantOrderId ? { merchant_order_id: params.merchantOrderId } : {}),
        ...(params.paymobOrderId ? { order_id: params.paymobOrderId } : {}),
      }),
      signal: AbortSignal.timeout(PAYMOB_TIMEOUT_MS),
    });
  } catch {
    throw new PaymobGatewayError("timeout_or_ambiguous", "Paymob inquiry timed out");
  }

  if (res.status === 404) return { found: false as const };
  if (!res.ok) {
    throw new PaymobGatewayError(
      res.status >= 500 ? "timeout_or_ambiguous" : "definitive_rejection",
      `Inquiry failed (${res.status})`,
      res.status,
    );
  }

  const obj = (await res.json()) as Record<string, any>;
  if (!obj || !obj.id) return { found: false as const };

  const amountCents = Number(obj.amount_cents ?? 0);
  const isCaptured =
    Boolean(obj.is_captured) || (Boolean(obj.success) && !obj.pending && !obj.is_auth);
  const reportedCaptured =
    obj.captured_amount !== undefined && obj.captured_amount !== null
      ? Number(obj.captured_amount)
      : isCaptured
        ? amountCents
        : 0;

  return {
    found: true as const,
    transactionId: String(obj.id),
    paymobOrderId: String(obj.order?.id ?? params.paymobOrderId ?? ""),
    merchantOrderId: obj.order?.merchant_order_id
      ? String(obj.order.merchant_order_id)
      : (params.merchantOrderId ?? null),
    success: Boolean(obj.success),
    pending: Boolean(obj.pending),
    isCaptured,
    capturedAmountMinor: parseMinorUnits(reportedCaptured),
    isRefunded: Boolean(obj.is_refunded),
    refundedAmountMinor: parseMinorUnits(Number(obj.refunded_amount_cents ?? 0)),
    isVoided: Boolean(obj.is_voided),
    currency: String(obj.currency ?? "EGP").toUpperCase(),
  };
}

export async function dispatchPaymobGatewayRefund(params: {
  providerTransactionId: string;
  amountMinor: MinorAmount;
}) {
  const authToken = await getAcceptAuthToken();
  let res: Response;
  try {
    res = await fetch(`${PAYMOB_ACCEPT_BASE}/acceptance/void_refund/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        auth_token: authToken,
        transaction_id: params.providerTransactionId,
        amount_cents: toSafePaymobCents(params.amountMinor),
      }),
      signal: AbortSignal.timeout(PAYMOB_TIMEOUT_MS),
    });
  } catch {
    throw new PaymobGatewayError("timeout_or_ambiguous", "Paymob refund timed out");
  }
  if (res.status >= 500 || res.status === 408 || res.status === 429) {
    throw new PaymobGatewayError(
      "timeout_or_ambiguous",
      `Transient refund status ${res.status}`,
      res.status,
    );
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    throw new PaymobGatewayError(
      "definitive_rejection",
      `Paymob rejected refund (${res.status})`,
      res.status,
    );
  }
  return {
    providerRefundId: String(data.id ?? `${params.providerTransactionId}-ref-${Date.now()}`),
    succeededImmediately: Boolean(data.success && data.is_refunded),
  };
}

export const PAYMOB_TRANSACTION_HMAC_FIELDS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
] as const;

function getNestedValue(obj: Record<string, unknown>, dotPath: string): unknown {
  return dotPath.split(".").reduce<unknown>(
    (acc, key) =>
      acc && typeof acc === "object" ? (acc as Record<string, unknown>)[key] : undefined,
    obj,
  );
}

export function computePaymobTransactionHmac(
  transactionObj: Record<string, unknown>,
  hmacSecret: string,
): string {
  const concatenated = PAYMOB_TRANSACTION_HMAC_FIELDS.map((field) => {
    const val = getNestedValue(transactionObj, field);
    return val === undefined || val === null ? "" : String(val);
  }).join("");
  return createHmac("sha512", hmacSecret).update(concatenated, "utf8").digest("hex");
}

export function verifyPaymobTransactionHmac(
  transactionObj: Record<string, unknown>,
  receivedHmac: string | null | undefined,
  hmacSecretOverride?: string,
): boolean {
  if (!receivedHmac) return false;
  const secret = hmacSecretOverride ?? getServerEnv().PAYMOB_HMAC_SECRET;
  if (!secret) return false;
  const computed = computePaymobTransactionHmac(transactionObj, secret);
  const a = Buffer.from(computed.toLowerCase(), "utf8");
  const b = Buffer.from(receivedHmac.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isPaymobTransactionCaptured(obj: {
  success: boolean;
  pending?: boolean;
  is_voided?: boolean;
  is_auth?: boolean;
  is_capture?: boolean;
  is_captured?: boolean;
  is_standalone_payment?: boolean;
  captured_amount?: number;
}): boolean {
  if (!obj.success || obj.pending || obj.is_voided) return false;
  if (obj.is_captured || obj.is_capture) return true;
  if (typeof obj.captured_amount === "number" && obj.captured_amount > 0) return true;
  // Standard Paymob Intention/Card/Wallet standalone sale: success=true, pending=false, is_auth=false
  return !obj.is_auth && obj.is_standalone_payment !== false;
}

export function buildRedactedPaymobAudit(params: {
  rawBody: string;
  eventType: string;
  obj: {
    id: string;
    success: boolean;
    pending: boolean;
    is_auth?: boolean;
    is_capture?: boolean;
    is_captured?: boolean;
    is_standalone_payment?: boolean;
    captured_amount?: number;
    amount_cents: number;
    is_refunded: boolean;
    refunded_amount_cents: number;
    is_voided: boolean;
    currency: string;
    order: { id: string; merchant_order_id?: string };
  };
}) {
  const { obj, eventType, rawBody } = params;
  const effectiveCaptured = isPaymobTransactionCaptured(obj);
  const reportedCaptured =
    obj.captured_amount !== undefined && obj.captured_amount > 0
      ? obj.captured_amount
      : effectiveCaptured
        ? obj.amount_cents
        : 0;
  const dedupRaw = [
    "paymob",
    eventType.toUpperCase(),
    obj.id,
    String(obj.success),
    String(effectiveCaptured),
    String(reportedCaptured),
    String(obj.is_refunded),
    String(obj.refunded_amount_cents),
    String(obj.is_voided),
  ].join(":");

  return {
    dedupKey: createHash("sha256").update(dedupRaw, "utf8").digest("hex"),
    payloadSha256: createHash("sha256").update(rawBody, "utf8").digest("hex"),
    redactedPayload: {
      eventType: eventType.toUpperCase(),
      providerTransactionId: obj.id,
      paymobOrderId: obj.order.id,
      merchantOrderId: obj.order.merchant_order_id ?? null,
      success: obj.success,
      pending: obj.pending,
      isAuth: Boolean(obj.is_auth),
      isCapture: Boolean(obj.is_capture),
      isStandalonePayment: obj.is_standalone_payment !== false,
      isCaptured: effectiveCaptured,
      capturedAmountCents: reportedCaptured,
      amountCents: obj.amount_cents,
      isRefunded: obj.is_refunded,
      refundedAmountCents: obj.refunded_amount_cents,
      isVoided: obj.is_voided,
      currency: obj.currency.toUpperCase(),
    },
  };
}

export function buildPaymobCallbackUrls(orderId: number, locale: "ar" | "en") {
  const base = publicEnv.BASE_URL.replace(/\/+$/, "");
  return {
    redirectionUrl: `${base}/${locale}/checkout/return?orderId=${orderId}`,
    notificationUrl: `${base}/api/webhook/paymob`,
  };
}
