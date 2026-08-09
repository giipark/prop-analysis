import Decimal from "decimal.js";
import type { SeriesPoint } from "@/modules/analytics/types";

export function RankingTable({ title, data }: Readonly<{ title: string; data: SeriesPoint[] }>) {
  const ranked = [...data].sort((a, b) => new Decimal(b.selected).comparedTo(a.selected));
  return <section className="chart-card"><h2>{title}</h2>{ranked.length === 0 ? <p className="empty-state">표시할 데이터가 없습니다.</p> : <table>
    <thead><tr><th>순위</th><th>항목</th><th>PnL</th><th>계약</th></tr></thead>
    <tbody>{ranked.map((row, index) => <tr key={row.key}><td>{index + 1}</td><td>{row.label}</td><td>{new Decimal(row.selected).toFixed(2)}</td><td>{new Decimal(row.contracts).toString()}</td></tr>)}</tbody>
  </table>}</section>;
}
