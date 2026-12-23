"use client";

import type { ButtonHTMLAttributes, MouseEvent } from "react";

import { trackPixelEvent } from "@/components/layout/analytics";
import { cn } from "@/lib/core/util";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "select";

export type ButtonSize = "sm" | "md" | "lg" | "icon" | "clear";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  selected?: boolean;
  eventName?: string;
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  clear: "",
  sm: "h-9 px-3.5 text-xs rounded-lg",
  md: "h-11 px-5 text-sm rounded-xl",
  lg: "h-12 px-7 text-base rounded-xl",
  icon: "h-10 w-10 rounded-full p-0",
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-accent-primary text-white hover:bg-accent-primary-hover shadow-sm",
  secondary: "bg-surface-2 text-foreground hover:bg-border",
  outline: "border border-border-strong bg-transparent text-foreground hover:border-foreground",
  ghost: "bg-transparent text-foreground hover:bg-surface-2",
  danger: "bg-error text-white hover:opacity-90",
  select: "border border-border bg-surface text-foreground hover:border-foreground",
};

export default function Button({
  className,
  variant = "primary",
  size = "md",
  selected = false,
  type = "button",
  eventName,
  onClick,
  ...props
}: ButtonProps) {
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (eventName) trackPixelEvent(eventName);
    onClick?.(e);
  };

  return (
    <button
      type={type}
      onClick={handleClick}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold transition-colors cursor-pointer whitespace-nowrap",
        "disabled:pointer-events-none disabled:opacity-45",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        SIZE_CLASSES[size],
        VARIANT_CLASSES[variant],
        selected && "border-accent-primary bg-accent-primary/10 text-accent-primary",
        className,
      )}
      {...props}
    />
  );
}
