"use client";

import type { AdminStatsDTO } from "@/lib/core/types";

import { formatMoney, parseMinorUnits } from "@/lib/core/money";

export default function KpiSummary({ kpis }: { kpis: AdminStatsDTO["kpis"] }) {
  const fmt = (minor: string) => formatMoney(parseMinorUnits(minor), "ar-EG");

  const items = [
    {
      label: "صافي إيرادات آخر 30 يوم",
      value: fmt(kpis.revenueLast30Minor),
      hint: "بعد خصم الاسترجاعات الفعلية",
      color: "#10b981",
    },
    {
      label: "عدد الطلبات (30 يوم)",
      value: String(kpis.ordersLast30Count),
      hint: "الطلبات غير الملغاة",
      color: "#00b8ff",
    },
    {
      label: "متوسط قيمة الطلب (AOV)",
      value: fmt(kpis.aovLast30Minor),
      hint: "صافي الإيراد ÷ الطلبات",
      color: "#ff6a38",
    },
    {
      label: "قيمة المخزون المتاح (ربح متوقع)",
      value: fmt(kpis.inventoryRetailMinor),
      hint: `التكلفة: ${fmt(kpis.inventoryCostMinor)} | ربح متوقع: ${fmt(kpis.potentialProfitMinor)}`,
      color: "#f7f7f5",
    },
  ];

  return (
    <section>
      <div className="ace-admin-grid">
        {items.map((item) => (
          <div key={item.label} className="ace-admin-card">
            <span className="ace-admin-card__label">{item.label}</span>
            <span
              className="ace-admin-card__value"
              style={{ color: item.color }}
            >
              {item.value}
            </span>
            <span className="ace-admin-card__hint">{item.hint}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
