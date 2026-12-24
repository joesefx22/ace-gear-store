import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import type { SupportedLocale } from "@/lib/core/constants";
import type { ProductCardDTO } from "@/lib/core/types";

import { Badge, ConditionBadge } from "@/components/ui/badge";
import Price from "@/components/ui/price";
import { ProductCard3DTrigger } from "@/features/catalog/quick-3d-modal";
import { computeDiscountPercent, parseMinorUnits } from "@/lib/core/money";
import { getSportAccent, localePath } from "@/lib/core/util";

export default async function ProductCard({
  product,
  locale,
}: {
  product: ProductCardDTO;
  locale: SupportedLocale;
}) {
  const [tEnum, tProduct] = await Promise.all([
    getTranslations({ locale, namespace: "enums" }),
    getTranslations({ locale, namespace: "product" }),
  ]);

  const price = parseMinorUnits(product.priceMinor);
  const orig = product.originalPriceMinor
    ? parseMinorUnits(product.originalPriceMinor)
    : null;
  const discountPct = computeDiscountPercent(price, orig);
  const accent = getSportAccent(product.sportType);

  const conditionLabel =
    product.condition === "used" && product.conditionGrade
      ? tEnum(`conditionGrade.${product.conditionGrade}`)
      : tEnum(`condition.${product.condition}`);

  const isOutOfStock = product.available <= 0;

  return (
    <div
      data-testid="product-card"
      data-product-id={product.id}
      data-product-slug={product.slug}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-all duration-300 hover:-translate-y-1 hover:border-border-strong hover:shadow-xl"
      style={{ ["--card-sport-glow" as string]: accent.glow }}
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-studio">
        <Link
          href={localePath(locale, `/product/${product.slug}`)}
          className="block h-full w-full"
        >
          {product.primaryImage?.url ? (
            <Image
              src={product.primaryImage.url}
              alt={product.primaryImage.alt || product.title}
              fill
              sizes="(min-width: 1280px) 24vw, (min-width: 768px) 32vw, 48vw"
              quality={82}
              className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-text-muted">
              {product.brand?.canonicalName || "ACE GEAR"}
            </div>
          )}
        </Link>

        <ConditionBadge
          condition={product.condition}
          conditionGrade={product.conditionGrade}
          label={conditionLabel}
          size="sm"
          className="pointer-events-none absolute start-2.5 top-2.5"
        />

        {isOutOfStock ? (
          <Badge
            variant="neutral"
            size="sm"
            className="pointer-events-none absolute end-2.5 top-2.5 border-transparent bg-black/75 text-white"
          >
            {tProduct("outOfStock")}
          </Badge>
        ) : discountPct ? (
          <Badge
            variant="error"
            size="sm"
            className="num-tabular pointer-events-none absolute end-2.5 top-2.5 border-transparent bg-error text-white"
          >
            -{discountPct}%
          </Badge>
        ) : null}

        <ProductCard3DTrigger product={product} locale={locale} />
      </div>

      <Link
        href={localePath(locale, `/product/${product.slug}`)}
        className="flex flex-1 flex-col justify-between gap-2.5 p-3.5 sm:p-4"
      >
        <div>
          {product.brand ? (
            <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
              {product.brand.displayName}
            </p>
          ) : null}
          <h3
            data-testid="product-card-title"
            className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-accent-primary"
          >
            {product.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-baseline gap-2 pt-1">
          <Price
            amountMinor={product.priceMinor}
            locale={locale}
            className="text-base text-foreground sm:text-lg"
          />
          {discountPct && product.originalPriceMinor ? (
            <Price
              amountMinor={product.originalPriceMinor}
              locale={locale}
              className="text-xs font-medium text-text-muted line-through"
            />
          ) : null}
        </div>
      </Link>
    </div>
  );
}
