"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FiSearch } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";

import { localePath } from "@/lib/core/util";

export default function HeroSearch({ locale }: { locale: SupportedLocale }) {
  const t = useTranslations("hero");
  const tGeneral = useTranslations("general");
  const router = useRouter();
  const [q, setQ] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    const base = localePath(locale, "/categories");
    router.push(term ? `${base}?q=${encodeURIComponent(term)}` : base);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative w-full max-w-lg"
      role="search"
    >
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("searchPlaceholder")}
        aria-label={tGeneral("search")}
        className="h-13 w-full rounded-full border border-white/15 bg-white/8 px-5 pe-14 text-sm text-white outline-none backdrop-blur-md transition placeholder:text-white/55 focus:border-accent-primary focus:bg-white/12"
      />
      <button
        type="submit"
        aria-label={tGeneral("search")}
        className="absolute end-1.5 top-1.5 flex h-10 w-10 items-center justify-center rounded-full bg-accent-primary text-white transition hover:bg-accent-primary-hover"
      >
        <FiSearch className="h-4 w-4" />
      </button>
    </form>
  );
}
