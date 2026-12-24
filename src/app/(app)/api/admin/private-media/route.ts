import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth/get-current-user";
import { readFromPrivateBucket } from "@/lib/storage/private-bucket";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function detectContentType(key: string): string {
  const lower = key.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export async function GET(req: Request) {
  try {
    await requireAdmin(req);
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
      { status: err?.statusCode ?? 403 },
    );
  }

  const key = new URL(req.url).searchParams.get("key")?.trim() ?? "";
  if (!key) {
    return NextResponse.json({ message: "Missing key query parameter" }, { status: 400 });
  }

  try {
    const buffer = await readFromPrivateBucket(key);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": detectContentType(key),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch (err: any) {
    const msg = err instanceof Error ? err.message : "Not found";
    const status = msg.includes("Invalid") ? 400 : 404;
    return NextResponse.json({ message: msg }, { status });
  }
}
