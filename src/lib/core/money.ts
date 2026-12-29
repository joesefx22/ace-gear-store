export type MinorAmount = bigint;

export const CURRENCY = "EGP" as const;
export const MINOR_PER_MAJOR = 100n;

export type MoneyErrorCode =
  | "INVALID_AMOUNT"
  | "NEGATIVE_AMOUNT_NOT_ALLOWED"
  | "INVALID_QUANTITY"
  | "DISCOUNT_EXCEEDS_SUBTOTAL"
  | "UNSAFE_INTEGER_CONVERSION"
  | "REGRESSED_CUMULATIVE_AMOUNT";

export class MoneyError extends Error {
  constructor(
    public readonly code: MoneyErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "MoneyError";
  }
}

const MAJOR_AMOUNT_RE = /^(-)?(\d+)(?:\.(\d{1,2}))?$/;
const MINOR_INT_RE = /^(-)?(\d+)$/;

export function toMinorFromMajorString(
  input: string,
  options: { allowNegative?: boolean } = {},
): MinorAmount {
  const trimmed = input.trim();
  const match = MAJOR_AMOUNT_RE.exec(trimmed);
  if (!match) {
    throw new MoneyError(
      "INVALID_AMOUNT",
      `Invalid monetary string (expected up to 2 decimal places): "${input}"`,
    );
  }

  const isNegative = Boolean(match[1]);
  if (isNegative && !options.allowNegative) {
    throw new MoneyError(
      "NEGATIVE_AMOUNT_NOT_ALLOWED",
      `Negative monetary amount is not allowed: "${input}"`,
    );
  }

  const whole = BigInt(match[2]);
  const frac = BigInt((match[3] ?? "").padEnd(2, "0"));
  const abs = whole * MINOR_PER_MAJOR + frac;
  return isNegative && abs !== 0n ? -abs : abs;
}

export function parseMinorUnits(
  value: bigint | number | string,
  options: { allowNegative?: boolean } = {},
): MinorAmount {
  let result: bigint;

  if (typeof value === "bigint") {
    result = value;
  } else if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new MoneyError("INVALID_AMOUNT", `Minor amount must be a safe integer: ${value}`);
    }
    result = BigInt(value);
  } else if (typeof value === "string") {
    const trimmed = value.trim();
    if (!MINOR_INT_RE.test(trimmed)) {
      throw new MoneyError("INVALID_AMOUNT", `Minor amount string must be an integer: "${value}"`);
    }
    result = BigInt(trimmed);
  } else {
    throw new MoneyError("INVALID_AMOUNT", "Unsupported minor amount type");
  }

  if (result < 0n && !options.allowNegative) {
    throw new MoneyError(
      "NEGATIVE_AMOUNT_NOT_ALLOWED",
      `Negative minor amount is not allowed: ${result.toString()}`,
    );
  }
  return result;
}

export function addMinor(...values: MinorAmount[]): MinorAmount {
  return values.reduce((sum, v) => sum + v, 0n);
}

export function subtractMinor(a: MinorAmount, b: MinorAmount): MinorAmount {
  return a - b;
}

export function multiplyMinorByQty(unitMinor: MinorAmount, quantity: number): MinorAmount {
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new MoneyError(
      "INVALID_QUANTITY",
      `Quantity must be a non-negative safe integer: ${quantity}`,
    );
  }
  return unitMinor * BigInt(quantity);
}

export function computeOrderTotals(params: {
  items: ReadonlyArray<{ unitPriceMinor: MinorAmount; quantity: number }>;
  shippingFeeMinor?: MinorAmount;
  discountMinor?: MinorAmount;
  taxMinor?: MinorAmount;
}) {
  const subtotalMinor = params.items.reduce((sum, item) => {
    if (item.unitPriceMinor < 0n) {
      throw new MoneyError("NEGATIVE_AMOUNT_NOT_ALLOWED", "Unit price cannot be negative");
    }
    return sum + multiplyMinorByQty(item.unitPriceMinor, item.quantity);
  }, 0n);

  const shippingFeeMinor = params.shippingFeeMinor ?? 0n;
  const discountMinor = params.discountMinor ?? 0n;
  const taxMinor = params.taxMinor ?? 0n;

  if (shippingFeeMinor < 0n || discountMinor < 0n || taxMinor < 0n) {
    throw new MoneyError(
      "NEGATIVE_AMOUNT_NOT_ALLOWED",
      "Shipping, discount, and tax amounts cannot be negative",
    );
  }
  if (discountMinor > subtotalMinor) {
    throw new MoneyError("DISCOUNT_EXCEEDS_SUBTOTAL", "Discount cannot exceed order subtotal");
  }

  return {
    subtotalMinor,
    shippingFeeMinor,
    discountMinor,
    taxMinor,
    totalMinor: subtotalMinor - discountMinor + shippingFeeMinor + taxMinor,
  };
}

