import type { ComponentProps } from "react";

import { cn } from "@/lib/core/util";

export default function Input({
  className,
  type,
  ...props
}: ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "mt-2 flex h-10 w-full min-w-0 rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-foreground outline-none transition placeholder:text-text-muted focus:border-accent-primary disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
