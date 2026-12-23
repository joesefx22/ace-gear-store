import Link from "next/link";
import { getTranslations } from "next-intl/server";

import {
  PRODUCT_TYPES,
  type ProductTypeCode,
  type SupportedLocale,
} from "@/lib/core/constants";
import { cn, localePath } from "@/lib/core/util";

export default async function ProductTypeChips({
  locale,
  basePath,
  activeType,
}: {
  locale: SupportedLocale;
  basePath: string;
  activeType?: ProductTypeCode | null;
}) {
  const [tShop, tEnum] = await Promise.all([
    getTranslations({ locale, namespace: "shop" }),
    getTranslations({ locale, namespace: "enums.productType" }),
  ]);

  return (
    <div className="border-b border-border bg-background/80 backdrop-blur">
      <div className="layout-container flex gap-2 overflow-x-auto py-3.5 no-scrollbar">
        <Link
          href={localePath(locale, basePath)}
          className={cn(
            "shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition",
            !activeType
              ? "border-accent-primary bg-accent-primary text-white"
              : "border-border bg-surface text-foreground hover:border-foreground",
          )}
        >
          {tShop("allChip")}
        </Link>

        {PRODUCT_TYPES.map((typeCode) => {
          const isActive = activeType === typeCode;
          return (
            <Link
              key={typeCode}
              href={localePath(locale, `${basePath}/${typeCode}`)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition",
                isActive
                  ? "border-accent-primary bg-accent-primary text-white"
                  : "border-border bg-surface text-foreground hover:border-foreground",
              )}
            >
              {tEnum(typeCode)}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