export function computeDiscountPercent(
  priceMinor: MinorAmount,
  originalPriceMinor: MinorAmount | null | undefined,
): number | null {
  if (
    originalPriceMinor === null ||
    originalPriceMinor === undefined ||
    originalPriceMinor <= 0n ||
    priceMinor < 0n ||
    originalPriceMinor <= priceMinor
  ) {
    return null;
  }
  const diff = originalPriceMinor - priceMinor;
  return Number((diff * 100n + originalPriceMinor / 2n) / originalPriceMinor);
}

export function computeCumulativeDelta(
  lastReportedMinor: MinorAmount,
  newlyReportedMinor: MinorAmount,
): MinorAmount {
  if (lastReportedMinor < 0n || newlyReportedMinor < 0n) {
    throw new MoneyError("NEGATIVE_AMOUNT_NOT_ALLOWED", "Cumulative amounts cannot be negative");
  }
  if (newlyReportedMinor < lastReportedMinor) {
    throw new MoneyError(
      "REGRESSED_CUMULATIVE_AMOUNT",
      `Cumulative amount regressed from ${lastReportedMinor.toString()} to ${newlyReportedMinor.toString()}`,
    );
  }
  return newlyReportedMinor - lastReportedMinor;
}

export function serializeMinor(amount: MinorAmount): string {
  return amount.toString();
}

export function serializeMinorNullable(amount: MinorAmount | null | undefined): string | null {
  return amount === null || amount === undefined ? null : amount.toString();
}

export function formatMinorToMajorDecimal(amountMinor: MinorAmount): string {
  const isNegative = amountMinor < 0n;
  const abs = isNegative ? -amountMinor : amountMinor;
  const whole = abs / MINOR_PER_MAJOR;
  const frac = abs % MINOR_PER_MAJOR;
  const sign = isNegative && abs !== 0n ? "-" : "";
  return `${sign}${whole.toString()}.${frac.toString().padStart(2, "0")}`;
}

export function toSafePaymobCents(amount: MinorAmount): number {
  if (amount < 0n) {
    throw new MoneyError("NEGATIVE_AMOUNT_NOT_ALLOWED", "Paymob amount cannot be negative");
  }
  if (amount > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new MoneyError(
      "UNSAFE_INTEGER_CONVERSION",
      `Amount exceeds JS safe integer range: ${amount.toString()}`,
    );
  }
  return Number(amount);
}

export function formatMoney(
  amountMinor: MinorAmount,
  locale: "ar-EG" | "en-US" = "ar-EG",
): string {
  const isNegative = amountMinor < 0n;
  const abs = isNegative ? -amountMinor : amountMinor;
  const whole = abs / MINOR_PER_MAJOR;
  const frac = abs % MINOR_PER_MAJOR;

  const formattedWhole = new Intl.NumberFormat(locale, {
    useGrouping: true,
    maximumFractionDigits: 0,
  }).format(whole);

  const currencyFormatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: CURRENCY,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: frac === 0n ? 0 : 2,
    maximumFractionDigits: frac === 0n ? 0 : 2,
  });

  const parts = currencyFormatter.formatToParts(isNegative ? -1.23 : 1.23);
  const decimalSep = parts.find((p) => p.type === "decimal")?.value ?? ".";
  const formattedFrac =
    frac === 0n
      ? ""
      : `${decimalSep}${new Intl.NumberFormat(locale, {
          minimumIntegerDigits: 2,
          useGrouping: false,
        }).format(frac)}`;

  const formattedNumber = `${formattedWhole}${formattedFrac}`;
  let inserted = false;
  let output = "";

  for (const part of parts) {
    if (part.type === "integer") {
      if (!inserted) {
        output += formattedNumber;
        inserted = true;
      }
      continue;
    }
    if (part.type === "group" || part.type === "decimal" || part.type === "fraction") {
      continue;
    }
    output += part.value;
  }

  return output;
}
