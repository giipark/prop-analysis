import { describe, expect, it } from "vitest";
import { allocateFillCommission } from "./commission-allocation";

describe("allocateFillCommission", () => {
  it("assigns the eight-decimal remainder to the last source key", () => {
    const allocations = allocateFillCommission(
      { fillId: "fill-1", quantity: "3.00000000", commission: "1.00000000" },
      [
        { performanceSourceKey: "record-c", role: "BUY", matchedQuantity: "1.00000000" },
        { performanceSourceKey: "record-a", role: "BUY", matchedQuantity: "1.00000000" },
        { performanceSourceKey: "record-b", role: "BUY", matchedQuantity: "1.00000000" },
      ],
    );

    expect(allocations.map(({ performanceSourceKey, amount }) => [performanceSourceKey, amount])).toEqual([
      ["record-a", "0.33333333"],
      ["record-b", "0.33333333"],
      ["record-c", "0.33333334"],
    ]);
  });

  it("rejects a linked quantity mismatch", () => {
    expect(() => allocateFillCommission(
      { fillId: "fill-1", quantity: "2.00000000", commission: "1.00000000" },
      [{ performanceSourceKey: "record-a", role: "SELL", matchedQuantity: "1.00000000" }],
    )).toThrowError(/quantity/i);
  });
});
