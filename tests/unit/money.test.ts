import { describe, expect, it } from "vitest";

import {
  MoneyError,
  addMinor,
  computeCumulativeDelta,
  computeDiscountPercent,
  computeOrderTotals,
  formatMinorToMajorDecimal,
  formatMoney,
  multiplyMinorByQty,
  parseMinorUnits,
  serializeMinor,
  serializeMinorNullable,
  subtractMinor,
  toMinorFromMajorString,
  toSafePaymobCents,
} from "@/lib/core/money";

describe("BIGINT minor-units money arithmetic (EGP piastres)", () => {
  it("parses exact major strings without floating-point drift", () => {
    expect(toMinorFromMajorString("0")).toBe(0n);
    expect(toMinorFromMajorString("19.99")).toBe(1999n);
    expect(toMinorFromMajorString("4500")).toBe(450000n);
    expect(toMinorFromMajorString("125.5")).toBe(12550n);
    expect(toMinorFromMajorString("-10.25", { allowNegative: true })).toBe(-1025n);

    expect(() => toMinorFromMajorString("-5")).toThrow(MoneyError);
    expect(() => toMinorFromMajorString("12.345")).toThrow(MoneyError);
    expect(() => toMinorFromMajorString("abc")).toThrow(MoneyError);
  });

  it("parses minor units safely from bigint, safe integers, and numeric strings", () => {
    expect(parseMinorUnits(500000)).toBe(500000n);
    expect(parseMinorUnits("780000")).toBe(780000n);
    expect(parseMinorUnits(1234567890123456789n)).toBe(1234567890123456789n);
    expect(() => parseMinorUnits(12.5)).toThrow(MoneyError);
    expect(() => parseMinorUnits(-1)).toThrow(MoneyError);
    expect(parseMinorUnits(-100, { allowNegative: true })).toBe(-100n);
  });

  it("computes order totals, discounts, and cumulative deltas accurately", () => {
    const totals = computeOrderTotals({
      items: [
        { unitPriceMinor: 1150000n, quantity: 1 },
        { unitPriceMinor: 540000n, quantity: 2 },
      ],
      shippingFeeMinor: 6500n,
      discountMinor: 50000n,
      taxMinor: 0n,
    });

    expect(totals.subtotalMinor).toBe(2230000n);
    expect(totals.totalMinor).toBe(2186500n);

    expect(addMinor(100n, 250n, 50n)).toBe(400n);
    expect(subtractMinor(500n, 175n)).toBe(325n);
    expect(multiplyMinorByQty(1999n, 3)).toBe(5997n);
    expect(() => multiplyMinorByQty(100n, -1)).toThrow(MoneyError);

    expect(computeDiscountPercent(900000n, 1200000n)).toBe(25);
    expect(computeDiscountPercent(1200000n, 1200000n)).toBeNull();
    expect(computeDiscountPercent(1200000n, null)).toBeNull();

    expect(computeCumulativeDelta(0n, 300000n)).toBe(300000n);
    expect(computeCumulativeDelta(300000n, 500000n)).toBe(200000n);
    expect(computeCumulativeDelta(500000n, 500000n)).toBe(0n);
    expect(() => computeCumulativeDelta(500000n, 400000n)).toThrow(MoneyError);
  });

  it("serializes minor units, guards Paymob safe integer bounds, and formats EGP", () => {
    expect(serializeMinor(450000n)).toBe("450000");
    expect(serializeMinorNullable(null)).toBeNull();
    expect(toSafePaymobCents(1150000n)).toBe(1150000);
    expect(() => toSafePaymobCents(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toThrow(
      MoneyError,
    );

    const en = formatMoney(1150000n, "en-US");
    const ar = formatMoney(1150000n, "ar-EG");
    expect(en).toContain("11,500");
    expect(ar.length).toBeGreaterThan(4);
  });

  it("formats minor units to exact 2-decimal EGP strings for InstaPay without truncating piasters", () => {
    expect(formatMinorToMajorDecimal(49987n)).toBe("499.87");
    expect(formatMinorToMajorDecimal(50000n)).toBe("500.00");
    expect(formatMinorToMajorDecimal(49905n)).toBe("499.05");
    expect(formatMinorToMajorDecimal(1n)).toBe("0.01");
    expect(formatMinorToMajorDecimal(0n)).toBe("0.00");
    expect(formatMinorToMajorDecimal(123456789012345n)).toBe("1234567890123.45");
    expect(formatMinorToMajorDecimal(-49987n)).toBe("-499.87");
    expect(toMinorFromMajorString(formatMinorToMajorDecimal(49987n))).toBe(49987n);
  });
});
