import type { PayloadRequest } from "payload";

import { logger } from "@/lib/core/logger";

type AuditInput = {
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  requestId?: string;
};

const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "secret",
  "hmac",
  "card_token",
  "pan",
  "authorization",
  "guestAccessTokenHash",
  "guestSecretHash",
]);

function redactObject(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => redactObject(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEYS.has(k) ? "[REDACTED]" : redactObject(v, depth + 1);
  }
  return out;
}

export async function logAudit(
  req: Pick<PayloadRequest, "payload"> &
    Partial<Pick<PayloadRequest, "user" | "headers" | "transactionID">>,
  input: AuditInput,
): Promise<void> {
  try {
    const ip = req.headers?.get?.("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    await req.payload.create({
      collection: "audit-logs",
      data: {
        actor: req.user?.id ?? undefined,
        actorEmail: req.user?.email ?? undefined,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        beforeRedacted: input.before !== undefined ? redactObject(input.before) : null,
        afterRedacted: input.after !== undefined ? redactObject(input.after) : null,
        requestId: input.requestId ?? null,
        ip,
      } as any,
      req: req as PayloadRequest,
      overrideAccess: true,
      depth: 0,
    });
  } catch (err) {
    logger.error(
      { err, action: input.action, entity: input.entity, entityId: input.entityId },
      "Audit log write failed",
    );
  }
}
