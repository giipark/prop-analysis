import Decimal from "decimal.js";
import type { getPerformanceRecordDetail } from "@/modules/analytics/record-query";

type Detail = NonNullable<Awaited<ReturnType<typeof getPerformanceRecordDetail>>>;

export function FillLinkDetail({ links }: Readonly<{ links: Detail["links"] }>) {
  return <section className="panel"><h2>연결된 Fills</h2><div className="table-scroll"><table>
    <thead><tr><th>역할</th><th>Fill ID</th><th>시각(UTC)</th><th>수량</th><th>가격</th><th>원본 수수료</th><th>배분 수수료</th></tr></thead>
    <tbody>{links.map((link) => <tr key={`${link.role}-${link.fillSourceId}`}>
      <td>{link.role}</td><td>{link.fillSourceId}</td><td>{link.timestampUtc.toISOString()}</td>
      <td>{new Decimal(link.matchedQuantity).toString()}</td><td>{new Decimal(link.price).toString()}</td>
      <td>{new Decimal(link.commission).toFixed(2)}</td><td>{new Decimal(link.allocatedCommission).toFixed(2)}</td>
    </tr>)}</tbody>
  </table></div></section>;
}
