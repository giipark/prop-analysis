"use client";

export default function GlobalError({ retry }: Readonly<{ error: Error & { digest?: string }; retry(): void }>) {
  return <html lang="ko"><body><main className="auth-shell"><section className="auth-card" role="alert">
    <h1>애플리케이션 오류</h1><p>요청을 처리하지 못했습니다.</p>
    <button type="button" onClick={retry}>다시 시도</button>
  </section></main></body></html>;
}
