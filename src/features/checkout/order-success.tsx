"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { FaWhatsapp } from "react-icons/fa";
import { FiCheckCircle } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";
import type { PaymentMethod } from "@/lib/core/state-machines";

import InstaPayUpload from "@/features/checkout/instapay-upload";
import { localePath } from "@/lib/core/util";
import { buildStoreOrderWhatsAppLink } from "@/lib/core/whatsapp";
import { publicEnv } from "@/lib/env/public";

export default function OrderSuccess({
  locale,
  orderId,
  totalMinor,
  paymentMethod,
  guestAccessToken,
  whatsappUrlOverride,
}: {
  locale: SupportedLocale;
  orderId: number;
  totalMinor: string;
  paymentMethod: PaymentMethod;
  guestAccessToken?: string | null;
  whatsappUrlOverride?: string | null;
}) {
  const t = useTranslations("checkout");

  const waUrl =
    whatsappUrlOverride ??
    buildStoreOrderWhatsAppLink({ orderId, totalMinor, locale });

  return (
    <div className="mx-auto max-w-xl py-8 text-center">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-success/15 text-success">
        <FiCheckCircle className="h-9 w-9" />
      </div>

      <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">
        {t("orderSuccess")}
      </h1>
      <p className="num-tabular mt-2 text-lg font-bold text-accent-primary">
        {t("orderNumber", { id: orderId })}
      </p>
      <p className="mt-3 text-sm text-text-secondary">
        {publicEnv.ORDER_THANK_YOU_MESSAGE}
      </p>

      {paymentMethod === "instapay" ? (
        <InstaPayUpload
          orderId={orderId}
          expectedTotalMinor={totalMinor}
          guestToken={guestAccessToken}
        />
      ) : null}

      <div className="mt-7 flex flex-col gap-3">
        {waUrl ? (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#25d366] text-sm font-bold text-white transition hover:opacity-90"
          >
            <FaWhatsapp className="h-5 w-5" />
            <span>{t("confirmWhatsApp")}</span>
          </a>
        ) : null}

        {guestAccessToken ? (
          <Link
            href={localePath(locale, `/orders/guest/${guestAccessToken}`)}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-border-strong text-sm font-semibold text-foreground transition hover:border-foreground"
          >
            {t("viewGuestOrder")}
          </Link>
        ) : null}

        <Link
          href={localePath(locale, "/categories")}
          className="mt-2 text-sm text-text-secondary underline underline-offset-4 hover:text-accent-primary"
        >
          {t("backToShop")}
        </Link>
      </div>
    </div>
  );
}
