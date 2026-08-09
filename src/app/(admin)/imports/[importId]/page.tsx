import { notFound } from "next/navigation";
import { DataQualityBadge } from "@/components/data-quality-badge";
import { getImportDetail } from "@/modules/imports/history-queries";

export default async function ImportDetailPage({ params }: Readonly<{ params: Promise<{ importId: string }> }>) {
  const { importId } = await params;
  const detail = await getImportDetail(importId);
  if (!detail) notFound();
  return <div>
    <p className="eyebrow">IMPORT DETAIL</p><h1>가져오기 상세</h1>
    <DataQualityBadge status={detail.status} />
    <dl>
      <div><dt>프랍펌</dt><dd>{detail.firmName}</dd></div>
      <div><dt>계좌</dt><dd>{detail.accountAlias ?? detail.accountLabel ?? "미확정"}</dd></div>
      <div><dt>범위</dt><dd>{detail.authoritativeFrom ?? "–"} – {detail.authoritativeTo ?? "–"}</dd></div>
      <div><dt>Gross / Commission / Net</dt><dd>{detail.grossPnl ?? "–"} / {detail.totalCommission ?? "–"} / {detail.netPnl ?? "–"}</dd></div>
      <div><dt>실패 코드</dt><dd>{detail.failureCode ?? "–"}</dd></div>
      <div><dt>상관 ID</dt><dd>{detail.correlationId}</dd></div>
    </dl>
    <h2>파일</h2><ul>{detail.files.map((file) => <li key={file.kind}>{file.kind}: {file.sourceDisplayName} ({file.byteSize} bytes) {" "}
      <a href={`/api/imports/${importId}/files/${file.kind}`}>원본 다운로드</a></li>)}</ul>
    <h2>결과 카운트</h2><pre>{JSON.stringify(detail.resultCounts, null, 2)}</pre>
    <h2>데이터 품질</h2><pre>{JSON.stringify(detail.warnings, null, 2)}</pre>
  </div>;
}
