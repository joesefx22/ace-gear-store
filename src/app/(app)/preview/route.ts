import { timingSafeEqual } from "node:crypto";

import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/get-current-user";
import { getServerEnv } from "@/lib/env/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const path = searchParams.get("path");
  const secret = searchParams.get("previewSecret") ?? "";
  const expected = getServerEnv().PREVIEW_SECRET;

  if (!expected || !safeEqual(secret, expected)) {
    return new Response("Forbidden", { status: 403 });
  }

  if (!path || !path.startsWith("/") || path.startsWith("//")) {
    return new Response("Invalid relative path", { status: 400 });
  }

  const user = await getCurrentUser(req);
  const draft = await draftMode();

  if (!user || !user.roles?.includes("admin")) {
    draft.disable();
    return new Response("Forbidden", { status: 403 });
  }

  draft.enable();
  const productPreviewMatch = /^\/(ar|en)\/product\/(.+)$/.exec(path);
  if (productPreviewMatch) {
    redirect(`/${productPreviewMatch[1]}/preview/product/${productPreviewMatch[2]}`);
  }
  redirect(path);
}
