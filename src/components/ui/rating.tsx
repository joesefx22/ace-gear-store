"use client";

import { FaStar } from "react-icons/fa";

import type { HTMLAttributes } from "react";

import { cn } from "@/lib/core/util";

type RatingProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  value: number;
  max?: number;
  getAriaLabel: (value: number) => string;
  onChange: (value: number) => void;
};

export default function Rating({
  value,
  max = 5,
  getAriaLabel,
  onChange,
  className,
  ...props
}: RatingProps) {
  return (
    <div
      role="radiogroup"
      className={cn("mt-2 flex items-center gap-3", className)}
      {...props}
    >
      <div className="flex items-center gap-1">
        {Array.from({ length: max }).map((_, index) => {
          const option = index + 1;
          const active = option <= value;

          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={option === value}
              aria-label={getAriaLabel(option)}
              onClick={() => onChange(option)}
              className="cursor-pointer transition"
            >
              <FaStar
                className={cn(
                  "h-6 w-6 transition",
                  active
                    ? "text-warning"
                    : "text-border-strong hover:text-text-secondary",
                )}
              />
            </button>
          );
        })}
      </div>

      <div className="num-tabular text-sm text-text-secondary">
        {value}/{max}
      </div>
    </div>
  );
}
