"use client";

import Link from "next/link";
import { useState } from "react";
import {
  FiExternalLink,
  FiPackage,
  FiSettings,
  FiUpload,
} from "react-icons/fi";

import CsvImportModal from "@/features/admin/csv-import-modal";
import { publicEnv } from "@/lib/env/public";

export default function AdminDashboard() {
  const [importOpen, setImportOpen] = useState(false);
  const [importNotice, setImportNotice] = useState(false);

  return (
    <div className="ace-admin-dashboard" dir="rtl">
      <div className="ace-admin-card" style={{ gap: "1rem" }}>
        <div className="ace-admin-header">
          <div>
            <span className="ace-admin-card__label">
              Catalog &amp; Content Studio
            </span>
            <h1 className="ace-admin-title" style={{ marginTop: "0.25rem" }}>
              استوديو الكتالوج والمحتوى — Ace Gear Store
            </h1>
            <p
              className="ace-admin-card__hint"
              style={{ margin: "0.35rem 0 0", maxWidth: "46rem" }}
            >
              هذه اللوحة مخصصة لإدارة المنتجات، المقاسات والمتغيرات، الأقسام،
              العلامات التجارية، الوسائط، النماذج ثلاثية الأبعاد، وإعدادات
              الموقع فقط. لإدارة العمليات اليومية (الطلبات، تأكيد InstaPay،
              المخزون، طلبات البيع C2B، المرتجعات، والسوشيال) استخدم مركز
              العمليات الموحد.
            </p>
          </div>

          <a
            href={publicEnv.OPS_DASHBOARD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ace-admin-btn ace-admin-btn--primary"
          >
            <span>فتح مركز العمليات الموحد (AI Commerce OS)</span>
            <FiExternalLink size={15} />
          </a>
        </div>

        <div className="ace-admin-actions">
          <Link
            href="/admin/collections/products/create"
            className="ace-admin-btn ace-admin-btn--primary"
          >
            <span>+ إضافة منتج جديد</span>
          </Link>

          <Link
            href="/admin/collections/products"
            className="ace-admin-btn"
          >
            <FiPackage size={15} />
            <span>إدارة المنتجات</span>
          </Link>

          <Link
            href="/admin/globals/site-settings"
            className="ace-admin-btn"
          >
            <FiSettings size={15} />
            <span>إعدادات الموقع</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setImportNotice(false);
              setImportOpen(true);
            }}
            className="ace-admin-btn"
          >
            <FiUpload size={15} />
            <span>استيراد CSV</span>
          </button>
        </div>

        {importNotice ? (
          <div style={{ color: "#10b981", fontSize: "0.85rem" }}>
            تم استيراد المنتجات بنجاح. يمكنك مراجعتها الآن من صفحة إدارة
            المنتجات.
          </div>
        ) : null}
      </div>

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => setImportNotice(true)}
      />
    </div>
  );
}
