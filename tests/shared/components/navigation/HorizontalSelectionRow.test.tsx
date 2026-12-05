import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { centerRowSelection } from "@/shared/utils/navigation/centerRowSelection";

let mobile = true;
let reducedMotion = false;
let serial = 0;
const frames = new Map<number, FrameRequestCallback>();
const disconnect = vi.fn();
let resized: () => void;

beforeEach(() => {
  mobile = true;
  reducedMotion = false;
  frames.clear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("max-width") ? mobile : reducedMotion,
    })),
  );
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((callback: FrameRequestCallback) => {
      frames.set(++serial, callback);
      return serial;
    }),
  );
  vi.stubGlobal(
    "cancelAnimationFrame",
    vi.fn((id: number) => frames.delete(id)),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe = vi.fn();
      disconnect = disconnect;
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function flush() {
  act(() => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(0));
  });
}

function measure(
  row: HTMLElement,
  selected: HTMLElement,
  left = 240,
  scrollWidth = 700,
) {
  Object.defineProperties(row, {
    clientWidth: { configurable: true, value: 200 },
    scrollWidth: { configurable: true, value: scrollWidth },
  });
  vi.spyOn(row, "getBoundingClientRect").mockReturnValue({
    left: 0,
    width: 200,
  } as DOMRect);
  vi.spyOn(selected, "getBoundingClientRect").mockReturnValue({
    left,
    width: 80,
  } as DOMRect);
  const scroll = vi.fn();
  row.scrollBy = scroll;
  return scroll;
}

it.each([
  'aria-current="page"',
  'aria-selected="true"',
  'aria-pressed="true"',
  'class="detail-tab--active"',
])("recognizes selection marked by %s", (attribute) => {
  const row = document.createElement("div");
  row.innerHTML = `<button ${attribute}>Selected</button>`;
  const scroll = measure(row, row.firstElementChild as HTMLElement);
  centerRowSelection(row, true);
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    left: 180,
    top: 0,
    behavior: "smooth",
  });
});

it("keeps desktop rows and rows without overflow unchanged", () => {
  const row = document.createElement("div");
  row.innerHTML = '<button aria-selected="true">Selected</button>';
  const scroll = measure(row, row.firstElementChild as HTMLElement);
  mobile = false;
  centerRowSelection(row, true);
  mobile = true;
  Object.defineProperty(row, "scrollWidth", { value: 200 });
  centerRowSelection(row, true);
  expect(scroll).not.toHaveBeenCalled();
});

it("uses physical horizontal coordinates in RTL and respects reduced motion", () => {
  const row = document.createElement("div");
  row.dir = "rtl";
  row.innerHTML = '<button aria-selected="true">Selected</button>';
  const scroll = measure(row, row.firstElementChild as HTMLElement, -80);
  reducedMotion = true;
  centerRowSelection(row, true);
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    left: -140,
    top: 0,
    behavior: "instant",
  });
});

it("ignores missing selections and already centered items", () => {
  const row = document.createElement("div");
  row.innerHTML = "<button>Item</button>";
  const item = row.firstElementChild as HTMLElement;
  const scroll = measure(row, item, 60);
  centerRowSelection(row, true);
  item.setAttribute("aria-selected", "true");
  centerRowSelection(row, true);
  expect(scroll).not.toHaveBeenCalled();
});

it("centers initial and changed selections, but not unrelated re-renders", () => {
  const view = (selection: string) => (
    <HorizontalSelectionRow
      as="nav"
      aria-label="Sections"
      selection={selection}
    >
      <button aria-current={selection === "one" ? "page" : undefined}>
        One
      </button>
      <button aria-current={selection === "two" ? "page" : undefined}>
        Two
      </button>
    </HorizontalSelectionRow>
  );
  const { rerender } = render(view("one"));
  const row = screen.getByRole("navigation");
  const scroll = measure(row, screen.getByText("One"));
  measure(row, screen.getByText("Two"), 340);
  row.scrollBy = scroll;
  flush();
  expect(scroll).toHaveBeenLastCalledWith({
    left: 180,
    top: 0,
    behavior: "instant",
  });
  scroll.mockClear();
  rerender(view("one"));
  flush();
  expect(scroll).not.toHaveBeenCalled();
  rerender(view("two"));
  flush();
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    left: 280,
    top: 0,
    behavior: "smooth",
  });
});

it("centers the clicked active quick filter when multiple filters are active", () => {
  render(
    <HorizontalSelectionRow selection="combined">
      <button aria-pressed="true">Urgent</button>
      <button aria-pressed="true">Assigned to me</button>
    </HorizontalSelectionRow>,
  );
  const first = screen.getByText("Urgent");
  const second = screen.getByText("Assigned to me");
  const row = first.parentElement!;
  const scroll = measure(row, first);
  measure(row, second, 340);
  row.scrollBy = scroll;
  flush();
  scroll.mockClear();
  fireEvent.click(second);
  flush();
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    left: 280,
    top: 0,
    behavior: "smooth",
  });
});

it("recenters after resizing and cancels pending work on unmount", () => {
  const { unmount } = render(
    <HorizontalSelectionRow selection="one">
      <button aria-pressed="true">One</button>
    </HorizontalSelectionRow>,
  );
  const item = screen.getByText("One");
  const row = item.parentElement!;
  const scroll = measure(row, item);
  flush();
  scroll.mockClear();
  resized();
  flush();
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    left: 180,
    top: 0,
    behavior: "instant",
  });
  fireEvent(window, new Event("resize"));
  unmount();
  expect(frames.size).toBe(0);
  expect(disconnect).toHaveBeenCalledOnce();
});
