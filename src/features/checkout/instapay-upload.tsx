"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { FiCheckCircle, FiUploadCloud } from "react-icons/fi";
import { toast } from "sonner";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Label from "@/components/ui/label";
import { formatMinorToMajorDecimal, parseMinorUnits } from "@/lib/core/money";

export default function InstaPayUpload({
  orderId,
  expectedTotalMinor,
  guestToken,
}: {
  orderId: number;
  expectedTotalMinor: string;
  guestToken?: string | null;
}) {
  const t = useTranslations("checkout");
  const [transferRef, setTransferRef] = useState("");
  const [senderHandle, setSenderHandle] = useState("");
  const [amountEGP, setAmountEGP] = useState(() =>
    formatMinorToMajorDecimal(parseMinorUnits(expectedTotalMinor)),
  );
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="rounded-2xl border border-success/30 bg-success/10 p-5 text-center text-sm text-success">
        <FiCheckCircle className="mx-auto mb-2 h-6 w-6" />
        <p className="font-semibold">{t("instapayNote")}</p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error(t("instapayFile"));
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("orderId", String(orderId));
      fd.append("transferReference", transferRef.trim());
      if (senderHandle.trim()) fd.append("senderHandle", senderHandle.trim());
      fd.append("claimedAmountEGP", amountEGP.trim());
      if (guestToken) fd.append("guestToken", guestToken);

      const res = await fetch("/api/instapay/proof", {
        method: "POST",
        credentials: "include",
        body: fd,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Upload failed");

      toast.success(t("instapayNote"));
      setDone(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 space-y-4 rounded-2xl border border-border bg-surface p-5 text-start"
    >
      <div>
        <h3 className="text-base font-bold text-foreground">
          {t("instapayTitle")}
        </h3>
        <p className="mt-1 text-xs text-text-secondary">{t("instapayNote")}</p>
      </div>

      <div>
        <Label htmlFor="ip-ref">{t("instapayRef")} *</Label>
        <Input
          id="ip-ref"
          required
          minLength={3}
          value={transferRef}
          onChange={(e) => setTransferRef(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="ip-handle">{t("instapayHandle")}</Label>
          <Input
            id="ip-handle"
            dir="ltr"
            value={senderHandle}
            onChange={(e) => setSenderHandle(e.target.value)}
            placeholder="name@instapay"
          />
        </div>
        <div>
          <Label htmlFor="ip-amt">{t("instapayAmount")} *</Label>
          <Input
            id="ip-amt"
            type="number"
            min="0.01"
            step="0.01"
            dir="ltr"
            required
            value={amountEGP}
            onChange={(e) => setAmountEGP(e.target.value)}
            className="num-tabular"
          />
        </div>
      </div>

      <label
        htmlFor="ip-file"
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-background p-6 text-center transition hover:border-accent-primary"
      >
        <FiUploadCloud className="h-6 w-6 text-text-muted" />
        <span className="text-xs font-semibold text-foreground">
          {file ? file.name : t("instapayFile")}
        </span>
        <input
          id="ip-file"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>

      <Button type="submit" disabled={submitting || !file} className="w-full">
        {submitting ? t("submitting") : t("instapaySubmit")}
      </Button>
    </form>
  );
}
