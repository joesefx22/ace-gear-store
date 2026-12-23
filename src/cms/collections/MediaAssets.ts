import path from "node:path";
import { fileURLToPath } from "node:url";

import type { CollectionConfig } from "payload";

import { adminOnlyAccess } from "@/cms/collections/base-fields";
import { mediaTransformUploadHook } from "@/cms/collections/hooks";
import { getServerEnv } from "@/lib/env/server";

export const MediaAssets: CollectionConfig = {
  slug: "media-assets",
  admin: { group: "المحتوى", useAsTitle: "filename", defaultColumns: ["filename", "alt", "visibility", "mimeType", "updatedAt"] },
  access: { ...adminOnlyAccess, read: () => true },
  hooks: { beforeChange: [mediaTransformUploadHook] },
  fields: [
    { name: "alt", type: "text", required: true, localized: true },
    { name: "visibility", type: "select", required: true, defaultValue: "public", options: [{ label: "Public", value: "public" }], admin: { readOnly: true, position: "sidebar" } },
  ],
  upload: getServerEnv().BLOB_TOKEN
    ? { mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/svg+xml", "video/mp4"] }
    : {
        mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/svg+xml", "video/mp4"],
        staticDir: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../public/media"),
      },
};
