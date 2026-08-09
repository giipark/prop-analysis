const labels: Record<string, string> = {
  PREVIEWED: "검증 완료",
  PROCESSING: "처리 중",
  SUCCEEDED: "완료",
  FAILED: "실패",
  DUPLICATE: "중복",
  EXPIRED: "만료",
};

export function DataQualityBadge({ status }: Readonly<{ status: string }>) {
  return <span className={`status-badge status-${status.toLowerCase()}`}>{labels[status] ?? status}</span>;
}
