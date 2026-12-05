export function backendPage(value: string | null | undefined) {
  const number = Number(value ?? 1);
  return Number.isSafeInteger(number) && number >= 1 ? number : 1;
}
