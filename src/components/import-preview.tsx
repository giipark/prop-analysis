import type { ImportPreviewDto } from "@/modules/imports/preview-service";

export function ImportPreview({ preview }: Readonly<{ preview: ImportPreviewDto }>) {
  return (
    <section aria-live="polite" className="panel">
      <h2>검증 결과</h2>
      <p>{preview.accepted ? "계좌 확인 완료" : "수정이 필요한 항목이 있습니다."}</p>
      {preview.account && <p>계좌: {preview.account.label}</p>}
      {preview.proposedRange && <p>범위: {preview.proposedRange.from} – {preview.proposedRange.to}</p>}
      <dl>
        <div><dt>Gross PnL</dt><dd>{preview.totals.grossPnl}</dd></div>
        <div><dt>Commission</dt><dd>{preview.totals.allocatedCommission}</dd></div>
        <div><dt>Net PnL</dt><dd>{preview.totals.netPnl}</dd></div>
      </dl>
      {preview.errors.map((error, index) => <p role="alert" key={`${error.code}-${index}`}>{error.message}</p>)}
      {preview.warnings.map((warning, index) => <p key={`${warning.code}-${index}`}>{warning.message}</p>)}
      <button type="button" disabled={!preview.accepted}>동기화 확정</button>
    </section>
  );
}
