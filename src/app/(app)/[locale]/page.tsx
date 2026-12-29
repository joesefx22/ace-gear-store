import { getTranslations, setRequestLocale } from "next-intl/server";

import ProductCard from "@/features/catalog/product-card";
import BentoCta from "@/features/home/bento-cta";
import BrandsSection from "@/features/home/brands-section";
import HeroSection from "@/features/home/hero-section";
import NewArrivalsCarousel from "@/features/home/new-arrivals";
import SourcesSection from "@/features/home/sources-section";
import SportGateway from "@/features/home/sport-gateway";
import { toMediaDTO } from "@/lib/core/adapter";
import {
  queryBrands,
  queryHomeNewArrivals,
  querySiteSettings,
  querySportCounts,
} from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";
import { generateJsonLdHome } from "@/lib/seo/jsonld";

export const revalidate = 3600;

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveSupportedLocale(rawLocale);
  setRequestLocale(locale);

  const [settings, sportCounts, newArrivals, brands, tArrivals] =
    await Promise.all([
      querySiteSettings(locale).catch(() => null),
      querySportCounts().catch(() => ({ padel: 0, tennis: 0, shoes: 0 })),
      queryHomeNewArrivals(locale, 10).catch(() => []),
      queryBrands(locale).catch(() => []),
      getTranslations({ locale, namespace: "home.newArrivals" }),
    ]);

  const homeSettings = (settings as any)?.home;
  const heroImage = toMediaDTO(homeSettings?.heroImage);
  const models3d = {
    padel: toMediaDTO(homeSettings?.hero3dModel)?.url ?? "/models/padel-racket.glb",
    tennis: toMediaDTO(homeSettings?.tennis3dModel)?.url ?? "/models/tennis-racket.glb",
    shoes: toMediaDTO(homeSettings?.shoes3dModel)?.url ?? "/models/court-shoe.glb",
  };

  return (
    <>
      {settings ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(generateJsonLdHome(settings, locale)).replace(
              /</g,
              "\\u003c",
            ),
          }}
        />
      ) : null}

      <HeroSection
        locale={locale}
        heroImage={heroImage}
        tagline={homeSettings?.tagline}
        models3d={models3d}
      />

      <SportGateway locale={locale} counts={sportCounts} />

      <NewArrivalsCarousel
        locale={locale}
        title={tArrivals("title")}
        subtitle={tArrivals("subtitle")}
      >
        {newArrivals.map((product) => (
          <ProductCard key={product.id} product={product} locale={locale} />
        ))}
      </NewArrivalsCarousel>

      <BrandsSection locale={locale} brands={brands} />

      <SourcesSection
        locale={locale}
        intro={(settings as any)?.sourcesIntro}
      />

      <BentoCta
        locale={locale}
        whatsappNumber={(settings as any)?.footer?.social?.whatsappNumber}
      />
    </>
  );
}
