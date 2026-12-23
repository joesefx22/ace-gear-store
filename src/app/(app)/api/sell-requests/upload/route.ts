import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { requireUser } from "@/lib/auth/get-current-user";
import { logger } from "@/lib/core/logger";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { uploadToPrivateBucket } from "@/lib/storage/private-bucket";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`sell-upload:${ip}`, RATE_LIMITS.sellUpload);
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many uploads" }, { status: 429 });
  }

  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { message: "Expected multipart/form-data" },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ message: "Image file is required" }, { status: 400 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadToPrivateBucket({
      scope: "c2b-sell-photos",
      ownerId: user.id,
      buffer,
    });

    const payload = await getPayload({ config: configPromise });
    const record = await payload.create({
      collection: "private-sell-request-media",
      overrideAccess: true,
      data: {
        ownerUser: Number(user.id),
        privateStorageKey: uploaded.storageKey,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        sha256: uploaded.sha256,
      } as any,
    });

    return NextResponse.json(
      {
        id: Number(record.id),
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
      },
      { status: 201 },
    );
  } catch (err: any) {
    logger.error({ err, userId: user.id }, "Private C2B photo upload failed");
    return NextResponse.json(
      { message: err?.message ?? "Upload failed" },
      { status: 400 },
    );
  }
}
