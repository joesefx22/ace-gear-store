import { apiFetch } from "./setup";

export async function getJson<T = unknown>(
  path: string,
  cookie?: string,
): Promise<{ status: number; data: T }> {
  const res = await apiFetch(path, { method: "GET", cookie });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

export async function postJsonApi<T = unknown>(
  path: string,
  body: Record<string, unknown>,
  cookie?: string,
): Promise<{ status: number; data: T; setCookie: string }> {
  const res = await apiFetch(path, {
    method: "POST",
    cookie,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return {
    status: res.status,
    data,
    setCookie: res.headers.get("set-cookie") ?? "",
  };
}
