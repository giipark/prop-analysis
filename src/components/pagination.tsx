import Link from "next/link";

export function Pagination({ nextCursor, params }: Readonly<{ nextCursor: string | null; params: URLSearchParams }>) {
  if (!nextCursor) return null;
  const next = new URLSearchParams(params);
  next.set("cursor", nextCursor);
  return <nav aria-label="페이지 이동" className="pagination"><Link href={`?${next}`}>다음 페이지</Link></nav>;
}
