import { describe, expect, it } from "vitest";
import { toCumulativePoints, toHistogramPoints } from "./chart-data";

describe("dashboard chart adapters", () => {
  it("uses the selected net values in cumulative chart points", () => {
    const points = toCumulativePoints([
      { exitedAt: "2026-08-01T01:00:00.000Z", gross: "100.00", net: "80.00" },
      { exitedAt: "2026-08-01T02:00:00.000Z", gross: "-20.00", net: "-30.00" },
    ], "NET");
    expect(points.map((point) => point.value)).toEqual(["80.00000000", "50.00000000"]);
  });

  it("creates deterministic PnL distribution buckets", () => {
    expect(toHistogramPoints(["-10", "0", "249.99", "250"], "250")).toEqual([
      { key: "-250", label: "-250 – < 0", value: "-10.00000000", count: 1 },
      { key: "0", label: "0 – < 250", value: "249.99000000", count: 2 },
      { key: "250", label: "250 – < 500", value: "250.00000000", count: 1 },
    ]);
  });
});
