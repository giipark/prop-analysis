"use client";

import { useState, type FormEvent } from "react";
import type { ImportPreviewDto } from "@/modules/imports/preview-service";
import { ImportPreview } from "./import-preview";

const firms = [
  ["APEX", "APEX"], ["LIFEUP", "라이프업"], ["LUCID", "Lucid"], ["TRADEIFY", "Tradeify"],
  ["TPT", "TPT"], ["LEGENDS_TRADING", "Legends Trading"], ["TRADEDAY", "Tradeday"],
] as const;

export function ImportUploadForm() {
  const [preview, setPreview] = useState<ImportPreviewDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setPreview(null);
    const response = await fetch("/api/imports/preview", { method: "POST", body: new FormData(event.currentTarget) });
    const result = await response.json();
    if (response.ok || response.status === 422) setPreview(result);
    else setError(result.message ?? "CSV 검증에 실패했습니다.");
    setPending(false);
  }

  return (
    <>
      <form onSubmit={submit} className="panel">
        <label>프랍펌<select name="firmCode" required>{firms.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label>Performance.csv<input name="performance" type="file" accept=".csv,text/csv" required /></label>
        <label>Fills.csv<input name="fills" type="file" accept=".csv,text/csv" required /></label>
        <label>계좌 번호(자동 감지 실패 시)<input name="manualAccountId" type="text" /></label>
        <button type="submit" disabled={pending}>{pending ? "검증 중…" : "검증하기"}</button>
        {error && <p role="alert">{error}</p>}
      </form>
      {preview && <ImportPreview preview={preview} />}
    </>
  );
}
