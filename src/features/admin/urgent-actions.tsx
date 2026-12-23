"use client";

import Link from "next/link";

import type { AdminStatsDTO } from "@/lib/core/types";

export default function UrgentActions({
  urgent,
}: {
  urgent: AdminStatsDTO["urgent"];
}) {
  const cards = [
    {
      label: "طلبات جديدة بانتظار التأكيد",
      value: urgent.pendingOrders,
      href: "/admin/collections/orders?where[status][equals]=pending_confirmation",
      accent: "#f59e0b",
    },
    {
      label: "استثناءات مالية (تحتاج تدخل فوري)",
      value: urgent.exceptionOrders,
      href: "/admin/collections/orders?where[status][equals]=exception",
      accent: "#ef4444",
    },
    {
      label: "تحويلات InstaPay بانتظار المطابقة",
      value: urgent.pendingInstaPay,
      href: "/admin/collections/instapay-proofs?where[status][equals]=awaiting_verification",
      accent: "#00b8ff",
    },
    {
      label: "طلبات بيع C2B للمراجعة",
      value: urgent.pendingSellRequests,
      href: "/admin/collections/sell-requests",
      accent: "#a855f7",
    },
    {
      label: "طلبات إرجاع مفتوحة",
      value: urgent.pendingReturns,
      href: "/admin/collections/return-requests",
      accent: "#3b82f6",
    },
    {
      label: "مخزون منخفض (< 3 قطع)",
      value: urgent.lowStockCount,
      href: "/admin/collections/products",
      accent: "#ff6a38",
    },
  ].filter((c) => c.value > 0);

  if (!cards.length) return null;

  return (
    <section>
      <div className="ace-admin-grid">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="ace-admin-card ace-admin-card--urgent"
            style={{ ["--card-accent" as string]: c.accent }}
          >
            <span className="ace-admin-card__label">{c.label}</span>
            <span className="ace-admin-card__value" style={{ color: c.accent }}>
              {c.value}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
