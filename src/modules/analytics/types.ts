export type TradeOutcome = "WIN" | "LOSS" | "BREAK_EVEN";
export type PnlMode = "GROSS" | "NET";

export type PortfolioFilter = {
  from: string;
  to: string;
  timeZone: string;
  propFirmIds: string[];
  accountIds: string[];
  symbols: string[];
  directions: Array<"LONG" | "SHORT">;
  outcomes: TradeOutcome[];
  minQuantity: string | null;
  maxQuantity: string | null;
  pnlMode: PnlMode;
};

export type AnalyticsRecord = {
  id: string;
  sourceKey: string;
  exitedAt: Date;
  enteredAt: Date;
  symbol: string;
  direction: "LONG" | "SHORT";
  quantity: string;
  buyPrice: string;
  sellPrice: string;
  sourceTradeDate: string;
  durationMs: number | null;
  grossPnl: string;
  commission: string;
  netPnl: string;
  selectedPnl: string;
  firmId: string;
  firmName: string;
  accountId: string;
  accountLabel: string;
};

export type PortfolioSummary = {
  grossPnl: string;
  allocatedCommission: string;
  netPnl: string;
  selectedPnl: string;
  contracts: string;
  recordCount: number;
  wins: number;
  losses: number;
  breakEven: number;
  winRate: string | null;
  lossRate: string | null;
  breakEvenRate: string | null;
  meanPnl: string | null;
  medianPnl: string | null;
  averageWin: string | null;
  averageLoss: string | null;
  profitFactor: string | null;
  payoffRatio: string | null;
  expectancy: string | null;
  pnlPerContract: string | null;
  bestRecord: string | null;
  worstRecord: string | null;
  maxDrawdown: string;
  maxWinStreak: number;
  maxLossStreak: number;
  profitableDays: number;
  losingDays: number;
  averageDailyPnl: string | null;
  medianDailyPnl: string | null;
  bestDay: string | null;
  worstDay: string | null;
  bestDayConcentration: string | null;
};

export type SeriesPoint = {
  key: string;
  label: string;
  gross: string;
  net: string;
  selected: string;
  contracts: string;
  count: number;
};

export type PortfolioSeries = {
  cumulative: Array<{ exitedAt: string; gross: string; net: string; selected: string; sourceKey: string }>;
  daily: SeriesPoint[];
};

export type PortfolioBreakdowns = Record<
  "direction" | "symbol" | "quantity" | "duration" | "entryHour" | "weekday" |
  "day" | "week" | "month" | "firm" | "account",
  SeriesPoint[]
>;
