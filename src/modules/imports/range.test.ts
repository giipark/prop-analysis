import { describe, expect, it } from "vitest";
import { deriveProposedRange, validateConfirmedRange } from "./range";

describe("import range", () => {
  it("derives an inclusive minimum and maximum source-date range", () => {
    expect(deriveProposedRange(["2026-08-03", "2026-08-01", "2026-08-02"]))
      .toEqual({ from: "2026-08-01", to: "2026-08-03" });
  });

  it("rejects a confirmed range that excludes imported source dates", () => {
    expect(validateConfirmedRange(
      { from: "2026-08-02", to: "2026-08-03" },
      ["2026-08-01", "2026-08-03"],
    )).toMatchObject({ code: "INVALID_CONFIRMED_RANGE" });
  });
});
