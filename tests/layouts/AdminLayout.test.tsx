/// <reference types="node" />
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminLayout } from "@/layouts/AdminLayout";

const access = vi.hoisted(() => ({ denied: new Set<string>() }));
vi.mock("@/modules/auth/context/sessionContext", () => ({
  useAdminSession: () => ({
    user: { first_name: "Demo", last_name: "Administrator", email: "admin.demo@landaskab.test" },
    can: (permission: string) => !access.denied.has(permission),
  }),
}));
vi.mock("@/modules/auth/components/session/SignOutButton", () => ({ SignOutButton: () => <button>Sign out</button> }));

beforeEach(() => access.denied.clear());
afterEach(cleanup);
function mount(path = "/admin/reports") {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/admin" element={<AdminLayout />}><Route path="*" element={<p>Page content</p>} /></Route></Routes></MemoryRouter>);
}

it("keeps all 17 authorized navigation links, compact icons and the selected route", () => {
  mount();
  const navigation = screen.getByRole("navigation", { name: "Admin navigation" });
  const links = within(navigation).getAllByRole("link");
  expect(links).toHaveLength(17);
  expect(within(navigation).getByRole("link", { name: "Hires" })).toHaveAttribute("href", "/admin/hires");
  expect(within(navigation).getByRole("link", { name: "Ads" })).toHaveAttribute("href", "/admin/ads");
  for (const link of links) {
    expect(link).toHaveClass("nav-item");
    expect(link.querySelector("svg")).toHaveAttribute("width", "16");
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  }
  expect(within(navigation).getByRole("link", { name: "Reports" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByText("Secure operations workspace")).toBeInTheDocument();
});

it("preserves permission filtering as the navigation grows", () => {
  access.denied.add("notifications.broadcast");
  access.denied.add("settings.manage");
  access.denied.add("ads.manage");
  mount();
  const navigation = screen.getByRole("navigation", { name: "Admin navigation" });
  expect(within(navigation).queryByRole("link", { name: "Announcements" })).not.toBeInTheDocument();
  expect(within(navigation).queryByRole("link", { name: "Operations" })).not.toBeInTheDocument();
  expect(within(navigation).queryByRole("link", { name: "Ads" })).not.toBeInTheDocument();
  expect(within(navigation).getAllByRole("link")).toHaveLength(14);
});

it("closes the mobile drawer and selects the destination when a compact link is clicked", () => {
  const { container } = mount();
  const sidebar = container.querySelector(".sidebar");
  fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
  expect(sidebar).toHaveClass("sidebar--open");
  fireEvent.click(within(screen.getByRole("navigation")).getByRole("link", { name: "Announcements" }));
  expect(sidebar).not.toHaveClass("sidebar--open");
  expect(screen.getByRole("link", { name: "Announcements" })).toHaveAttribute("aria-current", "page");
});

it("bounds the sidebar, scrolls only its list and keeps compact rows from stretching or shrinking", () => {
  // jsdom has no layout engine: these are stylesheet guards, not visual acceptance.
  const styles = readFileSync("src/shared/styles/index.css", "utf8");
  const rule = (selector: string) => styles.slice(styles.indexOf(`${selector} {`)).split("}")[0];
  expect(rule(".sidebar")).toContain("height: 100dvh");
  expect(rule(".sidebar__nav")).toContain("min-height: 0");
  expect(rule(".sidebar__nav")).toContain("overflow-y: auto");
  expect(rule(".sidebar__header")).toContain("flex: 0 0 auto");
  expect(rule(".sidebar__footer")).toContain("flex: 0 0 auto");
  expect(rule(".nav-item")).toContain("flex: 0 0 auto");
  expect(rule(".nav-item")).toContain("min-height: 2.25rem");
  expect(rule(".nav-item")).toContain("padding: .45rem .75rem");
  expect(rule(".nav-item:focus-visible")).toContain("outline");
  expect(styles).toContain(".sidebar__nav .nav-item { min-height: 2.75rem; }");
});
