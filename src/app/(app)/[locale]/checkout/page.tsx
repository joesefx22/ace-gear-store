import CheckoutView from "@/features/checkout/checkout-view";
import { resolveSupportedLocale } from "@/lib/intl/request";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveSupportedLocale(rawLocale);
  return <CheckoutView locale={locale} />;
}
