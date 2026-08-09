import Decimal from "decimal.js";
import type { PortfolioFilter } from "./types";

export const sampleMultiSelectFilter: PortfolioFilter = {
  from: "2026-08-01",
  to: "2026-08-31",
  timeZone: "Asia/Seoul",
  propFirmIds: ["firm-a", "firm-b"],
  accountIds: ["account-a", "account-b"],
  symbols: ["MNQ", "NQ"],
  directions: ["LONG", "SHORT"],
  outcomes: ["LOSS", "WIN"],
  minQuantity: "1",
  maxQuantity: "10",
  pnlMode: "NET",
};

export const money = (value: Decimal.Value) => new Decimal(value);
