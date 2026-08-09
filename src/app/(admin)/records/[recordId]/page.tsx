import Decimal from "decimal.js";
import { notFound } from "next/navigation";
import { FillLinkDetail } from "@/components/fill-link-detail";
import { getPerformanceRecordDetail } from "@/modules/analytics/record-query";

export default async function RecordDetailPage({ params }: Readonly<{ params: Promise<{ recordId: string }> }>) {
  const { recordId } = await params;
  const record = await getPerformanceRecordDetail(recordId);
  if (!record) notFound();
  return <div className="dashboard-page">
    <header><p className="eyebrow">PERFORMANCE RECORD</p><h1>{record.symbol} {record.direction}</h1><p>{record.firmName} · {record.accountAlias ?? record.accountLabel}</p></header>
    <section className="panel"><dl>
      <div><dt>계약</dt><dd>{new Decimal(record.quantity).toString()}</dd></div>
      <div><dt>Buy / Sell</dt><dd>{new Decimal(record.buyPrice).toString()} / {new Decimal(record.sellPrice).toString()}</dd></div>
      <div><dt>Gross</dt><dd>{new Decimal(record.grossPnl).toFixed(2)}</dd></div>
      <div><dt>배분 수수료</dt><dd>{new Decimal(record.commission).toFixed(2)}</dd></div>
      <div><dt>Net</dt><dd>{new Decimal(record.netPnl).toFixed(2)}</dd></div>
      <div><dt>진입 / 청산 UTC</dt><dd>{record.enteredAt.toISOString()} / {record.exitedAt.toISOString()}</dd></div>
      <div><dt>Tradovate source date</dt><dd>{record.sourceTradeDate}</dd></div>
    </dl></section>
    <FillLinkDetail links={record.links} />
  </div>;
}
