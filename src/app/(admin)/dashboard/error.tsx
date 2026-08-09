"use client";

export default function DashboardError({ reset }: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  return <div className="panel"><h1>대시보드를 불러오지 못했습니다.</h1><p>필터 값과 데이터베이스 상태를 확인한 뒤 다시 시도하세요.</p><button type="button" onClick={reset}>다시 시도</button></div>;
}
