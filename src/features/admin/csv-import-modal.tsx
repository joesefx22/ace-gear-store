"use client";

import { useState } from "react";
import { FiUpload, FiX } from "react-icons/fi";

type ImportSummary = {
  dryRun: boolean;
  total: number;
  succeeded: number;
  failed: number;
  results: Array<{
    row: number;
    success: boolean;
    title?: string;
    error?: string;
  }>;
};

const TEMPLATE_HEADERS = [
  "titleAr",
  "titleEn",
  "brandSlug",
  "sportType",
  "productType",
  "condition",
  "conditionGrade",
  "priceEGP",
  "originalPriceEGP",
  "costPriceEGP",
  "onHand",
  "mediaAssetId",
  "descriptionAr",
  "descriptionEn",
];

export default function CsvImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [dryRun, setDryRun] = useState(true);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const downloadTemplate = () => {
    const csv = [
      TEMPLATE_HEADERS.join(","),
      'مضرب بابولات جديد,Babolat New Racket,babolat,padel,racket,new,,11500,12900,9200,3,1,"وصف عربي","English description"',
    ].join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ace-gear-products-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(
        `/api/admin/products/import${dryRun ? "?dryRun=1" : ""}`,
        { method: "POST", credentials: "include", body: fd },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Import failed");
      setSummary(data);
      if (!dryRun && data.succeeded > 0) onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ace-admin-modal-overlay" onClick={onClose}>
      <div className="ace-admin-modal" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "1rem",
          }}
        >
          <h2 style={{ margin: 0, fontSize: "1.1rem" }}>استيراد منتجات (CSV)</h2>
          <button type="button" onClick={onClose} className="ace-admin-btn">
            <FiX size={16} />
          </button>
        </div>

        <button
          type="button"
          onClick={downloadTemplate}
          className="ace-admin-btn"
          style={{ marginBottom: "1rem" }}
        >
          تحميل قالب CSV
        </button>

        <div style={{ marginBottom: "1rem" }}>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setSummary(null);
            }}
          />
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            marginBottom: "1rem",
            fontSize: "0.85rem",
          }}
        >
          <input
            type="checkbox"
            checked={dryRun}
            onChange={(e) => setDryRun(e.target.checked)}
          />
          <span>Dry-Run (فحص الملف فقط قبل الحفظ)</span>
        </label>

        {error ? (
          <div
            style={{
              color: "#ef4444",
              fontSize: "0.85rem",
              marginBottom: "0.75rem",
            }}
          >
            {error}
          </div>
        ) : null}

        <button
          type="button"
          disabled={!file || loading}
          onClick={handleUpload}
          className="ace-admin-btn ace-admin-btn--primary"
          style={{ width: "100%" }}
        >
          <FiUpload size={14} />
          <span>
            {loading ? "جاري المعالجة..." : dryRun ? "فحص CSV" : "بدء الاستيراد"}
          </span>
        </button>

        {summary ? (
          <div style={{ marginTop: "1rem", fontSize: "0.85rem" }}>
            <div>
              الإجمالي: {summary.total} | ناجح: {summary.succeeded} | فاشل:{" "}
              {summary.failed}
            </div>
            <div
              style={{ maxHeight: 200, overflowY: "auto", marginTop: "0.5rem" }}
            >
              {summary.results.map((r) => (
                <div
                  key={r.row}
                  style={{ color: r.success ? "#10b981" : "#ef4444" }}
                >
                  صف {r.row}: {r.success ? r.title : r.error}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
