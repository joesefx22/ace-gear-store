"use client";

import { useTranslations } from "next-intl";

import type { SupportedLocale } from "@/lib/core/constants";
import type { PaymentMethod } from "@/lib/core/state-machines";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Label from "@/components/ui/label";
import Price from "@/components/ui/price";
import { publicEnv } from "@/lib/env/public";

export type ShippingRateOption = {
  governorateCode: string;
  governorateName: string;
  feeMinor: string;
  estimatedDays: string;
};

export type CheckoutFormValues = {
  fullName: string;
  phone: string;
  email: string;
  governorateCode: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  notes: string;
  paymentMethod: PaymentMethod;
};

export default function CheckoutForm({
  locale,
  values,
  onChange,
  rates,
  freeShippingApplied,
  submitting,
  onSubmit,
}: {
  locale: SupportedLocale;
  values: CheckoutFormValues;
  onChange: (patch: Partial<CheckoutFormValues>) => void;
  rates: ShippingRateOption[];
  freeShippingApplied: boolean;
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const t = useTranslations("checkout");
  const tEnum = useTranslations("enums.paymentMethod");

  const methods: PaymentMethod[] = publicEnv.PAYMENT_ENABLED
    ? ["cod", "instapay", "paymob"]
    : ["cod", "instapay"];

  const selectedRate = rates.find(
    (r) => r.governorateCode === values.governorateCode,
  );

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-6 rounded-2xl border border-border bg-surface p-6"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="co-name">{t("fullName")} *</Label>
          <Input
            id="co-name"
            required
            minLength={2}
            value={values.fullName}
            onChange={(e) => onChange({ fullName: e.target.value })}
            autoComplete="name"
          />
        </div>
        <div>
          <Label htmlFor="co-phone">{t("phone")} *</Label>
          <Input
            id="co-phone"
            type="tel"
            dir="ltr"
            required
            value={values.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
            placeholder="01xxxxxxxxx"
            autoComplete="tel"
            className="num-tabular"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="co-email">{t("email")}</Label>
          <Input
            id="co-email"
            type="email"
            dir="ltr"
            value={values.email}
            onChange={(e) => onChange({ email: e.target.value })}
            autoComplete="email"
          />
        </div>
        <div>
          <Label htmlFor="co-gov">{t("governorate")} *</Label>
          <select
            id="co-gov"
            required
            value={values.governorateCode}
            onChange={(e) => onChange({ governorateCode: e.target.value })}
            className="mt-2 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-accent-primary"
          >
            {rates.map((r) => (
              <option key={r.governorateCode} value={r.governorateCode}>
                {r.governorateName} — {r.estimatedDays}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <Label htmlFor="co-addr1">{t("address")} *</Label>
        <Input
          id="co-addr1"
          required
          minLength={5}
          value={values.addressLine1}
          onChange={(e) => onChange({ addressLine1: e.target.value })}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="co-addr2">{t("address2")}</Label>
          <Input
            id="co-addr2"
            value={values.addressLine2}
            onChange={(e) => onChange({ addressLine2: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="co-city">{t("city")}</Label>
          <Input
            id="co-city"
            value={values.city}
            onChange={(e) => onChange({ city: e.target.value })}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="co-notes">{t("notes")}</Label>
        <textarea
          id="co-notes"
          rows={2}
          value={values.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-accent-primary"
        />
      </div>

      <div className="space-y-2.5 border-t border-border pt-5">
        <span className="block text-sm font-bold text-foreground">
          {t("paymentMethod")}
        </span>
        <div className="grid grid-cols-1 gap-2.5">
          {methods.map((method) => {
            const active = values.paymentMethod === method;
            return (
              <button
                key={method}
                type="button"
                onClick={() => onChange({ paymentMethod: method })}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 text-start text-sm font-semibold transition ${
                  active
                    ? "border-accent-primary bg-accent-primary/10 text-foreground"
                    : "border-border bg-background text-text-secondary hover:border-foreground"
                }`}
              >
                <span>{tEnum(method)}</span>
                <span
                  className={`h-4 w-4 rounded-full border-2 ${
                    active
                      ? "border-accent-primary bg-accent-primary"
                      : "border-border-strong"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {selectedRate ? (
        <div className="flex items-center justify-between rounded-xl bg-surface-2 px-4 py-2.5 text-xs text-text-secondary">
          <span>{selectedRate.estimatedDays}</span>
          {freeShippingApplied ? (
            <span className="font-bold text-success">{t("freeShipping")}</span>
          ) : (
            <Price
              amountMinor={selectedRate.feeMinor}
              locale={locale}
              className="text-xs font-bold text-foreground"
            />
          )}
        </div>
      ) : null}

      <Button type="submit" size="lg" disabled={submitting} className="w-full">
        {submitting ? t("submitting") : t("placeOrder")}
      </Button>
    </form>
  );
}
