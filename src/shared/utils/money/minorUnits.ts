/**
 * The backend stores money in minor units (cents, fils, yen ...). A currency's decimal places come from
 * the number formatter: JPY 0, USD 2, KWD 3. A broken or unknown code uses 2.
 */
const digitsByCurrency = new Map<string, number>();

export function currencyFractionDigits(currency: string): number {
  const code = currency.toUpperCase();
  const known = digitsByCurrency.get(code);
  if (known !== undefined) return known;
  let digits: number;
  try {
    digits =
      new Intl.NumberFormat("en", { style: "currency", currency: code }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    digits = 2;
  }
  digitsByCurrency.set(code, digits);
  return digits;
}

export function fromMinorUnits(minorUnits: number, currency: string): number {
  return minorUnits / 10 ** currencyFractionDigits(currency);
}

/** Largest price the backend accepts, in minor units. */
export const maxMinorUnits = 99_999_999;

/**
 * Turns the amount an admin typed ("12", "12.5", "12.345") into minor units without floating point.
 * Returns null when it has more decimals than the currency allows or is above the backend limit.
 */
export function toMinorUnits(text: string, currency: string): number | null {
  const digits = currencyFractionDigits(currency);
  const match = /^(\d{1,9})(?:\.(\d*))?$/.exec(text.trim());
  if (!match) return null;
  const decimals = match[2] ?? "";
  if (decimals.length > digits) return null;
  const minor = Number(match[1]) * 10 ** digits + Number(decimals.padEnd(digits, "0") || "0");
  return minor <= maxMinorUnits ? minor : null;
}

/** The text shown in a price input for an amount in minor units (no thousands separators). */
export function minorUnitsInput(minorUnits: number, currency: string): string {
  return fromMinorUnits(minorUnits, currency).toFixed(currencyFractionDigits(currency));
}
