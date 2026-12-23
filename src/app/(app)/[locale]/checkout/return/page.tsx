"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useState } from "react";
import { FiCheckCircle, FiClock, FiLoader } from "react-icons/fi";

import { DEFAULT_LOCALE, type SupportedLocale } from "@/lib/core/constants";
import { localePath } from "@/lib/core/util";

/**
 * Browser Response Callback Landing Page (V2.2.2 Contract):
 * - STRICTLY READ-ONLY UI — ignores `?success=true` in URL query string.
 * - Polls authoritative server endpoint `/api/orders/[id]/payment-status`.
 */
function CheckoutReturnContent() {
  const t = useTranslations("checkout");
  const params = useParams();
  const searchParams = useSearchParams();
  const locale: SupportedLocale =
    params?.locale === "en" ? "en" : DEFAULT_LOCALE;
  const orderId = searchParams.get("orderId") ?? "";

  const [state, setState] = useState<"loading" | "paid" | "pending">("loading");

  useEffect(() => {
    if (!orderId) {
      setState("pending");
      return;
    }

    let cancelled = false;
    let attempts = 0;

    const guestToken = (() => {
      try {
        return window.sessionStorage.getItem(`ace_guest_order_${orderId}`);
      } catch {
        return null;
      }
    })();

    const poll = async () => {
      attempts += 1;
      try {
        const qs = guestToken
          ? `?guestToken=${encodeURIComponent(guestToken)}`
          : "";
        const res = await fetch(`/api/orders/${orderId}/payment-status${qs}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) {
          if (!cancelled) setState("pending");
          return;
        }
        const data = (await res.json()) as { paymentStatus?: string };
        if (cancelled) return;

        if (data.paymentStatus === "paid") {
          setState("paid");
          return;
        }
        if (attempts < 6) {
          setTimeout(poll, 2500);
        } else {
          setState("pending");
        }
      } catch {
        if (!cancelled) setState("pending");
      }
    };

    void poll();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  return (
    <div className="layout-container flex min-h-[60vh] items-center justify-center py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center">
        {state === "loading" ? (
          <>
            <FiLoader className="mx-auto h-10 w-10 animate-spin text-accent-primary" />
            <h1 className="mt-4 text-xl font-bold text-foreground">
              {t("verifyingPayment")}
            </h1>
          </>
        ) : state === "paid" ? (
          <>
            <FiCheckCircle className="mx-auto h-12 w-12 text-success" />
            <h1 className="mt-4 text-2xl font-extrabold text-foreground">
              {t("paymentConfirmed")}
            </h1>
            {orderId ? (
              <p className="num-tabular mt-2 text-sm font-bold text-accent-primary">
                {t("orderNumber", { id: orderId })}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <FiClock className="mx-auto h-12 w-12 text-warning" />
            <h1 className="mt-4 text-lg font-bold text-foreground">
              {t("paymentPending")}
            </h1>
          </>
        )}

        <Link
          href={localePath(locale, "/categories")}
          className="mt-7 inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent-primary text-sm font-bold text-white"
        >
          {t("backToShop")}
        </Link>
      </div>
    </div>
  );
}

export default function CheckoutReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="layout-container flex min-h-[60vh] items-center justify-center py-16">
          <FiLoader className="h-10 w-10 animate-spin text-accent-primary" />
        </div>
      }
    >
      <CheckoutReturnContent />
    </Suspense>
  );
}
