import { formatNumber } from "@/i18n/format";
import { currencyFractionDigits, fromMinorUnits } from "./minorUnits";

export function formatMoney(minorUnits: number, currency = "USD") {
  const digits = currencyFractionDigits(currency);
  return formatNumber(fromMinorUnits(minorUnits, currency), {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** For amounts already in whole currency units, such as a plan's 30-day price. */
export function formatWholeMoney(amount: number, currency = "USD") {
  return formatNumber(amount, { style: "currency", currency: currency.toUpperCase() });
}
