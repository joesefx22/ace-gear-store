import type { ReactNode } from "react";

import type { ConditionGrade, ProductCondition } from "@/lib/core/constants";

import { cn } from "@/lib/core/util";

type BadgeVariant =
  | "neutral"
  | "primary"
  | "success"
  | "warning"
  | "error"
  | "padel"
  | "shoes";

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  neutral: "bg-surface-2 text-foreground border-border",
  primary: "bg-accent-primary text-white border-accent-primary",
  success: "bg-success/15 text-success border-success/30",
  warning: "bg-warning/15 text-warning border-warning/30",
  error: "bg-error/15 text-error border-error/30",
  padel: "bg-accent-padel/15 text-accent-padel border-accent-padel/30",
  shoes: "bg-accent-shoes/15 text-accent-shoes border-accent-shoes/30",
};

export function Badge({
  children,
  variant = "neutral",
  size = "md",
  className,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border font-semibold whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-3 py-1 text-xs",
        VARIANT_STYLES[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ConditionBadge({
  condition,
  conditionGrade,
  label,
  size = "sm",
  className,
}: {
  condition: ProductCondition;
  conditionGrade?: ConditionGrade | null;
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const variant: BadgeVariant =
    condition === "new"
      ? "success"
      : conditionGrade === "like_new"
        ? "primary"
        : "neutral";

  return (
    <Badge variant={variant} size={size} className={className}>
      {label}
    </Badge>
  );
}
