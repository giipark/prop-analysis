import Decimal from "decimal.js";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  analyticsFilter, analyticsTestDb, closeAnalyticsTestDatabase, resetAnalyticsFixtures,
} from "./analytics-db.test-support";
import { getBreakdowns, getPortfolioSeries, getPortfolioSummary } from "./queries";

describe("portfolio analytics queries", () => {
  beforeEach(resetAnalyticsFixtures);
  afterAll(closeAnalyticsTestDatabase);

  it("reconciles Gross, Net, contracts, outcomes, risk, and daily totals", async () => {
    const [summary, series, breakdowns] = await Promise.all([
      getPortfolioSummary(analyticsFilter, analyticsTestDb),
      getPortfolioSeries(analyticsFilter, analyticsTestDb),
      getBreakdowns(analyticsFilter, analyticsTestDb),
    ]);
    expect(summary).toMatchObject({
      grossPnl: "50.00000000", allocatedCommission: "17.00000000", netPnl: "33.00000000",
      selectedPnl: "33.00000000", contracts: "4.00000000", recordCount: 3,
      wins: 1, losses: 2, breakEven: 0, maxDrawdown: "57.00000000",
      winRate: "33.33333333", lossRate: "66.66666667",
      meanPnl: "11.00000000", medianPnl: "-2.00000000",
      averageWin: "90.00000000", averageLoss: "-28.50000000",
      profitFactor: "1.57894737", payoffRatio: "3.15789474",
      expectancy: "11.00000000", pnlPerContract: "8.25000000",
      bestRecord: "90.00000000", worstRecord: "-55.00000000",
      maxWinStreak: 1, maxLossStreak: 2,
      profitableDays: 1, losingDays: 1, averageDailyPnl: "16.50000000",
      medianDailyPnl: "16.50000000", bestDay: "35.00000000", worstDay: "-2.00000000",
      bestDayConcentration: "100.00000000",
    });
    expect(Decimal.sum(...series.daily.map((point) => point.selected)).toFixed(8)).toBe(summary.selectedPnl);
    expect(Decimal.sum(...breakdowns.firm.map((point) => point.selected)).toFixed(8)).toBe(summary.selectedPnl);
  });

  it("intersects selected firms, accounts, symbols, directions, outcomes, and quantity", async () => {
    const { apexFirmId } = await resetAnalyticsFixtures();
    const summary = await getPortfolioSummary({
      ...analyticsFilter,
      propFirmIds: [apexFirmId],
      accountIds: [],
      symbols: ["MNQ"],
      directions: ["LONG"],
      outcomes: ["WIN"],
      minQuantity: "1",
      maxQuantity: "1",
    }, analyticsTestDb);
    expect(summary).toMatchObject({ recordCount: 1, netPnl: "90.00000000", wins: 1, losses: 0 });
  });
});
