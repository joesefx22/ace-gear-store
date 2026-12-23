import type { SupportedLocale } from "@/lib/core/constants";

import { cn, formatMinorPrice } from "@/lib/core/util";

export default function Price({
  amountMinor,
  minMinor,
  maxMinor,
  locale = "ar",
  className,
  as = "span",
}: {
  amountMinor?: bigint | number | string | null;
  minMinor?: bigint | number | string | null;
  maxMinor?: bigint | number | string | null;
  locale?: SupportedLocale;
  className?: string;
  as?: "span" | "p";
}) {
  const Tag = as;

  if (
    minMinor != null &&
    maxMinor != null &&
    String(minMinor) !== String(maxMinor)
  ) {
    return (
      <Tag className={cn("num-tabular font-bold", className)}>
        {formatMinorPrice(minMinor, locale)} – {formatMinorPrice(maxMinor, locale)}
      </Tag>
    );
  }

  const single = amountMinor ?? minMinor;
  if (single == null) return null;

  return (
    <Tag className={cn("num-tabular font-bold", className)}>
      {formatMinorPrice(single, locale)}
    </Tag>
  );
}
