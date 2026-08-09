import { describe, expect, it } from "vitest";
import {
  makeParsedPair,
  pairMissingSellFill,
  pairWithAccounts,
  pairWithExtraFill,
  pairWithQuantityMismatch,
} from "@/test/factories/imports";
import { validateImportPair } from "./validate-pair";

describe("validateImportPair", () => {
  it("accepts a complete single-account pair and uses the exit Fill source date", () => {
    const result = validateImportPair(makeParsedPair());
    expect(result.accepted).toBe(true);
    expect(result.account).toEqual({ externalId: "A-1", label: "PA-TEST-1" });
    expect(result.proposedRange).toEqual({ from: "2026-08-01", to: "2026-08-02" });
    expect(result.performance[0].value).toMatchObject({ sourceTradeDate: "2026-08-02", direction: "LONG" });
    expect(result.totals).toMatchObject({
      grossPnl: "20.00000000",
      allocatedCommission: "2.00000000",
      netPnl: "18.00000000",
    });
  });

  it("rejects multiple accounts", () => {
    const result = validateImportPair(pairWithAccounts("A-1", "A-2"));
    expect(result.errors).toContainEqual(expect.objectContaining({ code: "MULTIPLE_ACCOUNTS" }));
  });

  it("rejects a missing referenced fill", () => {
    const result = validateImportPair(pairMissingSellFill());
    expect(result.errors).toContainEqual(expect.objectContaining({ code: "MISSING_FILL_REFERENCE" }));
  });

  it("warns but retains an unmatched extra fill", () => {
    const result = validateImportPair(pairWithExtraFill());
    expect(result.fills).toHaveLength(3);
    expect(result.warnings).toContainEqual(expect.objectContaining({ code: "UNMATCHED_FILL" }));
  });

  it("rejects linked quantities that do not reconcile to a Fill", () => {
    const result = validateImportPair(pairWithQuantityMismatch());
    expect(result.errors).toContainEqual(expect.objectContaining({ code: "QUANTITY_MISMATCH" }));
  });
});
