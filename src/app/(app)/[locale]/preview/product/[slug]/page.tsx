import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import type { Metadata } from "next";

import ProductDetail from "@/features/catalog/product/product-detail";
import { getDecodedSlug } from "@/lib/core/util";
import { queryProductBySlug } from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type RouteProps = {
  params: Promise<{ locale: string; slug: string }>;
};

export default async function PreviewProductPage({ params }: RouteProps) {
  const resolved = await params;
  const locale = resolveSupportedLocale(resolved.locale);
  setRequestLocale(locale);

  const { isEnabled } = await draftMode();
  if (!isEnabled) notFound();

  const slug = await getDecodedSlug(Promise.resolve({ slug: resolved.slug }));
  const product = await queryProductBySlug(slug, locale, { draft: true });
  if (!product) notFound();

  return <ProductDetail product={product} locale={locale} />;
}
