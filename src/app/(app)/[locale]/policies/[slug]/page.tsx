import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import RichText from "@/components/ui/rich-text";
import { SUPPORTED_LOCALES } from "@/lib/core/constants";
import { querySiteSettings } from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";

const ALLOWED_POLICIES = ["privacy", "terms", "returns"] as const;
type PolicySlug = (typeof ALLOWED_POLICIES)[number];

export const revalidate = 3600;

export function generateStaticParams(): Array<{ locale: string; slug: string }> {
  return SUPPORTED_LOCALES.flatMap((locale) =>
    ALLOWED_POLICIES.map((slug) => ({ locale, slug })),
  );
}

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const resolved = await params;
  const locale = resolveSupportedLocale(resolved.locale);
  setRequestLocale(locale);
  if (!(ALLOWED_POLICIES as readonly string[]).includes(resolved.slug)) {
    notFound();
  }
  const slug = resolved.slug as PolicySlug;

  const [tPolicies, settings] = await Promise.all([
    getTranslations({ locale, namespace: "policies" }),
    querySiteSettings(locale).catch(() => null),
  ]);

  const content = (settings as any)?.policies?.[slug];

  return (
    <div className="layout-container max-w-3xl py-12 md:py-16">
      <h1 className="mb-8 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
        {tPolicies(slug)}
      </h1>
      <article className="rounded-2xl border border-border bg-surface p-6 text-sm leading-relaxed text-text-secondary sm:p-10 sm:text-base">
        {content ? (
          <RichText data={content} enableGutter={false} enableProse />
        ) : (
          <p>{tPolicies(slug)}</p>
        )}
      </article>
    </div>
  );
}
