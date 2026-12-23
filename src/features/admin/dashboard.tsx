"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FiRefreshCw, FiUpload } from "react-icons/fi";

import type { AdminStatsDTO } from "@/lib/core/types";

import CsvImportModal from "@/features/admin/csv-import-modal";
import KpiSummary from "@/features/admin/kpi-summary";
import OrderRow from "@/features/admin/order-row";
import UrgentActions from "@/features/admin/urgent-actions";

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const load = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/stats${forceRefresh ? "?refresh=1" : ""}`,
        { credentials: "include", cache: "no-store" },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStats((await res.json()) as AdminStatsDTO);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stats");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  return (
    <div className="ace-admin-dashboard">
      <div className="ace-admin-header">
        <h1 className="ace-admin-title">لوحة تشغيل Ace Gear Store</h1>
        <div className="ace-admin-actions">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="ace-admin-btn"
          >
            <FiUpload size={14} /> استيراد CSV
          </button>
          <Link
            href="/admin/collections/products/create"
            className="ace-admin-btn ace-admin-btn--primary"
          >
            + منتج جديد
          </Link>
          <button
            type="button"
            disabled={loading}
            onClick={() => load(true)}
            className="ace-admin-btn"
          >
            <FiRefreshCw size={14} /> تحديث
          </button>
        </div>
      </div>

      {error ? (
        <div style={{ color: "#ef4444", fontSize: "0.9rem" }}>
          تعذّر تحميل الإحصائيات: {error}
        </div>
      ) : null}

      {stats ? (
        <>
          <UrgentActions urgent={stats.urgent} />
          <KpiSummary kpis={stats.kpis} />

          <section>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "0.75rem",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "1.1rem" }}>آخر 10 طلبات</h2>
              <Link
                href="/admin/collections/orders"
                style={{
                  color: "#ff6a38",
                  fontSize: "0.85rem",
                  textDecoration: "none",
                }}
              >
                عرض الكل ←
              </Link>
            </div>

            {stats.recentOrders.length === 0 ? (
              <div className="ace-admin-card">لا توجد طلبات حتى الآن.</div>
            ) : (
              <div className="ace-admin-orders">
                {stats.recentOrders.map((order) => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    onUpdated={() => load(true)}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      ) : loading ? (
        <div className="ace-admin-card">جاري تحميل بيانات التشغيل...</div>
      ) : null}

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => load(true)}
      />
    </div>
  );
}
