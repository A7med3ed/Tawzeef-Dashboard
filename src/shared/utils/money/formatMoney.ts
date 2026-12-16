import { formatNumber } from "@/i18n/format";
import { fromMinorUnits } from "./minorUnits";

export function formatMoney(minorUnits: number, currency = "USD") {
  return formatNumber(fromMinorUnits(minorUnits, currency), {
    style: "currency",
    currency: currency.toUpperCase(),
  });
}

/** For amounts already in whole currency units, such as a plan's 30-day price. */
export function formatWholeMoney(amount: number, currency = "USD") {
  return formatNumber(amount, { style: "currency", currency: currency.toUpperCase() });
}
