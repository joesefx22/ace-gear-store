import path from "node:path";
import { fileURLToPath } from "node:url";

import type { CollectionBeforeChangeHook, CollectionConfig } from "payload";

import { adminOnlyAccess } from "@/cms/collections/base-fields";
import { getServerEnv } from "@/lib/env/server";

const GLB_MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED_GLB_MIME = new Set(["model/gltf-binary", "application/octet-stream"]);

const validateGlbUpload: CollectionBeforeChangeHook = async ({ req, data }) => {
  const file = (req as any).file;
  if (!file) return data;
  if (!String(file.filename || "").toLowerCase().endsWith(".glb")) throw new Error("Only .glb files are allowed.");
  if (file.mimetype && !ALLOWED_GLB_MIME.has(file.mimetype)) throw new Error(`Unsupported MIME type: ${file.mimetype}`);
  if (typeof file.size === "number" && file.size > GLB_MAX_BYTES) throw new Error("3D model exceeds the 20MB size limit.");
  if (file.data && file.data.length >= 4 && file.data.subarray(0, 4).toString("ascii") !== "glTF") {
    throw new Error("Invalid .glb binary header (missing glTF magic bytes).");
  }
  return data;
};

export const Media3D: CollectionConfig = {
  slug: "media3d",
  admin: { group: "المحتوى" },
  access: { ...adminOnlyAccess, read: () => true },
  hooks: { beforeChange: [validateGlbUpload] },
  fields: [{ name: "alt", type: "text", required: true, localized: true }],
  upload: {
    mimeTypes: ["model/gltf-binary", "application/octet-stream"],
    staticDir: getServerEnv().BLOB_TOKEN ? undefined : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../public/media3d"),
  },
};
