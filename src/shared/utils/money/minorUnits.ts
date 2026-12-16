/**
 * The backend stores money in minor units (cents, fils, yen ...). How many decimal places a currency has
 * follows ISO 4217, the same table the backend uses (CurrencyMinorUnits.php), so every screen and the
 * server agree: JPY 0, USD 2, KWD and IQD 3. Any other or unknown code has 2.
 */
const zeroDecimalCurrencies = new Set([
  "BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW", "PYG",
  "RWF", "UGX", "UYI", "VND", "VUV", "XAF", "XOF", "XPF",
]);
const threeDecimalCurrencies = new Set(["BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"]);
const fourDecimalCurrencies = new Set(["CLF", "UYW"]);

export function currencyFractionDigits(currency: string): number {
  const code = currency.trim().toUpperCase();
  if (zeroDecimalCurrencies.has(code)) return 0;
  if (threeDecimalCurrencies.has(code)) return 3;
  if (fourDecimalCurrencies.has(code)) return 4;
  return 2;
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
