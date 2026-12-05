import { describe, expect, it } from "vitest";
import { dailyTrendPoints } from "@/modules/dashboard/utils/charts/dailyTrendPoints";

describe("daily reporting series", () => {
  it("keeps sparse activity on its actual date and fills missing dates with zero", () => {
    expect(dailyTrendPoints([{ period: "2026-10-03", count: 7 }], "2026-10-01", "2026-10-04")).toEqual([
      { period: "2026-10-01", count: 0 }, { period: "2026-10-02", count: 0 },
      { period: "2026-10-03", count: 7 }, { period: "2026-10-04", count: 0 },
    ]);
  });

  it("aggregates same-day records, orders dates, and excludes activity outside the range", () => {
    expect(dailyTrendPoints([
      { period: "2024-03-01", count: 3 }, { period: "2024-02-29T08:00:00Z", count: 2 },
      { period: "2024-02-29T10:00:00Z", count: 4 }, { period: "2024-03-02", count: 20 },
    ], "2024-02-28", "2024-03-01")).toEqual([
      { period: "2024-02-28", count: 0 }, { period: "2024-02-29", count: 6 }, { period: "2024-03-01", count: 3 },
    ]);
  });

  it("supports a single-day range and keeps absent data empty", () => {
    expect(dailyTrendPoints([{ period: "2026-10-05", count: 2 }], "2026-10-05", "2026-10-05")).toEqual([{ period: "2026-10-05", count: 2 }]);
    expect(dailyTrendPoints([], "2026-10-01", "2026-10-05")).toEqual([]);
  });
});
