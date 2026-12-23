"use client";

import { useCart } from "@payloadcms/plugin-ecommerce/client/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import type { SupportedLocale } from "@/lib/core/constants";
import type { PaymentMethod } from "@/lib/core/state-machines";

import CheckoutForm, {
  type CheckoutFormValues,
  type ShippingRateOption,
} from "@/features/checkout/checkout-form";
import CheckoutSummary from "@/features/checkout/checkout-summary";
import OrderSuccess from "@/features/checkout/order-success";
import { multiplyMinorByQty, parseMinorUnits } from "@/lib/core/money";
import { localePath, postJson } from "@/lib/core/util";

export default function CheckoutView({ locale }: { locale: SupportedLocale }) {
  const t = useTranslations("checkout");
  const tCart = useTranslations("cart");
  const { cart, clearCart } = useCart();

  const [rates, setRates] = useState<ShippingRateOption[]>([]);
  const [liveShippingFeeMinor, setLiveShippingFeeMinor] = useState<bigint>(0n);
  const [freeShippingApplied, setFreeShippingApplied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<{
    orderId: number;
    totalMinor: string;
    paymentMethod: PaymentMethod;
    guestAccessToken?: string;
  } | null>(null);

  const [values, setValues] = useState<CheckoutFormValues>({
    fullName: "",
    phone: "",
    email: "",
    governorateCode: "CAI",
    addressLine1: "",
    addressLine2: "",
    city: "",
    notes: "",
    paymentMethod: "cod",
  });

  useEffect(() => {
    fetch(`/api/shipping/rates?locale=${locale}`)
      .then((r) => (r.ok ? r.json() : { rates: [] }))
      .then((data) => {
        const list = (data.rates ?? []) as ShippingRateOption[];
        setRates(list);
        if (list.length > 0 && !list.some((r) => r.governorateCode === "CAI")) {
          setValues((prev) => ({
            ...prev,
            governorateCode: list[0].governorateCode,
          }));
        }
      })
      .catch(() => setRates([]));
  }, [locale]);

  const items = useMemo(
    () => (Array.isArray(cart?.items) ? cart.items : []),
    [cart?.items],
  );

  const subtotalMinor = useMemo(() => {
    let sum = 0n;
    for (const item of items as any[]) {
      const p = typeof item.product === "object" ? item.product : null;
      const v = typeof item.variant === "object" ? item.variant : null;
      const raw = v?.priceMinor ?? p?.priceMinor;
      if (raw !== undefined && raw !== null) {
        try {
          sum += multiplyMinorByQty(
            parseMinorUnits(raw),
            Number(item.quantity ?? 1),
          );
        } catch {}
      }
    }
    return sum;
  }, [items]);

  // Fetch authoritative shipping quote (including free shipping threshold) whenever governorate or subtotal changes
  useEffect(() => {
    if (!values.governorateCode) return;
    let active = true;
    const qs = new URLSearchParams({
      locale,
      governorateCode: values.governorateCode,
      subtotalMinor: subtotalMinor.toString(),
    });
    fetch(`/api/shipping/rates?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.quote) return;
        setLiveShippingFeeMinor(parseMinorUnits(data.quote.feeMinor ?? 0));
        setFreeShippingApplied(Boolean(data.quote.freeShippingApplied));
      })
      .catch(() => {
        if (!active) return;
        const fallback = rates.find(
          (r) => r.governorateCode === values.governorateCode,
        );
        setLiveShippingFeeMinor(
          fallback ? parseMinorUnits(fallback.feeMinor) : 0n,
        );
        setFreeShippingApplied(false);
      });
    return () => {
      active = false;
    };
  }, [locale, values.governorateCode, subtotalMinor, rates]);

  const totalMinor = subtotalMinor + liveShippingFeeMinor;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart?.id) return;

    setSubmitting(true);
    try {
      const orderRes = await postJson<{
        orderId: number;
        totalMinor: string;
        paymentMethod: PaymentMethod;
        guestAccessToken?: string;
      }>("checkout", {
        cartId: Number(cart.id),
        paymentMethod: values.paymentMethod,
        locale,
        customerEmail: values.email.trim() || undefined,
        shippingAddress: {
          fullName: values.fullName.trim(),
          phone: values.phone.trim(),
          governorateCode: values.governorateCode,
          addressLine1: values.addressLine1.trim(),
          addressLine2: values.addressLine2.trim() || undefined,
          city: values.city.trim() || undefined,
          notes: values.notes.trim() || undefined,
        },
      });

      if (orderRes.guestAccessToken) {
        try {
          window.sessionStorage.setItem(
            `ace_guest_order_${orderRes.orderId}`,
            orderRes.guestAccessToken,
          );
        } catch {}
      }

      if (values.paymentMethod === "paymob") {
        const payRes = await postJson<{ checkoutUrl: string }>(
          "paymob/initiate",
          {
            orderId: orderRes.orderId,
            ...(orderRes.guestAccessToken
              ? { guestToken: orderRes.guestAccessToken }
              : {}),
          },
        );
        void clearCart?.();
        window.location.href = payRes.checkoutUrl;
        return;
      }

      void clearCart?.();
      setCreatedOrder(orderRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="layout-container py-10">
        <OrderSuccess
          locale={locale}
          orderId={createdOrder.orderId}
          totalMinor={createdOrder.totalMinor}
          paymentMethod={createdOrder.paymentMethod}
          guestAccessToken={createdOrder.guestAccessToken}
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="layout-container flex min-h-[55vh] flex-col items-center justify-center gap-4 py-16 text-center">
        <p className="text-lg font-bold text-foreground">{tCart("empty")}</p>
        <Link
          href={localePath(locale, "/categories")}
          className="rounded-full bg-accent-primary px-7 py-3 text-sm font-bold text-white"
        >
          {tCart("browse")}
        </Link>
      </div>
    );
  }

  return (
    <div className="layout-container py-8 md:py-12">
      <h1 className="mb-8 text-2xl font-extrabold text-foreground sm:text-3xl">
        {t("title")}
      </h1>
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <CheckoutForm
            locale={locale}
            values={values}
            onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
            rates={rates}
            freeShippingApplied={freeShippingApplied}
            submitting={submitting}
            onSubmit={handleSubmit}
          />
        </div>
        <div className="lg:col-span-5">
          <CheckoutSummary
            locale={locale}
            items={items}
            subtotalMinor={subtotalMinor}
            shippingFeeMinor={liveShippingFeeMinor}
            freeShippingApplied={freeShippingApplied}
            totalMinor={totalMinor}
          />
        </div>
      </div>
    </div>
  );
}
