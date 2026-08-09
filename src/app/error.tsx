"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: Readonly<{ error: Error & { digest?: string }; retry(): void }>) {
  useEffect(() => {
    console.error("Application render failed", { digest: error.digest });
  }, [error.digest]);
  return <main className="auth-shell"><section className="auth-card" role="alert">
    <p className="eyebrow">ERROR</p><h1>화면을 불러오지 못했습니다</h1>
    <p className="lead">잠시 후 다시 시도해 주세요. 문제가 계속되면 관리자 로그의 오류 ID를 확인하세요.</p>
    <button type="button" onClick={retry}>다시 시도</button>
  </section></main>;
}
