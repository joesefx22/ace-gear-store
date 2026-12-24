import type { CollectionOverride } from "@payloadcms/plugin-ecommerce/types";
import type { Access, Field } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";
import { GUEST_CART_COOKIE, hashSecretToken, readCookieFromHeader } from "@/lib/auth/guest-tokens";

const cartOwnerOrGuestAccess: Access = ({ req }) => {
  if (req.user) {
    if (isAdmin({ req })) return true;
    return { customer: { equals: req.user.id } } as any;
  }
  const rawGuestToken = readCookieFromHeader(req.headers?.get?.("cookie"), GUEST_CART_COOKIE);
  if (rawGuestToken && rawGuestToken.length >= 32) {
    return { guestSecretHash: { equals: hashSecretToken(rawGuestToken) } } as any;
  }
  return false;
};

export const Carts: CollectionOverride = ({ defaultCollection }) => {
  const fields = ((defaultCollection.fields ?? []) as Field[]).map((fld) =>
    (fld as { name?: string }).name === "currency" ? ({ ...fld, defaultValue: "EGP", options: ["EGP"] } as Field) : fld,
  );
  fields.push({
    name: "guestSecretHash",
    type: "text",
    index: true,
    admin: { hidden: true, readOnly: true },
    access: { read: ({ req }) => isAdmin({ req }), create: ({ req }) => isAdmin({ req }), update: ({ req }) => isAdmin({ req }) },
  });

  return {
    ...defaultCollection,
    fields,
    access: {
      read: cartOwnerOrGuestAccess,
      create: ({ req }) => Boolean(req.user),
      update: cartOwnerOrGuestAccess,
      delete: cartOwnerOrGuestAccess,
      admin: isAdmin,
    },
    admin: { ...(defaultCollection.admin ?? {}), group: "مخفي", hidden: true },
  };
};
