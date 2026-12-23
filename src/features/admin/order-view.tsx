"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { FaPhoneAlt, FaWhatsapp } from "react-icons/fa";

import { formatMoney, parseMinorUnits } from "@/lib/core/money";
import { buildAdminToCustomerWhatsAppLink } from "@/lib/core/whatsapp";

type OrderPayloadDoc = {
  id: number;
  customerName: string;
  customerPhone: string;
  status: string;
  fulfillmentStatus: string;
  paymentMethod: string;
  totalMinor: number;
  items?: Array<{
    id?: string;
    product: number | { id: number };
    quantity: number;
  }>;
};

const FULFILLMENT_NEXT: Record<string, string[]> = {
  unfulfilled: ["preparing"],
  preparing: ["ready"],
  ready: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  failed: [],
};

export function OrderView() {
  const params = useParams();
  const orderId = useMemo(() => {
    const segs = (params as { segments?: string[] })?.segments;
    const last = segs?.at(-1);
    return last && last !== "create" ? last : null;
  }, [params]);

  const [order, setOrder] = useState<OrderPayloadDoc | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = () => {
    if (!orderId) return;
    fetch(`/api/orders/${orderId}?depth=0`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setOrder(data ?? null))
      .catch(() => null);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  if (!orderId || !order) return null;

  const waUrl = buildAdminToCustomerWhatsAppLink({
    customerPhone: order.customerPhone,
    customerName: order.customerName,
    orderId: order.id,
    totalMinor: order.totalMinor ?? 0,
    itemCount: order.items?.length ?? 0,
  });

  const postAction = async (path: string, body: Record<string, unknown>) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(path, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "فشلت العملية");
      setMsg("تم التحديث بنجاح");
      reload();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setBusy(false);
    }
  };

  const nextFulfillments = FULFILLMENT_NEXT[order.fulfillmentStatus] ?? [];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
        padding: "0.5rem 0",
      }}
    >
      <div style={{ fontSize: "0.85rem", fontWeight: 700 }}>
        إجراءات سريعة — #{order.id} (
        {formatMoney(parseMinorUnits(order.totalMinor ?? 0), "ar-EG")})
      </div>

      <div style={{ display: "flex", gap: "0.5rem" }}>
        <a href={`tel:${order.customerPhone}`} className="ace-admin-btn">
          <FaPhoneAlt size={13} /> اتصال
        </a>
        {waUrl ? (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ace-admin-btn ace-admin-btn--whatsapp"
          >
            <FaWhatsapp size={14} /> واتساب
          </a>
        ) : null}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
        {order.status === "pending_confirmation" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              postAction(`/api/orders/${order.id}/status`, {
                status: "confirmed",
              })
            }
            className="ace-admin-btn ace-admin-btn--success"
          >
            تأكيد الطلب
          </button>
        ) : null}

        {order.status !== "cancelled" &&
        (order.fulfillmentStatus === "unfulfilled" ||
          order.fulfillmentStatus === "preparing") ? (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              postAction(`/api/orders/${order.id}/status`, {
                status: "cancelled",
                cancellationReason: "admin_cancelled",
              })
            }
            className="ace-admin-btn"
          >
            إلغاء الطلب وفك الحجز
          </button>
        ) : null}

        {order.status === "confirmed" &&
          nextFulfillments.map((step) => (
            <button
              key={step}
              type="button"
              disabled={busy}
              onClick={() =>
                postAction(`/api/orders/${order.id}/fulfillment`, {
                  fulfillmentStatus: step,
                })
              }
              className="ace-admin-btn ace-admin-btn--primary"
            >
              نقل الشحن إلى: {step}
            </button>
          ))}

        {order.status !== "cancelled" &&
        order.fulfillmentStatus !== "delivered" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => postAction(`/api/admin/orders/${order.id}/sold`, {})}
            className="ace-admin-btn ace-admin-btn--success"
          >
            تم التسليم والبيع
          </button>
        ) : null}
      </div>

      {msg ? (
        <div style={{ fontSize: "0.78rem", color: "#10b981" }}>{msg}</div>
      ) : null}
    </div>
  );
}

export default OrderView;
