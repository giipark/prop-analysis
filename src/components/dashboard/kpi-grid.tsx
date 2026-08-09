import Decimal from "decimal.js";
import type { PortfolioSummary } from "@/modules/analytics/types";

function money(value: string | null) {
  if (value === null) return "–";
  const fixed = new Decimal(value).toFixed(2);
  const [integer, decimals] = fixed.split(".");
  const sign = integer.startsWith("-") ? "-" : "";
  const digits = sign ? integer.slice(1) : integer;
  return `${sign}$${digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

export function KpiGrid({ summary, pnlMode }: Readonly<{ summary: PortfolioSummary; pnlMode: "GROSS" | "NET" }>) {
  const cards = [
    [pnlMode === "NET" ? "Net PnL" : "Gross PnL", money(summary.selectedPnl)],
    ["Gross PnL", money(summary.grossPnl)],
    ["승률", summary.winRate === null ? "–" : `${new Decimal(summary.winRate).toFixed(2)}%`],
    ["Profit factor", summary.profitFactor === null ? "–" : new Decimal(summary.profitFactor).toFixed(2)],
    ["계약 수", new Decimal(summary.contracts).toString()],
    ["최대 Drawdown", money(summary.maxDrawdown)],
  ];
  return <section className="kpi-grid">{cards.map(([label, value]) => <article className="kpi-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}</section>;
}
