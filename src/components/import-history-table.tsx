import Link from "next/link";
import type { listImports } from "@/modules/imports/history-queries";
import type { AwaitedReturn } from "@/modules/prop-accounts/types";
import { DataQualityBadge } from "./data-quality-badge";

type ImportRow = AwaitedReturn<typeof listImports>[number];

export function ImportHistoryTable({ rows }: Readonly<{ rows: ImportRow[] }>) {
  if (rows.length === 0) return <p>가져오기 내역이 없습니다.</p>;
  return (
    <div className="table-scroll"><table>
      <thead><tr><th>상태</th><th>프랍펌 / 계좌</th><th>범위</th><th>행</th><th>Net PnL</th><th>생성</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}>
        <td><Link href={`/imports/${row.id}`}><DataQualityBadge status={row.status} /></Link></td>
        <td>{row.firmName}<small>{row.accountAlias ?? row.accountLabel ?? "계좌 미확정"}</small></td>
        <td>{row.authoritativeFrom ?? "–"} – {row.authoritativeTo ?? "–"}</td>
        <td>{row.performanceRowCount ?? 0} / {row.fillRowCount ?? 0}</td>
        <td>{row.netPnl ?? "–"}</td>
        <td>{row.createdAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</td>
      </tr>)}</tbody>
    </table></div>
  );
}
