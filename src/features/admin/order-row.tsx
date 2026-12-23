"use client";

import Link from "next/link";
import { useState } from "react";
import { FaWhatsapp } from "react-icons/fa";
import { FiCheck, FiExternalLink } from "react-icons/fi";
import { toast } from "sonner";

import type { AdminStatsDTO } from "@/lib/core/types";

import { formatMoney, parseMinorUnits } from "@/lib/core/money";
import { buildAdminToCustomerWhatsAppLink } from "@/lib/core/whatsapp";

type RowOrder = AdminStatsDTO["recentOrders"][number];

const STATUS_COLOR: Record<string, string> = {
  pending_confirmation: "#f59e0b",
  confirmed: "#10b981",
  cancelled: "#6b7280",
  exception: "#ef4444",
};

export default function OrderRow({
  order,
  onUpdated,
}: {
  order: RowOrder;
  onUpdated: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const waUrl = buildAdminToCustomerWhatsAppLink({
    customerPhone: order.customerPhone,
    customerName: order.customerName,
    orderId: order.id,
    totalMinor: order.totalMinor,
    itemCount: order.itemCount,
  });

  const canMarkSold =
    order.status !== "cancelled" &&
    order.status !== "exception" &&
    order.fulfillmentStatus !== "delivered";

  const handleMarkSold = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/sold`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed");
      toast.success(`تم تأكيد تسليم وتحصيل الطلب #${order.id}`);
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطأ في التحديث");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ace-admin-order-row">
      <span className="ace-admin-badge" style={{ color: "#a1a7b5" }}>
        #{order.id}
      </span>

      <div>
        <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>
          {order.customerName}
        </div>
        <div style={{ fontSize: "0.78rem", color: "#a1a7b5" }}>
          <span dir="ltr">{order.customerPhone}</span> • {order.itemCount} منتج •{" "}
          {order.paymentMethod.toUpperCase()} ({order.paymentStatus})
        </div>
      </div>

      <div style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
        {formatMoney(parseMinorUnits(order.totalMinor), "ar-EG")}
      </div>

      <div
        style={{
          display: "flex",
          gap: "0.4rem",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <span
          className="ace-admin-badge"
          style={{ color: STATUS_COLOR[order.status] ?? "#a1a7b5" }}
        >
          {order.status}
        </span>

        {waUrl ? (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ace-admin-btn ace-admin-btn--whatsapp"
            title="واتساب العميل"
          >
            <FaWhatsapp size={14} />
          </a>
        ) : null}

        <Link
          href={`/admin/collections/orders/${order.id}`}
          className="ace-admin-btn"
          title="فتح الطلب"
        >
          <FiExternalLink size={14} />
        </Link>

        {canMarkSold ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleMarkSold}
            className="ace-admin-btn ace-admin-btn--success"
          >
            <FiCheck size={14} />
            <span>{busy ? "..." : "تم التسليم والبيع"}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
