import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const revalidateTagMock = vi.fn();
const revalidatePathMock = vi.fn();
const getPayloadMock = vi.fn();
const syncProductSearchDocumentsMock = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => revalidateTagMock(...args),
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));
vi.mock("payload", () => ({
  getPayload: (...args: unknown[]) => getPayloadMock(...args),
}));
vi.mock("@payload-config", () => ({ default: {} }));
vi.mock("@/lib/core/search-sync", () => ({
  syncProductSearchDocuments: (...args: unknown[]) =>
    syncProductSearchDocumentsMock(...args),
}));
vi.mock("@/lib/core/logger", () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

import { POST } from "@/app/api/revalidate/route";
import { safeRevalidateTag } from "@/cms/collections/hooks";

describe("POST /api/revalidate", () => {
  const originalSecret = process.env.REVALIDATE_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.REVALIDATE_SECRET = "super-secret-revalidate-token-2026";
    getPayloadMock.mockResolvedValue({ __mockPayload: true });
    syncProductSearchDocumentsMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.REVALIDATE_SECRET;
    } else {
      process.env.REVALIDATE_SECRET = originalSecret;
    }
  });

  it("fails closed with 503 when REVALIDATE_SECRET is unset", async () => {
    delete process.env.REVALIDATE_SECRET;

    const req = new Request("http://localhost:3344/api/revalidate", {
      method: "POST",
      headers: {
        authorization: "Bearer anything",
        "content-type": "application/json",
      },
      body: JSON.stringify({ tags: ["products-list"] }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
    expect(revalidateTagMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rejects requests with missing or invalid Bearer secret with 401", async () => {
    const missingAuth = new Request("http://localhost:3344/api/revalidate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tags: ["products-list"] }),
    });
    expect((await POST(missingAuth)).status).toBe(401);

    const wrongAuth = new Request("http://localhost:3344/api/revalidate", {
      method: "POST",
      headers: {
        authorization: "Bearer wrong-secret-value-1234567890123",
        "content-type": "application/json",
      },
      body: JSON.stringify({ tags: ["products-list"] }),
    });
    expect((await POST(wrongAuth)).status).toBe(401);

    expect(revalidateTagMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON or invalid Zod payloads with 400", async () => {
    const badJson = new Request("http://localhost:3344/api/revalidate", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.REVALIDATE_SECRET}`,
        "content-type": "application/json",
      },
      body: "{not-valid-json",
    });
    expect((await POST(badJson)).status).toBe(400);

    const badSchema = new Request("http://localhost:3344/api/revalidate", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.REVALIDATE_SECRET}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ syncSearchProductIds: [-5] }),
    });
    expect((await POST(badSchema)).status).toBe(400);
  });

  it("revalidates tags, safe paths only, and syncs product search documents on valid request", async () => {
    const req = new Request("http://localhost:3344/api/revalidate", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.REVALIDATE_SECRET}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        event: "stock.updated",
        tags: ["products-list", "products-babolat-viper", "products-list"],
        paths: ["/ar", "/en/product/babolat-viper", "//evil.com", "https://evil.com"],
        syncSearchProductIds: [12, 45, 12],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();

    expect(json).toEqual({
      ok: true,
      event: "stock.updated",
      revalidatedTags: [
        safeRevalidateTag("products-list"),
        safeRevalidateTag("products-babolat-viper"),
      ],
      revalidatedPaths: ["/ar", "/en/product/babolat-viper"],
      syncedSearchProductIds: [12, 45],
    });

    expect(revalidateTagMock).toHaveBeenCalledTimes(2);
    expect(revalidateTagMock).toHaveBeenCalledWith(
      safeRevalidateTag("products-list"),
      "max",
    );
    expect(revalidateTagMock).toHaveBeenCalledWith(
      safeRevalidateTag("products-babolat-viper"),
      "max",
    );

    expect(revalidatePathMock).toHaveBeenCalledTimes(2);
    expect(revalidatePathMock).toHaveBeenCalledWith("/ar");
    expect(revalidatePathMock).toHaveBeenCalledWith("/en/product/babolat-viper");

    expect(getPayloadMock).toHaveBeenCalledTimes(1);
    expect(syncProductSearchDocumentsMock).toHaveBeenCalledTimes(2);
    expect(syncProductSearchDocumentsMock).toHaveBeenCalledWith(
      { __mockPayload: true },
      12,
    );
    expect(syncProductSearchDocumentsMock).toHaveBeenCalledWith(
      { __mockPayload: true },
      45,
    );
  });
});
