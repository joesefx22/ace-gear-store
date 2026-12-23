"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { FiX } from "react-icons/fi";
import { toast } from "sonner";

import type { SupportedLocale } from "@/lib/core/constants";
import type { MediaAssetDTO } from "@/lib/core/types";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Label from "@/components/ui/label";
import Price from "@/components/ui/price";
import OrderSuccess from "@/features/checkout/order-success";
import { postJson } from "@/lib/core/util";
import { isValidEgyptianPhone } from "@/lib/core/whatsapp";

export default function QuickOrderModal({
  open,
  onClose,
  locale,
  product,
}: {
  open: boolean;
  onClose: () => void;
  locale: SupportedLocale;
  product: {
    id: number;
    title: string;
    variantId: number | null;
    variantLabel: string | null;
    priceMinor: string;
    image: MediaAssetDTO | null;
  };
}) {
  const t = useTranslations("quickOrder");
  const tCo = useTranslations("checkout");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{
    orderId: number;
    totalMinor: string;
    whatsappUrl: string | null;
    guestAccessToken?: string;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setName("");
      setPhone("");
      setSuccess(null);
      return;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onEsc);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onEsc);
    };
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEgyptianPhone(phone)) {
      toast.error(
        locale === "en"
          ? "Invalid Egyptian phone number"
          : "رقم الموبايل غير صحيح",
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await postJson<{
        orderId: number;
        totalMinor: string;
        whatsappUrl: string | null;
        guestAccessToken?: string;
      }>("orders/quick", {
        productId: product.id,
        variantId: product.variantId,
        quantity: 1,
        paymentMethod: "cod",
        locale,
        customerName: name.trim(),
        customerPhone: phone.trim(),
        governorateCode: "CAI",
      });
      setSuccess(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Order failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-border bg-surface p-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-foreground">{t("title")}</h2>
            <p className="mt-1 text-xs text-text-secondary">{t("subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-foreground"
          >
            <FiX className="h-4 w-4" />
          </button>
        </div>

        {success ? (
          <OrderSuccess
            locale={locale}
            orderId={success.orderId}
            totalMinor={success.totalMinor}
            paymentMethod="cod"
            guestAccessToken={success.guestAccessToken}
            whatsappUrlOverride={success.whatsappUrl}
          />
        ) : (
          <>
            <div className="mb-5 flex items-center gap-3.5 rounded-xl border border-border bg-background p-3">
              <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-studio">
                {product.image?.url ? (
                  <Image
                    src={product.image.url}
                    alt={product.title}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-semibold text-foreground">
                  {product.title}
                </p>
                {product.variantLabel ? (
                  <p className="text-xs text-text-muted">
                    {product.variantLabel}
                  </p>
                ) : null}
                <Price
                  amountMinor={product.priceMinor}
                  locale={locale}
                  className="mt-1 text-sm text-accent-primary"
                />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="qo-name">{tCo("fullName")} *</Label>
                <Input
                  id="qo-name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
              <div>
                <Label htmlFor="qo-phone">{tCo("phone")} *</Label>
                <Input
                  id="qo-phone"
                  type="tel"
                  dir="ltr"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01xxxxxxxxx"
                  autoComplete="tel"
                  className="num-tabular"
                />
              </div>
              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                {submitting ? t("submitting") : t("submit")}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
