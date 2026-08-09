"use client";

import Link from "next/link";
import { useState } from "react";
import type { ImportPreviewDto } from "@/modules/imports/preview-service";
import type { ImportResultDto } from "@/modules/imports/repositories";

export function ImportPreview({ preview }: Readonly<{ preview: ImportPreviewDto }>) {
  const [from, setFrom] = useState(preview.proposedRange?.from ?? "");
  const [to, setTo] = useState(preview.proposedRange?.to ?? "");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ImportResultDto | null>(null);
  const [confirmationError, setConfirmationError] = useState<string | null>(null);

  async function confirm() {
    setPending(true);
    setConfirmationError(null);
    const response = await fetch(`/api/imports/${preview.importId}/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ from, to, timeZone: "Asia/Seoul" }),
    });
    const body = await response.json();
    if (response.ok) setResult(body);
    else setConfirmationError(body.message ?? "동기화를 완료하지 못했습니다.");
    setPending(false);
  }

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
      <div>
        <label>동기화 시작일<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>동기화 종료일<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      </div>
      {preview.errors.map((error, index) => <p role="alert" key={`${error.code}-${index}`}>{error.message}</p>)}
      {preview.warnings.map((warning, index) => <p key={`${warning.code}-${index}`}>{warning.message}</p>)}
      <button type="button" disabled={!preview.accepted || pending || result !== null || !from || !to} onClick={confirm}>
        {pending ? "동기화 중…" : result ? "동기화 완료" : "동기화 확정"}
      </button>
      {confirmationError && <p role="alert">{confirmationError}</p>}
      {result && (
        <div aria-live="polite">
          <p>{result.status === "DUPLICATE" ? "동일한 파일이 이미 반영되어 변경하지 않았습니다." : "동기화가 완료되었습니다."}</p>
          <p>
            추가 {result.counts.inserted} · 수정 {result.counts.updated} · 유지 {result.counts.unchanged}
            · 비활성 {result.counts.inactivated} · 재활성 {result.counts.reactivated}
          </p>
          <Link href={`/imports/${preview.importId}`}>가져오기 내역 보기</Link>
        </div>
      )}
    </section>
  );
}
