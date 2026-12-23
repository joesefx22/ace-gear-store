import { createHash } from "node:crypto";

import { revalidateTag } from "next/cache";
import sharp from "sharp";

import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionBeforeChangeHook, PayloadRequest } from "payload";

import { getServerEnv } from "@/lib/env/server";

export const safeRevalidateTag = (input: string): string => {
  const encoded = encodeURIComponent(input).replace(/,/g, "%2C");
  if (encoded.length <= 200) return encoded;
  const hash = createHash("sha256").update(encoded).digest("hex").slice(0, 16);
  return `${encoded.slice(0, 180)}-${hash}`;
};

export const revalidate = (tag: string): void => {
  try { revalidateTag(safeRevalidateTag(tag), "max"); } catch {}
};

export const normalizeFaqs = <T extends { faqs?: unknown }>(data: T | undefined | null): T | undefined | null => {
  if (!data) return data;
  if (Array.isArray(data.faqs)) {
    const filtered = data.faqs.filter((item: any) => item && (Boolean(item.question) || Boolean(item.answer)));
    (data as any).faqs = filtered.length ? filtered : undefined;
  }
  return data;
};

export function makeRevalidateHooks(collection: string, extraTags: string[] = []): {
  afterChange: CollectionAfterChangeHook[];
  afterDelete: CollectionAfterDeleteHook[];
} {
  return {
    afterChange: [
      async ({ doc, previousDoc }) => {
        const newSlug = doc?.slug ? String(doc.slug) : "";
        const prevSlug = previousDoc?.slug ? String(previousDoc.slug) : "";
        if (prevSlug && prevSlug !== newSlug) revalidate(`${collection}-${prevSlug}`);
        if (newSlug) revalidate(`${collection}-${newSlug}`);
        for (const tag of extraTags) revalidate(tag);
        revalidate("sitemap");
        return doc;
      },
    ],
    afterDelete: [
      async ({ doc }) => {
        const slug = doc?.slug ? String(doc.slug) : "";
        if (slug) revalidate(`${collection}-${slug}`);
        for (const tag of extraTags) revalidate(tag);
        revalidate("sitemap");
        return doc;
      },
    ],
  };
}

export const reorderCategoryPositions: CollectionAfterChangeHook = async ({ req, doc, previousDoc }) => {
  const scopedReq = req as PayloadRequest & { __skip_cat_reorder?: boolean };
  if (scopedReq.__skip_cat_reorder) return doc;
  scopedReq.__skip_cat_reorder = true;
  if (!req?.payload || !doc?.id || previousDoc?.position === doc.position) return doc;

  const allRes = await req.payload.find({
    collection: "categories" as any, depth: 0, pagination: false, limit: 500, sort: "position",
    select: { id: true, position: true } as any, req,
  });
  const all = allRes.docs || [];
  const others = all.filter((item: any) => String(item.id) !== String(doc.id));
  const targetPos = Math.max(1, Math.min(Number(doc.position ?? others.length + 1), others.length + 1));

  const next: { id: string; position: number }[] = [];
  let inserted = false;
  for (let i = 0, pos = 1; i <= others.length; i++) {
    if (pos === targetPos && !inserted) { next.push({ id: String(doc.id), position: pos++ }); inserted = true; }
    if (i < others.length) next.push({ id: String((others[i] as any).id), position: pos++ });
  }

  const currentMap = new Map<string, number>();
  for (const row of all as any[]) currentMap.set(String(row.id), Number(row.position ?? 0));
  const changed = next.filter((r) => currentMap.get(r.id) !== r.position);
  if (!changed.length) return doc;

  await Promise.all(changed.map((row) => req.payload.update({ collection: "categories" as any, id: row.id, data: { position: row.position } as any, depth: 0, req })));
  return doc;
};

type UploadFile = { data?: Buffer; mimetype?: string; type?: string; size?: number; filename?: string; originalname?: string; name?: string };

export const mediaTransformUploadHook: CollectionBeforeChangeHook = async ({ req, operation, data }) => {
  if (operation !== "create" && operation !== "update") return data;
  if (!getServerEnv().BLOB_TOKEN && process.env.NODE_ENV === "test") return data;

  const typedReq = req as PayloadRequest & { file?: UploadFile; context?: { _payloadCloudStorage?: { file?: UploadFile } } };
  const file = typedReq.file ?? typedReq.context?._payloadCloudStorage?.file;
  if (!file?.data) return data;

  const mime = file.mimetype || file.type || "";
  if (!mime.startsWith("image/") || mime === "image/webp" || mime === "image/svg+xml") return data;

  const inputName = file.filename || file.originalname || file.name || "image";
  const safeBase = (inputName.split("?")[0].split("#")[0].split("/").pop() || "image").replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9-_]/g, "-");
  const webpName = `${safeBase}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const out = await sharp(file.data).rotate().resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 82, effort: 3 }).toBuffer();
  const meta = await sharp(out).metadata();

  const patch = (target?: UploadFile) => {
    if (!target) return;
    target.data = out; target.mimetype = "image/webp"; target.type = "image/webp"; target.size = out.length;
    target.filename = webpName; target.originalname = webpName; target.name = webpName;
  };
  patch(typedReq.file);
  patch(typedReq.context?._payloadCloudStorage?.file);

  data.filename = webpName; data.mimeType = "image/webp"; data.filesize = out.length; data.width = meta.width; data.height = meta.height;
  return data;
};
