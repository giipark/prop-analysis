import Decimal from "decimal.js";

export function calculateMedian(values: Decimal[]): Decimal | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a.comparedTo(b));
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : sorted[middle - 1].plus(sorted[middle]).div(2);
}

export function calculateMean(values: Decimal[]): Decimal | null {
  return values.length ? Decimal.sum(...values).div(values.length) : null;
}

export function calculateProfitFactor(values: Decimal[]): Decimal | null {
  const wins = Decimal.sum(0, ...values.filter((value) => value.gt(0)));
  const losses = Decimal.sum(0, ...values.filter((value) => value.lt(0))).abs();
  return losses.isZero() ? null : wins.div(losses);
}

export function calculateMaxDrawdown(closedPnl: Decimal[]): Decimal {
  let equity = new Decimal(0);
  let peak = new Decimal(0);
  let maximum = new Decimal(0);
  for (const pnl of closedPnl) {
    equity = equity.plus(pnl);
    peak = Decimal.max(peak, equity);
    maximum = Decimal.max(maximum, peak.minus(equity));
  }
  return maximum;
}

export function calculateStreaks(values: Decimal[]) {
  let win = 0;
  let loss = 0;
  let maxWinStreak = 0;
  let maxLossStreak = 0;
  for (const value of values) {
    if (value.gt(0)) {
      win += 1; loss = 0; maxWinStreak = Math.max(maxWinStreak, win);
    } else if (value.lt(0)) {
      loss += 1; win = 0; maxLossStreak = Math.max(maxLossStreak, loss);
    } else {
      win = 0; loss = 0;
    }
  }
  return { maxWinStreak, maxLossStreak };
}
