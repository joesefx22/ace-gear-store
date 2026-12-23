import "server-only";

import { getPayload } from "payload";

import configPromise from "@payload-config";

import type {
  CreateShipmentInput,
  CreateShipmentResult,
  ShipmentStatus,
  ShippingProvider,
  ShippingRateQuote,
} from "@/lib/shipping/types";

import { DEFAULT_EGYPT_GOVERNORATES, type SupportedLocale } from "@/lib/core/constants";
import { type MinorAmount, parseMinorUnits } from "@/lib/core/money";

export class ManualShippingProvider implements ShippingProvider {
  readonly name = "manual";

  private async loadSettings(locale: SupportedLocale) {
    let settings: any = null;
    try {
      const payload = await getPayload({ config: configPromise });
      settings = await payload.findGlobal({ slug: "site-settings", locale, depth: 0 });
    } catch {}

    const defaultFeeMinor = parseMinorUnits(settings?.defaultShippingFeeMinor ?? 8500);
    const freeThresholdMinor =
      settings?.freeShippingThresholdMinor !== null &&
      settings?.freeShippingThresholdMinor !== undefined
        ? parseMinorUnits(settings.freeShippingThresholdMinor)
        : null;

    const rawRates = Array.isArray(settings?.governorateRates)
      ? settings.governorateRates.filter((r: any) => r?.isActive !== false)
      : [];

    const rates: ShippingRateQuote[] =
      rawRates.length > 0
        ? rawRates.map((r: any) => ({
            governorateCode: String(r.code).toUpperCase(),
            governorateName: String(r.name || r.code),
            feeMinor: parseMinorUnits(r.feeMinor ?? defaultFeeMinor),
            freeShippingApplied: false,
            estimatedDays: String(
              r.estimatedDays || (locale === "en" ? "2-4 business days" : "2-4 أيام عمل"),
            ),
          }))
        : DEFAULT_EGYPT_GOVERNORATES.map((g) => ({
            governorateCode: g.code,
            governorateName: locale === "en" ? g.nameEn : g.nameAr,
            feeMinor: g.feeMinor,
            freeShippingApplied: false,
            estimatedDays: locale === "en" ? g.daysEn : g.daysAr,
          }));

    return { defaultFeeMinor, freeThresholdMinor, rates };
  }

  async getAllRates(locale: SupportedLocale = "ar"): Promise<ShippingRateQuote[]> {
    return (await this.loadSettings(locale)).rates;
  }

  async calculateRate(params: {
    governorateCode: string;
    subtotalMinor: MinorAmount;
    locale?: SupportedLocale;
  }): Promise<ShippingRateQuote> {
    const locale = params.locale ?? "ar";
    const { defaultFeeMinor, freeThresholdMinor, rates } = await this.loadSettings(locale);
    const code = params.governorateCode.trim().toUpperCase();
    const matched = rates.find((r) => r.governorateCode === code);
    const isFree =
      freeThresholdMinor !== null &&
      freeThresholdMinor > 0n &&
      params.subtotalMinor >= freeThresholdMinor;
    return {
      governorateCode: matched?.governorateCode ?? code,
      governorateName: matched?.governorateName ?? code,
      feeMinor: isFree ? 0n : (matched?.feeMinor ?? defaultFeeMinor),
      freeShippingApplied: isFree,
      estimatedDays:
        matched?.estimatedDays ?? (locale === "en" ? "2-4 business days" : "2-4 أيام عمل"),
    };
  }

  async createShipment(input: CreateShipmentInput): Promise<CreateShipmentResult> {
    const ref = `ACE-MAN-${input.orderId}-${Date.now().toString(36).toUpperCase()}`;
    return { trackingNumber: ref, providerReference: ref };
  }

  async cancelShipment(): Promise<void> {}
  async getStatus(): Promise<ShipmentStatus> {
    return "pending";
  }
}
