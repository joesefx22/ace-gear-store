import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { handlePaymobWebhookRequest } from "@/lib/payments/webhook-processor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`paymob-webhook:${ip}`, RATE_LIMITS.webhook);
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  const rawBody = await req.text();
  const url = new URL(req.url);
  const queryHmac = url.searchParams.get("hmac");

  const payload = await getPayload({ config: configPromise });
  const result = await handlePaymobWebhookRequest({
    payload,
    req,
    rawBody,
    queryHmac,
  });

  return NextResponse.json(
    { outcome: result.outcome, message: result.message },
    { status: result.httpStatus },
  );
}
