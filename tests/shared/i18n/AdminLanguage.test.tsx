import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { setLocale, tr } from "@/i18n";
import { formatNumber } from "@/i18n/format";
import { localeStorageKey } from "@/i18n/preference";
import { LanguageSwitcher } from "@/shared/components/navigation/LanguageSwitcher";
import { localizedName } from "@/shared/utils/text/localizedName";

beforeEach(async () => {
  window.localStorage.clear();
  await act(async () => { await setLocale("en", { persist: false }); });
});
afterEach(async () => {
  cleanup();
  await act(async () => { await setLocale("en", { persist: false }); });
});

it("defaults to English and switches the whole document to Arabic RTL and back", async () => {
  render(<LanguageSwitcher />);
  expect(document.documentElement.dir).toBe("ltr");
  expect(tr("common:app.title")).toBe("Landaskab Administration");

  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "ar" } });
  await waitFor(() => expect(document.documentElement.dir).toBe("rtl"));
  expect(document.documentElement.lang).toBe("ar");
  expect(window.localStorage.getItem(localeStorageKey)).toBe("ar");
  expect(tr("common:app.title")).toBe("إدارة Landaskab");
  expect(screen.getByRole("combobox", { name: "اللغة" })).toHaveValue("ar");

  fireEvent.change(screen.getByRole("combobox", { name: "اللغة" }), { target: { value: "en" } });
  await waitFor(() => expect(document.documentElement.dir).toBe("ltr"));
  expect(window.localStorage.getItem(localeStorageKey)).toBe("en");
});

it("uses Arabic plural families, Latin digits and the Arabic reference name", async () => {
  await act(async () => { await setLocale("ar", { persist: false }); });
  expect(tr("billing:planEditorCard.paidSubscribers", { count: 1 })).toBe("مشترك مدفوع واحد");
  expect(tr("billing:planEditorCard.paidSubscribers", { count: 2 })).toBe("مشتركان مدفوعان");
  expect(tr("billing:planEditorCard.paidSubscribers", { count: 7 })).toBe("7 مشتركين مدفوعين");
  expect(formatNumber(1234567)).toBe("1,234,567");
  expect(localizedName({ name_en: "Cairo", name_ar: "القاهرة" })).toBe("القاهرة");

  await act(async () => { await setLocale("en", { persist: false }); });
  expect(tr("billing:planEditorCard.paidSubscribers", { count: 2 })).toBe("2 paid subscribers");
  expect(localizedName({ name_en: "Cairo", name_ar: "القاهرة" })).toBe("Cairo");
});
