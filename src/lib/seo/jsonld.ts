import type { SupportedLocale } from "@/lib/core/constants";
import type { ProductDetailDTO } from "@/lib/core/types";

import { CURRENCY, parseMinorUnits } from "@/lib/core/money";
import { calculateAverageRating, extractRichTextText } from "@/lib/core/util";
import { publicEnv } from "@/lib/env/public";

function minorToDecimalString(minor: string): string {
  const value = parseMinorUnits(minor);
  const whole = value / 100n;
  const frac = value % 100n;
  return frac === 0n ? whole.toString() : `${whole.toString()}.${frac.toString().padStart(2, "0")}`;
}

export function generateJsonLdProduct(product: ProductDetailDTO, locale: SupportedLocale) {
  const base = publicEnv.BASE_URL.replace(/\/+$/, "");
  const url = `${base}/${locale}/product/${encodeURIComponent(product.slug)}`;
  const image = product.primaryImage?.url ?? product.gallery[0]?.media.url ?? undefined;
  const hasVariants = product.variantGroups.length > 0;
  const minStr = hasVariants ? product.priceRangeMinor.min : product.priceMinor;
  const maxStr = hasVariants ? product.priceRangeMinor.max : product.priceMinor;
  const availability =
    product.available > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const itemCondition =
    product.condition === "used"
      ? "https://schema.org/UsedCondition"
      : "https://schema.org/NewCondition";

  const offers =
    hasVariants && minStr !== maxStr
      ? {
          "@type": "AggregateOffer",
          "@id": `${url}#offer`,
          url,
          priceCurrency: CURRENCY,
          lowPrice: minorToDecimalString(minStr),
          highPrice: minorToDecimalString(maxStr),
          availability,
          itemCondition,
        }
      : {
          "@type": "Offer",
          "@id": `${url}#offer`,
          url,
          priceCurrency: CURRENCY,
          price: minorToDecimalString(minStr),
          availability,
          itemCondition,
        };

  const reviews = product.reviews ?? [];
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.title,
    description: extractRichTextText(product.description),
    url,
    ...(image ? { image } : {}),
    dateModified: product.updatedAt,
    brand: { "@type": "Brand", name: product.brand?.canonicalName ?? publicEnv.SITE_NAME },
    offers,
    ...(reviews.length > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: calculateAverageRating(reviews).toFixed(1),
            reviewCount: reviews.length,
          },
          review: reviews.map((r) => ({
            "@type": "Review",
            "@id": `${url}#review-${r.id}`,
            author: { "@type": "Person", name: r.authorName },
            datePublished: r.createdAt,
            reviewBody: r.body,
            reviewRating: {
              "@type": "Rating",
              ratingValue: r.rating,
              bestRating: "5",
              worstRating: "1",
            },
          })),
        }
      : {}),
  };
}

export function generateJsonLdBreadcrumbs(
  items: Array<{ name: string; path: string }>,
  locale: SupportedLocale,
) {
  const base = publicEnv.BASE_URL.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${base}/${locale}${item.path === "/" ? "" : item.path}`,
    })),
  };
}

export function generateJsonLdHome(settings: any, locale: SupportedLocale) {
  const base = publicEnv.BASE_URL.replace(/\/+$/, "");
  const title = settings?.home?.title || publicEnv.SITE_NAME;
  const description = extractRichTextText(settings?.home?.description);
  const logoUrl = settings?.home?.logo?.url || settings?.home?.imageMeta?.url;
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${base}/${locale}#website`,
      name: title,
      url: `${base}/${locale}`,
      description,
      inLanguage: locale === "en" ? "en-US" : "ar-EG",
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${base}#organization`,
      name: publicEnv.SITE_NAME,
      url: base,
      ...(logoUrl ? { logo: { "@type": "ImageObject", url: logoUrl } } : {}),
    },
  ];
}

export function generateJsonLdFaq(
  faqs: Array<{ question: string; answer: string }>,
  title: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    name: `${title} FAQ`,
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}
