import { NextResponse } from "next/server";

import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/lib/core/constants";
import { parseMinorUnits, serializeMinor } from "@/lib/core/money";
import { ManualShippingProvider } from "@/lib/shipping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawLocale = url.searchParams.get("locale");
  const locale =
    rawLocale && (SUPPORTED_LOCALES as readonly string[]).includes(rawLocale)
      ? (rawLocale as "ar" | "en")
      : DEFAULT_LOCALE;

  const governorateCode = url.searchParams.get("governorateCode");
  const subtotalParam = url.searchParams.get("subtotalMinor");

  const provider = new ManualShippingProvider();

  if (governorateCode) {
    const subtotalMinor = subtotalParam ? parseMinorUnits(subtotalParam) : 0n;
    const quote = await provider.calculateRate({
      governorateCode,
      subtotalMinor,
      locale,
    });
    return NextResponse.json({
      quote: {
        ...quote,
        feeMinor: serializeMinor(quote.feeMinor),
      },
    });
  }

  const rates = await provider.getAllRates(locale);
  return NextResponse.json({
    rates: rates.map((r) => ({
      ...r,
      feeMinor: serializeMinor(r.feeMinor),
    })),
  });
}
