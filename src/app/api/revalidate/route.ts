import { timingSafeEqual } from "node:crypto";

import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getPayload } from "payload";
import { z } from "zod";

import configPromise from "@payload-config";

import { safeRevalidateTag } from "@/cms/collections/hooks";
import { logger } from "@/lib/core/logger";
import { syncProductSearchDocuments } from "@/lib/core/search-sync";
import { getServerEnv } from "@/lib/env/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const revalidatePayloadSchema = z.object({
  event: z.string().trim().min(1).max(120).optional(),
  tags: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
  paths: z.array(z.string().trim().min(1).max(500)).max(100).optional(),
  syncSearchProductIds: z
    .array(z.coerce.number().int().positive())
    .max(100)
    .optional(),
});

function resolveExpectedSecret(): string {
  if (process.env.NODE_ENV === "test") {
    return (process.env.REVALIDATE_SECRET ?? "").trim();
  }
  return getServerEnv().REVALIDATE_SECRET.trim();
}

function isTimingSafeBearerMatch(authHeader: string, secret: string): boolean {
  const expectedHeader = `Bearer ${secret}`;
  const a = Buffer.from(authHeader, "utf8");
  const b = Buffer.from(expectedHeader, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function isSafePath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !/[\r\n]/.test(path);
}

export async function POST(req: Request) {
  const expectedSecret = resolveExpectedSecret();
  if (!expectedSecret) {
    logger.error("REVALIDATE_SECRET is not configured (fail-closed)");
    return NextResponse.json(
      { error: "Revalidation service is not configured" },
      { status: 503 },
    );
  }

  const authHeader = req.headers.get("authorization") ?? "";
  if (!isTimingSafeBearerMatch(authHeader, expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = revalidatePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request payload",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  const { event, tags = [], paths = [], syncSearchProductIds = [] } = parsed.data;

  const uniqueTags = Array.from(new Set(tags));
  const revalidatedTags: string[] = [];
  for (const tag of uniqueTags) {
    const safeTag = safeRevalidateTag(tag);
    revalidateTag(safeTag, "max");
    revalidatedTags.push(safeTag);
  }

  const uniquePaths = Array.from(new Set(paths)).filter(isSafePath);
  const revalidatedPaths: string[] = [];
  for (const p of uniquePaths) {
    revalidatePath(p);
    revalidatedPaths.push(p);
  }

  const uniqueProductIds = Array.from(new Set(syncSearchProductIds));
  const syncedSearchProductIds: number[] = [];
  const failedSearchProductIds: number[] = [];

  if (uniqueProductIds.length > 0) {
    const payload = await getPayload({ config: configPromise });
    for (const productId of uniqueProductIds) {
      try {
        await syncProductSearchDocuments(payload, productId);
        syncedSearchProductIds.push(productId);
      } catch (err) {
        logger.error(
          { err, productId, event },
          "Failed to sync product search documents during revalidation",
        );
        failedSearchProductIds.push(productId);
      }
    }
  }

  return NextResponse.json({
    ok: failedSearchProductIds.length === 0,
    event: event ?? null,
    revalidatedTags,
    revalidatedPaths,
    syncedSearchProductIds,
    ...(failedSearchProductIds.length > 0 ? { failedSearchProductIds } : {}),
  });
}
