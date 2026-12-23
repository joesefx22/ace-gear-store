"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { FiUploadCloud, FiX } from "react-icons/fi";
import { toast } from "sonner";

import type {
  ConditionGrade,
  ProductCondition,
  ProductTypeCode,
  SportType,
  SupportedLocale,
} from "@/lib/core/constants";
import type { BrandDTO } from "@/lib/core/types";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Label from "@/components/ui/label";
import {
  CONDITION_GRADES,
  PRODUCT_CONDITIONS,
  PRODUCT_TYPES,
  SPORT_TYPES,
} from "@/lib/core/constants";
import { toMinorFromMajorString } from "@/lib/core/money";
import { localePath, postJson } from "@/lib/core/util";

export default function SellEquipmentForm({
  locale,
  brands,
}: {
  locale: SupportedLocale;
  brands: BrandDTO[];
}) {
  const t = useTranslations("sell");
  const tEnum = useTranslations("enums");
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [brandId, setBrandId] = useState("");
  const [customBrandText, setCustomBrandText] = useState("");
  const [sportType, setSportType] = useState<SportType>("padel");
  const [productType, setProductType] = useState<ProductTypeCode>("racket");
  const [condition, setCondition] = useState<ProductCondition>("used");
  const [conditionGrade, setConditionGrade] =
    useState<ConditionGrade>("excellent");
  const [phone, setPhone] = useState("");
  const [askingPriceEGP, setAskingPriceEGP] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const previews = useMemo(
    () => files.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [files],
  );

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    setFiles((prev) => [...prev, ...incoming].slice(0, 10));
    e.target.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length < 5) {
      toast.error(t("photos"));
      return;
    }

    setSubmitting(true);
    try {
      const privateMediaIds: number[] = [];

      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const uploadRes = await fetch("/api/sell-requests/upload", {
          method: "POST",
          credentials: "include",
          body: fd,
        });
        if (uploadRes.status === 401) {
          throw new Error(t("loginRequired"));
        }
        const uploadData = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok || !uploadData.id) {
          throw new Error(uploadData.message || "Photo upload failed");
        }
        privateMediaIds.push(Number(uploadData.id));
      }

      const askingPriceMinor = toMinorFromMajorString(askingPriceEGP);

      await postJson("sell-requests", {
        title: title.trim(),
        brandId: brandId ? Number(brandId) : null,
        customBrandText: !brandId ? customBrandText.trim() : undefined,
        sportType,
        productType,
        condition,
        conditionGrade: condition === "used" ? conditionGrade : undefined,
        phone: phone.trim(),
        description: description.trim(),
        askingPriceMinor: askingPriceMinor.toString(),
        privateMediaIds,
      });

      toast.success(
        locale === "en"
          ? "Sell request submitted successfully."
          : "تم إرسال طلب البيع بنجاح.",
      );
      router.push(localePath(locale, "/account/sell-requests"));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-border bg-surface p-6 sm:p-8"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="sell-title">{t("itemTitle")} *</Label>
          <Input
            id="sell-title"
            required
            minLength={3}
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="sell-phone">{t("phone")} *</Label>
          <Input
            id="sell-phone"
            type="tel"
            dir="ltr"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01xxxxxxxxx"
            className="num-tabular"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="sell-brand">{t("brand")} *</Label>
          <select
            id="sell-brand"
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            className="mt-2 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="">{t("otherBrand")}</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.displayName}
              </option>
            ))}
          </select>
        </div>
        {!brandId ? (
          <div>
            <Label htmlFor="sell-custom-brand">{t("otherBrand")} *</Label>
            <Input
              id="sell-custom-brand"
              required
              value={customBrandText}
              onChange={(e) => setCustomBrandText(e.target.value)}
            />
          </div>
        ) : (
          <div>
            <Label htmlFor="sell-price">{t("askingPrice")} *</Label>
            <Input
              id="sell-price"
              type="number"
              min="1"
              step="1"
              dir="ltr"
              required
              value={askingPriceEGP}
              onChange={(e) => setAskingPriceEGP(e.target.value)}
              className="num-tabular"
            />
          </div>
        )}
      </div>

      {!brandId ? (
        <div>
          <Label htmlFor="sell-price-alt">{t("askingPrice")} *</Label>
          <Input
            id="sell-price-alt"
            type="number"
            min="1"
            step="1"
            dir="ltr"
            required
            value={askingPriceEGP}
            onChange={(e) => setAskingPriceEGP(e.target.value)}
            className="num-tabular"
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="sell-sport">{t("sportType")} *</Label>
          <select
            id="sell-sport"
            value={sportType}
            onChange={(e) => setSportType(e.target.value as SportType)}
            className="mt-2 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
          >
            {SPORT_TYPES.map((s) => (
              <option key={s} value={s}>
                {tEnum(`sport.${s}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="sell-type">{t("productType")} *</Label>
          <select
            id="sell-type"
            value={productType}
            onChange={(e) => setProductType(e.target.value as ProductTypeCode)}
            className="mt-2 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
          >
            {PRODUCT_TYPES.map((tp) => (
              <option key={tp} value={tp}>
                {tEnum(`productType.${tp}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="sell-cond">{t("condition")} *</Label>
          <select
            id="sell-cond"
            value={condition}
            onChange={(e) => setCondition(e.target.value as ProductCondition)}
            className="mt-2 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
          >
            {PRODUCT_CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {tEnum(`condition.${c}`)}
              </option>
            ))}
          </select>
        </div>
        {condition === "used" ? (
          <div>
            <Label htmlFor="sell-grade">{t("conditionGrade")} *</Label>
            <select
              id="sell-grade"
              value={conditionGrade}
              onChange={(e) =>
                setConditionGrade(e.target.value as ConditionGrade)
              }
              className="mt-2 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
            >
              {CONDITION_GRADES.map((g) => (
                <option key={g} value={g}>
                  {tEnum(`conditionGrade.${g}`)}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div>
        <Label htmlFor="sell-desc">{t("description")} *</Label>
        <textarea
          id="sell-desc"
          rows={4}
          required
          minLength={10}
          maxLength={2000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-accent-primary"
        />
      </div>

      <div>
        <Label>{t("photos")} *</Label>
        <label
          htmlFor="sell-photos"
          className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-background px-4 py-8 text-center transition hover:border-accent-primary"
        >
          <FiUploadCloud className="h-7 w-7 text-text-muted" />
          <span className="text-sm font-semibold text-foreground">
            {files.length}/10
          </span>
          <span className="text-xs text-text-secondary">{t("uploadHint")}</span>
          <input
            id="sell-photos"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFiles}
            className="hidden"
          />
        </label>

        {previews.length > 0 ? (
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {previews.map((p, idx) => (
              <div
                key={idx}
                className="relative aspect-square overflow-hidden rounded-xl border border-border"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.url}
                  alt=""
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setFiles((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Remove"
                  className="absolute end-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white"
                >
                  <FiX className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <Button
        type="submit"
        size="lg"
        disabled={submitting || files.length < 5}
        className="w-full"
      >
        {submitting ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
