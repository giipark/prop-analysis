import { describe, expect, it } from "vitest";
import { assertExpectedReferenceReport, type ReferenceReport } from "./reference-verifier";

const approvedReport = {
  performanceRows: 160,
  fillRows: 226,
  roundTripContracts: "274",
  grossPnl: "2674.00",
  totalCommission: "313.80",
  netPnl: "2360.20",
  wins: 104,
  losses: 54,
  breakEven: 2,
  winRate: "65.00",
  missingFillReferences: 0,
  quantityMismatches: 0,
} satisfies ReferenceReport;

describe("reference verifier", () => {
  it("accepts only the approved reference totals", () => {
    expect(() => assertExpectedReferenceReport(approvedReport)).not.toThrow();
  });

  it("rejects a financial mismatch", () => {
    expect(() => assertExpectedReferenceReport({ ...approvedReport, netPnl: "2360.21" }))
      .toThrowError(/netPnl/);
  });
});
