import { cache } from "react";

import { getPayload } from "payload";

import configPromise from "@payload-config";

export type AuthUser = {
  id: number;
  email: string;
  name?: string | null;
  roles: ("admin" | "customer")[];
  collection: "users";
  [key: string]: unknown;
};

/**
 * Single authoritative session resolver via Payload auth.
 * Never trusts `ace_auth` visual hint cookie — always verifies HttpOnly payload token.
 */
export async function getCurrentUser(req: Request): Promise<AuthUser | null> {
  try {
    const cookieHeader = req.headers.get("cookie") ?? "";
    if (!cookieHeader.includes("-token=")) return null;

    const payload = await getPayload({ config: configPromise });
    const { user } = await payload.auth({ headers: req.headers });
    if (!user) return null;

    return user as unknown as AuthUser;
  } catch {
    return null;
  }
}

export const getCachedServerUser = cache(
  async (cookieHeader: string): Promise<AuthUser | null> => {
    if (!cookieHeader.includes("-token=")) return null;
    const req = new Request("http://local", {
      headers: { cookie: cookieHeader },
    });
    return getCurrentUser(req);
  },
);

export async function requireUser(req: Request): Promise<AuthUser> {
  const user = await getCurrentUser(req);
  if (!user) throw Object.assign(new Error("UNAUTHORIZED"), { statusCode: 401 });
  return user;
}

export async function requireAdmin(req: Request): Promise<AuthUser> {
  const user = await requireUser(req);
  if (!Array.isArray(user.roles) || !user.roles.includes("admin")) {
    throw Object.assign(new Error("FORBIDDEN"), { statusCode: 403 });
  }
  return user;
}
