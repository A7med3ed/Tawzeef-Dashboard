const selectedSelector =
  '[aria-current="page"], [aria-selected="true"], [aria-pressed="true"], .detail-tab--active';

/** Scroll this row only: never move the page or another scroll container. */
export function centerRowSelection(
  row: HTMLElement,
  animate: boolean,
  preferred?: HTMLElement | null,
) {
  if (
    !window.matchMedia?.("(max-width: 800px)").matches ||
    row.scrollWidth <= row.clientWidth + 1
  )
    return;
  const selected =
    preferred && row.contains(preferred) && preferred.matches(selectedSelector)
      ? preferred
      : row.querySelector<HTMLElement>(selectedSelector);
  if (!selected || typeof row.scrollBy !== "function") return;
  const bounds = row.getBoundingClientRect();
  const item = selected.getBoundingClientRect();
  const left =
    item.left +
    item.width / 2 -
    (bounds.left + row.clientLeft + row.clientWidth / 2);
  if (Math.abs(left) < 1) return;
  // Physical coordinates also work with negative scroll offsets in RTL.
  row.scrollBy({
    left,
    top: 0,
    behavior:
      animate &&
      !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "smooth"
        : "instant",
  });
}
