import { expect, it } from "vitest";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";

it("preserves zero, false and null while dropping empty and undefined filters", () => {
  expect(
    filterSearchParams({
      search: "",
      page: 0,
      enabled: false,
      nullable: null,
      missing: undefined,
    }),
  ).toEqual({ page: "0", enabled: "false", nullable: "null" });
});
it("preserves the existing empty-only serialization variant", () => {
  expect(filterSearchParams({ search: "", missing: undefined }, false)).toEqual(
    { missing: "undefined" },
  );
});
