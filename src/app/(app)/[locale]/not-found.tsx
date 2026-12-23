import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("general");

  return (
    <div className="layout-container flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="num-tabular text-7xl font-extrabold text-accent-primary">
        404
      </p>
      <h1 className="mt-4 text-2xl font-bold text-foreground">
        {t("pageNotFound")}
      </h1>
      <Link
        href="/"
        className="mt-8 rounded-full bg-accent-primary px-8 py-3 text-sm font-bold text-white transition hover:bg-accent-primary-hover"
      >
        {t("goHome")}
      </Link>
    </div>
  );
}
