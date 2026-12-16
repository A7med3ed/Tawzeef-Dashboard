import { describe, expect, it } from "vitest";
import { currencyFractionDigits, fromMinorUnits, minorUnitsInput, toMinorUnits } from "@/shared/utils/money/minorUnits";
import { coursePriceAmount, metadataSchemaFor } from "@/modules/courses/validation/courseSchemas";

describe("money in minor units", () => {
  it("takes the decimal places from the currency", () => {
    expect(currencyFractionDigits("USD")).toBe(2);
    expect(currencyFractionDigits("jpy")).toBe(0);
    expect(currencyFractionDigits("KWD")).toBe(3);
    // Same ISO table as the backend: browsers would say 0 for these.
    expect(currencyFractionDigits("IQD")).toBe(3);
    expect(currencyFractionDigits("LBP")).toBe(2);
    expect(currencyFractionDigits("")).toBe(2);
  });

  it("converts to and from minor units for 0, 2 and 3 decimal currencies", () => {
    expect(fromMinorUnits(12345, "USD")).toBe(123.45);
    expect(fromMinorUnits(5000, "JPY")).toBe(5000);
    expect(fromMinorUnits(12345, "KWD")).toBe(12.345);
    expect(toMinorUnits("123.45", "USD")).toBe(12345);
    expect(toMinorUnits("12.5", "USD")).toBe(1250);
    expect(toMinorUnits("5000", "JPY")).toBe(5000);
    expect(toMinorUnits("12.345", "KWD")).toBe(12345);
    expect(toMinorUnits("0.1", "USD")).toBe(10);
    expect(minorUnitsInput(12345, "KWD")).toBe("12.345");
    expect(minorUnitsInput(5000, "JPY")).toBe("5000");
    expect(minorUnitsInput(0, "USD")).toBe("0.00");
  });

  it("rejects too many decimals, junk and amounts above the backend limit", () => {
    expect(toMinorUnits("12.345", "USD")).toBeNull();
    expect(toMinorUnits("12.5", "JPY")).toBeNull();
    expect(toMinorUnits("abc", "USD")).toBeNull();
    expect(toMinorUnits("-1", "USD")).toBeNull();
    expect(toMinorUnits("1000000", "USD")).toBeNull();
    expect(toMinorUnits("999999.99", "USD")).toBe(99_999_999);
    expect(coursePriceAmount("", "USD")).toBe(0);
    expect(coursePriceAmount("9.99", "USD")).toBe(999);
    expect(coursePriceAmount("12.5", "JPY")).toBe(0);
  });

  it("validates a course price against its currency", async () => {
    const schema = metadataSchemaFor("USD");
    const base = { category_id: "1", title: "Intro", description: "A useful course for learners.", currency: "" };
    expect(await schema.isValid({ ...base, price: "12.34" })).toBe(true);
    expect(await schema.isValid({ ...base, price: "12.345" })).toBe(false);
    expect(await schema.isValid({ ...base, price: "12.345", currency: "KWD" })).toBe(true);
    expect(await schema.isValid({ ...base, price: "12.5", currency: "JPY" })).toBe(false);
    expect(await schema.isValid({ ...base, price: "" })).toBe(true);
  });
});
