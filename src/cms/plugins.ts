import { ecommercePlugin } from "@payloadcms/plugin-ecommerce";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";

import type { Plugin } from "payload";

import { Addresses, Carts, Orders, Products, Variants } from "@/cms/collections";
import { isAdmin } from "@/cms/collections/base-fields";
import { publicEnv } from "@/lib/env/public";
import { getServerEnv } from "@/lib/env/server";

const serverEnv = getServerEnv();

export const plugins: Plugin[] = [
  vercelBlobStorage({
    enabled: Boolean(serverEnv.BLOB_TOKEN),
    token: serverEnv.BLOB_TOKEN,
    addRandomSuffix: true,
    collections: {
      "media-assets": {
        prefix: `${serverEnv.BUCKET_PREFIX}/media`,
        ...(publicEnv.BLOB_URL ? { disablePayloadAccessControl: true } : {}),
      },
      media3d: {
        prefix: `${serverEnv.BUCKET_PREFIX}/media3d`,
        ...(publicEnv.BLOB_URL ? { disablePayloadAccessControl: true } : {}),
      },
    },
  }),

  ecommercePlugin({
    access: {
      isAdmin,
      adminOnlyFieldAccess: isAdmin,
      isDocumentOwner: ({ req: { user } }) => {
        if (!user) return false;
        if (isAdmin({ req: { user } as any })) return true;
        return { customer: { equals: user.id } };
      },
      adminOrPublishedStatus: ({ req }) => {
        if (isAdmin({ req })) return true;
        return { _status: { equals: "published" } };
      },
    },
    customers: { slug: "users" },
    inventory: false,
    transactions: false,
    products: {
      productsCollectionOverride: Products,
      variants: { variantsCollectionOverride: Variants },
    },
    orders: { ordersCollectionOverride: Orders },
    carts: { cartsCollectionOverride: Carts },
    addresses: { addressesCollectionOverride: Addresses },
  } as Parameters<typeof ecommercePlugin>[0]),
];
