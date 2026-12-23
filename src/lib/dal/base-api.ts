import { safeRevalidateTag } from "@/cms/collections/hooks";
import { publicEnv } from "@/lib/env/public";

type FetchApiOptions = {
  tag?: string;
  revalidateSeconds?: number;
  params?: Record<string, string | number | boolean | null | undefined>;
  select?: Record<string, true>;
  expect?: "docs" | "first" | "json";
  req?: Request;
};

export default class BaseApi {
  private static buildApiUrl(
    path: string,
    params?: FetchApiOptions["params"],
    select?: FetchApiOptions["select"],
  ): string {
    const qs = new URLSearchParams();
    qs.set("pagination", "false");
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null) qs.set(k, String(v));
      }
    }
    if (select) {
      for (const k of Object.keys(select)) qs.set(`select[${k}]`, "true");
    }
    if (!qs.has("limit")) qs.set("limit", "100");
    return `${publicEnv.SERVER_URL}/api/${path}?${qs.toString()}`;
  }

  private static async parseApiResponse<T>(
    res: Response,
    url: string,
    expect?: "docs" | "first" | "json",
  ): Promise<T> {
    if (!res.ok) throw new Error(`fetchApi failed: ${res.status} ${url}`);
    const json = await res.json();
    if (expect === "json") return json as T;
    if (expect === "first") return (json.docs?.[0] ?? null) as T;
    return (json.docs ?? []) as T;
  }

  static async fetchApi<T>(
    path: string,
    { tag, revalidateSeconds = 60, params, select, expect, req }: FetchApiOptions = {},
  ): Promise<T> {
    const url = BaseApi.buildApiUrl(path, params, select);
    const cookie = req?.headers.get("cookie") ?? "";
    if (!tag) {
      const res = await fetch(url, {
        cache: "no-store",
        headers: cookie ? { cookie } : undefined,
      });
      return BaseApi.parseApiResponse<T>(res, url, expect);
    }
    const res = await fetch(url, {
      next: { revalidate: revalidateSeconds, tags: [safeRevalidateTag(tag)] },
    });
    return BaseApi.parseApiResponse<T>(res, url, expect);
  }
}
