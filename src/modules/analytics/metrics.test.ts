import { describe, expect, it } from "vitest";
import { money } from "./analytics.test-support";
import {
  calculateMaxDrawdown,
  calculateMedian,
  calculateProfitFactor,
  calculateStreaks,
} from "./metrics";

describe("analytics metrics", () => {
  it("returns unavailable for profit factor with no losing pnl", () => {
    expect(calculateProfitFactor([money("10.00"), money("0.00")])).toBeNull();
  });

  it("computes closed-equity maximum drawdown", () => {
    expect(calculateMaxDrawdown([money("100"), money("-40"), money("-80"), money("50")]).toFixed(2))
      .toBe("120.00");
  });

  it("averages the middle values for an even-sized median", () => {
    expect(calculateMedian([money("4"), money("1"), money("3"), money("2")])?.toFixed(2)).toBe("2.50");
  });

  it("break-even terminates winning and losing streaks", () => {
    expect(calculateStreaks([money("1"), money("2"), money("0"), money("-1"), money("-2")]))
      .toEqual({ maxWinStreak: 2, maxLossStreak: 2 });
  });
});
