import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import type { SupportedLocale } from "@/lib/core/constants";
import type { ProductDetailDTO } from "@/lib/core/types";

import Faq from "@/components/ui/faq";
import RichText from "@/components/ui/rich-text";
import ProductCard from "@/features/catalog/product-card";
import ProductGallery from "@/features/catalog/product/product-gallery";
import ProductPurchase from "@/features/catalog/product/product-purchase";
import ProductReviews from "@/features/catalog/product/product-reviews";
import ProductSpecs from "@/features/catalog/product/product-specs";
import { getSportAccent, localePath } from "@/lib/core/util";

export default async function ProductDetail({
  product,
  locale,
}: {
  product: ProductDetailDTO;
  locale: SupportedLocale;
}) {
  const [tProduct, tNav, tEnum] = await Promise.all([
    getTranslations({ locale, namespace: "product" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "enums" }),
  ]);

  const accent = getSportAccent(product.sportType);
  const sportRoute =
    product.sportType === "general" ? "/categories" : `/${product.sportType}`;

  return (
    <div className="layout-container pb-24 pt-6 md:pb-16 md:pt-10">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-text-muted"
      >
        <Link href={localePath(locale, "/")} className="hover:text-foreground">
          {tNav("home")}
        </Link>
        <span>/</span>
        <Link
          href={localePath(locale, sportRoute)}
          className="hover:text-foreground"
        >
          {tEnum(`sport.${product.sportType}`)}
        </Link>
        <span>/</span>
        <span className="truncate font-medium text-foreground">
          {product.title}
        </span>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          <ProductGallery
            gallery={product.gallery}
            title={product.title}
            glbModelUrl={product.glbModelUrl}
            accentHex={accent.hex}
            specs={product.specs}
            locale={locale}
          />
        </div>

        <div className="flex flex-col gap-6 lg:col-span-5">
          <div>
            {product.brand ? (
              <Link
                href={`${localePath(locale, "/categories")}?brand=${encodeURIComponent(product.brand.slug)}`}
                className="text-xs font-bold uppercase tracking-wider text-accent-primary hover:underline"
              >
                {product.brand.displayName}
              </Link>
            ) : null}
            <h1 className="mt-1.5 text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">
              {product.title}
            </h1>
          </div>

          <Suspense
            fallback={
              <div className="h-44 animate-pulse rounded-2xl bg-surface-2" />
            }
          >
            <ProductPurchase product={product} locale={locale} />
          </Suspense>

          <ProductSpecs specs={product.specs} locale={locale} />
        </div>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {product.description ? (
            <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
              <h2 className="mb-4 text-xl font-bold text-foreground">
                {tProduct("descriptionTitle")}
              </h2>
              <div className="text-sm leading-relaxed text-text-secondary sm:text-base">
                <RichText
                  data={product.description as any}
                  enableGutter={false}
                  enableProse={true}
                />
              </div>
            </section>
          ) : null}

          <Faq
            faqs={product.faqs}
            title={product.title}
            heading={tProduct("faqTitle")}
            className="mt-8"
          />
        </div>
      </div>

      <ProductReviews
        reviews={product.reviews}
        productId={product.id}
        locale={locale}
      />

      {product.relatedProducts.length > 0 ? (
        <section className="mt-16 border-t border-border pt-10">
          <h2 className="mb-6 text-xl font-bold text-foreground sm:text-2xl">
            {tProduct("relatedProducts")}
          </h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {product.relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} locale={locale} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
