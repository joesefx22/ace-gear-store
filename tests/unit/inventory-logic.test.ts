import { describe, expect, it } from "vitest";

import {
  InvalidQuantityError,
  VariantConsistencyError,
  resolveAndSortTargets,
} from "@/lib/core/inventory";

describe("inventory target resolution & deadlock-free deterministic sorting", () => {
  it("merges duplicate lines and sorts products before variants in ascending ID order", () => {
    const targets = resolveAndSortTargets([
      { product: 10, variant: 55, quantity: 1 },
      { product: 9, quantity: 2 },
      { product: 3, quantity: 1 },
      { product: 10, variant: 55, quantity: 2 },
      { product: 10, variant: 12, quantity: 1 },
    ]);

    expect(targets).toEqual([
      { productId: 3, variantId: undefined, quantity: 1 },
      { productId: 9, variantId: undefined, quantity: 2 },
      { productId: 10, variantId: 12, quantity: 1 },
      { productId: 10, variantId: 55, quantity: 3 },
    ]);
  });

  it("rejects non-positive, fractional, or invalid IDs", () => {
    expect(() => resolveAndSortTargets([{ product: 1, quantity: 0 }])).toThrow(
      InvalidQuantityError,
    );
    expect(() => resolveAndSortTargets([{ product: 1, quantity: -2 }])).toThrow(
      InvalidQuantityError,
    );
    expect(() => resolveAndSortTargets([{ product: 1, quantity: 1.5 }])).toThrow(
      InvalidQuantityError,
    );
    expect(() => resolveAndSortTargets([{ product: 0, quantity: 1 }])).toThrow(
      VariantConsistencyError,
    );
  });
});
