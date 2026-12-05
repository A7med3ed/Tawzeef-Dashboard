/// <reference types="node" />
import { readFileSync } from "node:fs";
import contract from "@/shared/services/generated/types.gen.ts?raw";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { BadgeCheck } from "lucide-react";
import { afterEach, expect, it } from "vitest";
import { AdminDetailHero } from "@/shared/components/layout/AdminDetail";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { resolveStatusPill, statusPillTones, type StatusPillTone } from "@/shared/utils/status/statusPill";

afterEach(cleanup);

function renderWithQueryClient(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

it.each([
  ["active", "positive"], ["verified", "positive"], ["paid", "positive"],
  ["published", "positive"], ["in_consideration", "positive"],
  ["viewed", "purple"], ["submitted", "info"], ["trusted", "info"],
  ["draft", "neutral"], ["expired", "neutral"], ["inactive", "neutral"],
  ["withdrawn", "neutral"], ["void", "neutral"], ["standard", "neutral"],
  ["not_verified", "neutral"], ["paused", "warning"], ["invited", "warning"],
  ["closed", "negative"], ["rejected", "negative"],
])("keeps %s in the user-front color family %s", (value, tone) => {
  const { container } = render(<StatusPill value={value} />);
  expect(container.firstChild).toHaveClass(`status-pill--${tone}`);
});

it.each([
  ["ready", "positive"], ["processing", "info"], ["scheduled", "info"],
  ["preparing", "info"], ["preparation_failed", "negative"],
  ["due", "warning"], ["failed", "negative"], ["blocked", "negative"],
  ["completed", "positive"], ["released", "teal"], ["cancelled", "neutral"],
  ["succeeded", "positive"], ["processed", "positive"], ["received", "info"],
  ["refunded", "teal"], ["partially_refunded", "warning"],
  ["uncollectible", "negative"], ["resolved", "positive"],
  ["in_progress", "info"], ["waiting_on_customer", "warning"],
  ["waiting_on_internal", "purple"], ["urgent", "negative"],
  ["high", "warning"], ["normal", "info"], ["low", "neutral"],
])("assigns an explicit admin tone to %s", (value, tone) => {
  expect(Object.hasOwn(statusPillTones, value)).toBe(true);
  expect(resolveStatusPill(value).tone).toBe(tone);
});

it("covers every literal status in the generated API contract", () => {
  const states = new Set(Array.from(contract.matchAll(/\bstatus\??:\s*((?:'[^']+'(?:\s*\|\s*)?)+)/g)).flatMap((match) => Array.from(match[1]!.matchAll(/'([^']+)'/g), (value) => value[1]!)));
  expect(states.size).toBeGreaterThan(25);
  // Generated endpoint filters also include aggregate selections, not record states.
  expect([...states].filter((state) => !["all", "restricted"].includes(state)).filter((state) => !Object.hasOwn(statusPillTones, resolveStatusPill(state).normalized))).toEqual([]);
});

it.each([" Active ", "ACTIVE", "In Consideration", "in-consideration"])("normalizes %s without losing its state meaning", (value) => {
  expect(resolveStatusPill(value).tone).toBe("positive");
});

it.each([null, undefined, "", "  ", "future_state", "__proto__", "constructor"])("safely renders a neutral fallback for %s", (value) => {
  const { container } = render(<StatusPill value={value} />);
  expect(container.firstChild).toHaveClass("status-pill--neutral");
  expect(container.textContent).not.toBe("");
});

it("uses support context for completion and propagates it to detail heroes", () => {
  expect(resolveStatusPill("closed").tone).toBe("negative");
  expect(resolveStatusPill("closed", "support").tone).toBe("positive");
  expect(resolveStatusPill("open", "support").tone).toBe("info");
  renderWithQueryClient(<AdminDetailHero icon={BadgeCheck} eyebrow="Support" title="Case" status="closed" statusDomain="support" />);
  expect(screen.getByText("Closed")).toHaveClass("status-pill--positive");
});

it("matches customer invoice tones without changing vacancy/course draft tones", () => {
  expect(resolveStatusPill("draft").tone).toBe("neutral");
  expect(resolveStatusPill("draft", "invoice").tone).toBe("negative");
  expect(resolveStatusPill("open", "invoice").tone).toBe("warning");
  expect(resolveStatusPill("paid", "invoice").tone).toBe("positive");
  expect(resolveStatusPill("void", "invoice").tone).toBe("neutral");
  renderWithQueryClient(<AdminDetailHero icon={BadgeCheck} eyebrow="Invoice" title="Invoice" status="draft" statusDomain="invoice" />);
  expect(screen.getByText("Draft")).toHaveClass("status-pill--negative");
});

// Vitest intentionally stubs CSS imports in jsdom; inspect the stylesheet directly.
const css = readFileSync("src/shared/styles/index.css", "utf8");
const colors = new Map(Array.from(css.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi), (match) => [match[1]!, match[2]!]));
function luminance(hex: string) {
  const channels = hex.slice(1).match(/../g)!.map((channel) => parseInt(channel, 16) / 255).map((channel) => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
  return channels[0]! * .2126 + channels[1]! * .7152 + channels[2]! * .0722;
}
it.each<StatusPillTone>(["positive", "negative", "warning", "info", "purple", "teal", "neutral"])("keeps %s small-text contrast at least 4.5:1 using the actual CSS tokens", (tone) => {
  const rule = css.match(new RegExp(`\\.status-pill--${tone}\\s*\\{([^}]+)\\}`));
  expect(rule, css.slice(css.indexOf(`.status-pill--${tone}`), css.indexOf(`.status-pill--${tone}`) + 300)).not.toBeNull();
  const backgroundToken = rule![1]!.match(/background:\s*var\((--[\w-]+)\)/)?.[1];
  const foregroundToken = rule![1]!.match(/color:\s*var\((--[\w-]+)\)/)?.[1];
  const background = colors.get(backgroundToken!)!;
  const foreground = colors.get(foregroundToken!)!;
  expect(background).toBeDefined(); expect(foreground).toBeDefined();
  const values = [luminance(background), luminance(foreground)];
  expect((Math.max(...values) + .05) / (Math.min(...values) + .05)).toBeGreaterThanOrEqual(4.5);
});
