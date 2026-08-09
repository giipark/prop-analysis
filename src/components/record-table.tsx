import Decimal from "decimal.js";
import Link from "next/link";
import type { PerformanceRecordDto } from "@/modules/analytics/record-query";

export function RecordTable({ rows, pnlMode, timeZone }: Readonly<{
  rows: PerformanceRecordDto[];
  pnlMode: "GROSS" | "NET";
  timeZone: string;
}>) {
  if (rows.length === 0) return <p className="empty-state">선택한 조건에 해당하는 거래 기록이 없습니다.</p>;
  return <div className="table-scroll"><table>
    <thead><tr><th>청산일</th><th>종목</th><th>방향</th><th>계약</th><th>{pnlMode} PnL</th><th>프랍펌 / 계좌</th><th>시간</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>
      <td><Link href={`/records/${row.id}`}>{row.exitDate}</Link></td>
      <td>{row.symbol}</td><td>{row.direction}</td><td>{new Decimal(row.quantity).toString()}</td>
      <td className={new Decimal(row.selectedPnl).isNegative() ? "negative" : "positive"}>{new Decimal(row.selectedPnl).toFixed(2)}</td>
      <td>{row.firmName}<small>{row.accountLabel}</small></td>
      <td>{new Date(row.exitedAt).toLocaleTimeString("ko-KR", { timeZone })}</td>
    </tr>)}</tbody>
  </table></div>;
}
