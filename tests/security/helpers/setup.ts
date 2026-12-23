export const BASE_URL =
  process.env.TEST_SERVER_URL?.replace(/\/+$/, "") || "http://localhost:3344";

export async function apiFetch(
  path: string,
  options: RequestInit & { cookie?: string } = {},
): Promise<Response> {
  const { cookie, headers, ...rest } = options;
  return fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(headers ?? {}),
    },
  });
}

export async function loginAs(
  email: string,
  password: string,
): Promise<{ cookie: string; user: any }> {
  const res = await fetch(`${BASE_URL}/api/users/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    throw new Error(`Login failed for ${email}: HTTP ${res.status}`);
  }

  const rawSetCookie = res.headers.get("set-cookie") ?? "";
  const cookiePair = rawSetCookie.split(";")[0] ?? "";
  const data = (await res.json()) as { user: any };
  return { cookie: cookiePair, user: data.user };
}
