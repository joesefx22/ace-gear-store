import type { SupportedLocale } from "@/lib/core/constants";
import type { MediaAssetDTO } from "@/lib/core/types";

import HeroScrollCinema from "@/features/home/hero-scroll-cinema";

export default function HeroSection({
  locale,
}: {
  locale: SupportedLocale;
  heroImage?: MediaAssetDTO | null;
  tagline?: string | null;
  models3d?: { padel?: string | null; tennis?: string | null; shoes?: string | null };
}) {
  return <HeroScrollCinema locale={locale} />;
}
