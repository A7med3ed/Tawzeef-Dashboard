
export function formatMoney(minorUnits: number, currency = "USD") {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(minorUnits / 100);
}
