import Link from "next/link";
import { Pagination } from "@/components/pagination";
import { PortfolioFilterBar } from "@/components/portfolio-filter-bar";
import { RecordTable } from "@/components/record-table";
import { parsePortfolioFilter, serializePortfolioFilter } from "@/modules/analytics/filter";
import { getPortfolioFilterOptions } from "@/modules/analytics/queries";
import { listPerformanceRecords, type RecordSort } from "@/modules/analytics/record-query";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function RecordsPage({ searchParams }: Readonly<{ searchParams: Promise<SearchParams> }>) {
  const source = await searchParams;
  const filter = parsePortfolioFilter(source);
  const cursor = typeof source.cursor === "string" ? source.cursor : null;
  const search = typeof source.search === "string" ? source.search : null;
  const sort: RecordSort = {
    field: source.sort === "pnl" ? "PNL" : "EXIT",
    direction: source.sortDirection === "asc" ? "ASC" : "DESC",
  };
  const [page, options] = await Promise.all([
    listPerformanceRecords(filter, { cursor, limit: 50, search }, sort),
    getPortfolioFilterOptions(),
  ]);
  const base = serializePortfolioFilter(filter);
  if (search) base.set("search", search);
  base.set("sort", sort.field === "PNL" ? "pnl" : "exit");
  base.set("sortDirection", sort.direction.toLowerCase());
  const exportParams = new URLSearchParams(base);
  return <div className="dashboard-page">
    <header className="page-header"><div><p className="eyebrow">RECORDS</p><h1>거래 기록</h1><p>활성 Performance {page.total}건</p></div>
      <Link className="export-link" href={`/api/records/export?${exportParams}`}>현재 필터 CSV 내보내기</Link>
    </header>
    <PortfolioFilterBar filter={filter} options={options} />
    <form method="get" className="panel record-controls">
      {[...serializePortfolioFilter(filter)].map(([key, value], index) => <input type="hidden" name={key} value={value} key={`${key}-${index}`} />)}
      <label>검색<input name="search" defaultValue={search ?? ""} placeholder="종목, 프랍펌, 계좌" /></label>
      <label>정렬<select name="sort" defaultValue={sort.field === "PNL" ? "pnl" : "exit"}><option value="exit">청산 시각</option><option value="pnl">PnL</option></select></label>
      <label>정렬 방향<select name="sortDirection" defaultValue={sort.direction.toLowerCase()}><option value="desc">내림차순</option><option value="asc">오름차순</option></select></label>
      <button type="submit">적용</button>
    </form>
    <section className="panel"><RecordTable rows={page.items} pnlMode={filter.pnlMode} timeZone={filter.timeZone} /><Pagination nextCursor={page.nextCursor} params={base} /></section>
  </div>;
}
