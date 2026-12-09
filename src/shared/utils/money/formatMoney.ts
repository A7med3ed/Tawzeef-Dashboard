import { formatNumber } from "@/i18n/format";

export function formatMoney(minorUnits: number, currency = "USD") {
  return formatNumber(minorUnits / 100, {
    style: "currency",
    currency: currency.toUpperCase(),
  });
}
