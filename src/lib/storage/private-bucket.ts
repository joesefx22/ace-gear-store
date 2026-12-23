import "server-only";

import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { getServerEnv } from "@/lib/env/server";

export type PrivateUploadScope = "instapay-proofs" | "c2b-sell-photos";
export const PRIVATE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

const ALLOWED_SIGNATURES: Array<{
  mime: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
  match: (buf: Buffer) => boolean;
}> = [
  {
    mime: "image/jpeg",
    ext: "jpg",
    match: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    mime: "image/png",
    ext: "png",
    match: (b) =>
      b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  {
    mime: "image/webp",
    ext: "webp",
    match: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString("ascii") === "RIFF" &&
      b.subarray(8, 12).toString("ascii") === "WEBP",
  },
];

export type ValidatedPrivateImage = {
  buffer: Buffer;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
  sizeBytes: number;
  sha256: string;
};

export function validatePrivateImageBuffer(buffer: Buffer): ValidatedPrivateImage {
  if (!buffer || buffer.length === 0) throw new Error("Uploaded file is empty.");
  if (buffer.length > PRIVATE_UPLOAD_MAX_BYTES) {
    throw new Error("File exceeds the 5MB maximum size limit.");
  }
  const matched = ALLOWED_SIGNATURES.find((sig) => sig.match(buffer));
  if (!matched) {
    throw new Error("Unsupported file content. Only valid JPEG, PNG, or WebP images are allowed.");
  }
  return {
    buffer,
    mimeType: matched.mime,
    ext: matched.ext,
    sizeBytes: buffer.length,
    sha256: createHash("sha256").update(buffer).digest("hex"),
  };
}

function getLocalPrivateDir(): string {
  return path.resolve(process.cwd(), ".private-storage");
}

function assertSafeStorageKey(storageKey: string): string {
  const cleaned = storageKey.replace(/^\/+/, "");
  if (
    cleaned.includes("..") ||
    !/^(instapay-proofs|c2b-sell-photos)\/[a-zA-Z0-9/_.-]+$/.test(cleaned)
  ) {
    throw new Error("Invalid private storage key");
  }
  return cleaned;
}

function signS3Headers(params: {
  method: "PUT" | "GET";
  endpointUrl: string;
  bucket: string;
  key: string;
  accessKey: string;
  secretKey: string;
  payloadHash: string;
  contentType?: string;
}) {
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";

  const base = params.endpointUrl.replace(/\/+$/, "");
  const fullUrl = new URL(`${base}/${params.bucket}/${params.key}`);
  const headerMap: Record<string, string> = {
    host: fullUrl.host,
    "x-amz-content-sha256": params.payloadHash,
    "x-amz-date": amzDate,
    ...(params.contentType ? { "content-type": params.contentType } : {}),
  };

  const sortedKeys = Object.keys(headerMap).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headerMap[k]}\n`).join("");
  const signedHeaders = sortedKeys.join(";");
  const canonicalRequest = [
    params.method,
    fullUrl.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    params.payloadHash,
  ].join("\n");
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n");

  const hmac = (key: Buffer | string, data: string) =>
    createHmac("sha256", key).update(data).digest();
  const kSigning = hmac(
    hmac(hmac(hmac(`AWS4${params.secretKey}`, dateStamp), region), service),
    "aws4_request",
  );
  const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  return {
    url: fullUrl.toString(),
    headers: {
      ...headerMap,
      Authorization: `AWS4-HMAC-SHA256 Credential=${params.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

export async function uploadToPrivateBucket(params: {
  scope: PrivateUploadScope;
  ownerId: number | string;
  buffer: Buffer;
}) {
  const validated = validatePrivateImageBuffer(params.buffer);
  const storageKey = `${params.scope}/${params.ownerId}/${randomUUID()}.${validated.ext}`;
  const env = getServerEnv();

  if (
    env.PRIVATE_STORAGE_BUCKET &&
    env.PRIVATE_STORAGE_URL &&
    env.PRIVATE_STORAGE_KEY &&
    env.PRIVATE_STORAGE_SECRET
  ) {
    const signed = signS3Headers({
      method: "PUT",
      endpointUrl: env.PRIVATE_STORAGE_URL,
      bucket: env.PRIVATE_STORAGE_BUCKET,
      key: storageKey,
      accessKey: env.PRIVATE_STORAGE_KEY,
      secretKey: env.PRIVATE_STORAGE_SECRET,
      payloadHash: validated.sha256,
      contentType: validated.mimeType,
    });
    const res = await fetch(signed.url, {
      method: "PUT",
      headers: signed.headers,
      body: new Uint8Array(validated.buffer),
    });
    if (!res.ok) throw new Error(`Private bucket upload failed (${res.status})`);
  } else {
    if (env.NODE_ENV === "production") {
      throw new Error("PRIVATE_STORAGE_* credentials are required in production.");
    }
    const fullPath = path.join(getLocalPrivateDir(), storageKey);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, validated.buffer);
  }

  return {
    storageKey,
    mimeType: validated.mimeType,
    sizeBytes: validated.sizeBytes,
    sha256: validated.sha256,
  };
}

export async function readFromPrivateBucket(storageKey: string): Promise<Buffer> {
  const safeKey = assertSafeStorageKey(storageKey);
  const env = getServerEnv();
  if (
    env.PRIVATE_STORAGE_BUCKET &&
    env.PRIVATE_STORAGE_URL &&
    env.PRIVATE_STORAGE_KEY &&
    env.PRIVATE_STORAGE_SECRET
  ) {
    const signed = signS3Headers({
      method: "GET",
      endpointUrl: env.PRIVATE_STORAGE_URL,
      bucket: env.PRIVATE_STORAGE_BUCKET,
      key: safeKey,
      accessKey: env.PRIVATE_STORAGE_KEY,
      secretKey: env.PRIVATE_STORAGE_SECRET,
      payloadHash: createHash("sha256").update("").digest("hex"),
    });
    const res = await fetch(signed.url, { method: "GET", headers: signed.headers });
    if (!res.ok) throw new Error(`Private object fetch failed (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }
  return readFile(path.join(getLocalPrivateDir(), safeKey));
}
