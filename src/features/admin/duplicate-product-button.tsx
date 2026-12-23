"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { FiCopy } from "react-icons/fi";

export default function DuplicateProductButton() {
  const router = useRouter();
  const params = useParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const segments = (params as { segments?: string[] })?.segments;
  const productId = segments?.at(-1);
  if (!productId || productId === "create") return null;

  const handleDuplicate = async () => {
    setLoading(true);
    setError(null);
    try {
      const getRes = await fetch(
        `/api/products/${productId}?depth=0&draft=true`,
        { credentials: "include" },
      );
      if (!getRes.ok) throw new Error("Failed to read product");
      const original = await getRes.json();

      const {
        id: _id,
        slug: _slug,
        createdAt: _c,
        updatedAt: _u,
        _status: _s,
        reviews: _r,
        variants: _v,
        sourceSellRequest: _sr,
        onHand: _oh,
        reserved: _res,
        quarantined: _q,
        ...copyable
      } = original;

      const postRes = await fetch("/api/products", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...copyable,
          title: `${original.title} (Copy)`,
          onHand: 0,
          reserved: 0,
          quarantined: 0,
          _status: "draft",
        }),
      });
      if (!postRes.ok) {
        const err = await postRes.json().catch(() => ({}));
        throw new Error(err.message || "Duplicate failed");
      }
      const { doc } = await postRes.json();
      router.push(`/admin/collections/products/${doc.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
      <button
        type="button"
        onClick={handleDuplicate}
        disabled={loading}
        className="ace-admin-btn"
        style={{ width: "100%" }}
      >
        <FiCopy size={14} />
        <span>{loading ? "جاري النسخ..." : "نسخ كمسودة جديدة"}</span>
      </button>
      {error ? (
        <span style={{ fontSize: "0.75rem", color: "#ef4444" }}>{error}</span>
      ) : null}
    </div>
  );
}
