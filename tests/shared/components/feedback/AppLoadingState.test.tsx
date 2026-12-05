import { StrictMode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { AppLoadingState } from "@/shared/components/feedback/AppLoadingState";

let appRoot: HTMLDivElement;
beforeEach(() => {
  appRoot = document.createElement("div");
  appRoot.id = "root";
  document.body.append(appRoot);
  document.body.style.setProperty("overflow", "scroll", "important");
});
afterEach(() => { cleanup(); appRoot.remove(); document.body.style.removeProperty("overflow"); });

it("portals a nested loader outside clipped/transformed panels and restores the page", () => {
  const view = render(<StrictMode><section style={{ overflow: "hidden", transform: "translateZ(0)", height: 100 }}><AppLoadingState label="Loading privacy queue" /></section></StrictMode>, { container: appRoot });
  const overlay = screen.getByRole("status", { name: "Loading privacy queue" });
  expect(overlay.parentElement).toBe(document.body);
  expect(overlay).toHaveClass("app-loading");
  expect(appRoot.contains(overlay)).toBe(false);
  expect(document.body.style.overflow).toBe("hidden");
  expect(appRoot).toHaveAttribute("inert");
  view.unmount();
  expect(document.body.style.overflow).toBe("scroll");
  expect(document.body.style.getPropertyPriority("overflow")).toBe("important");
  expect(appRoot).not.toHaveAttribute("inert");
});

it("keeps overlapping route/data loaders locked until the last one leaves", () => {
  const view = render(<><AppLoadingState label="Route" /><AppLoadingState label="Privacy" /></>, { container: appRoot });
  view.rerender(<><AppLoadingState label="Privacy" /></>);
  expect(document.body.style.overflow).toBe("hidden");
  expect(appRoot).toHaveAttribute("inert");
  view.unmount();
  expect(document.body.style.overflow).toBe("scroll");
  expect(appRoot).not.toHaveAttribute("inert");
});

it("preserves an already inert app root", () => {
  appRoot.setAttribute("inert", "existing");
  const view = render(<AppLoadingState />, { container: appRoot });
  view.unmount();
  expect(appRoot.getAttribute("inert")).toBe("existing");
});
