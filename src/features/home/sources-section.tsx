import { getTranslations } from "next-intl/server";

import type { SupportedLocale } from "@/lib/core/constants";

export default async function SourcesSection({
  locale,
  intro,
}: {
  locale: SupportedLocale;
  intro?: string | null;
}) {
  const t = await getTranslations({ locale, namespace: "home.sources" });

  const regions = [
    { code: "AE", key: "uae" as const },
    { code: "CN", key: "china" as const },
    { code: "US", key: "usa" as const },
  ];

  return (
    <section className="border-y border-border bg-surface py-16 md:py-20">
      <div className="layout-container">
        <div className="mb-10 max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {t("title")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-text-secondary sm:text-base">
            {intro || t("subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {regions.map((r) => (
            <div
              key={r.code}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-6"
            >
              <span className="num-tabular inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-studio text-xs font-extrabold text-accent-primary">
                {r.code}
              </span>
              <h3 className="text-lg font-bold text-foreground">
                {t(`${r.key}.country`)}
              </h3>
              <p className="text-sm leading-relaxed text-text-secondary">
                {t(`${r.key}.desc`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
