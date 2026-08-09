import { FilterPresetMenu } from "@/components/filter-preset-menu";
import { PortfolioFilterBar } from "@/components/portfolio-filter-bar";
import { ComparisonChart } from "@/components/dashboard/comparison-chart";
import { CumulativePnlChart } from "@/components/dashboard/cumulative-pnl-chart";
import { DailyPnlChart } from "@/components/dashboard/daily-pnl-chart";
import { KpiGrid } from "@/components/dashboard/kpi-grid";
import { PnlHistogram } from "@/components/dashboard/pnl-histogram";
import { RankingTable } from "@/components/dashboard/ranking-table";
import { RecentImports } from "@/components/dashboard/recent-imports";
import { TimeOfDayChart } from "@/components/dashboard/time-of-day-chart";
import { toHistogramPoints } from "@/components/dashboard/chart-data";
import { parsePortfolioFilter } from "@/modules/analytics/filter";
import {
  getAnalyticsRecords, getBreakdowns, getPortfolioFilterOptions, getPortfolioSeries, getPortfolioSummary,
} from "@/modules/analytics/queries";
import { listImports } from "@/modules/imports/history-queries";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function DashboardPage({ searchParams }: Readonly<{ searchParams: Promise<SearchParams> }>) {
  const filter = parsePortfolioFilter(await searchParams);
  const [summary, series, breakdowns, records, options, recentImports] = await Promise.all([
    getPortfolioSummary(filter), getPortfolioSeries(filter), getBreakdowns(filter), getAnalyticsRecords(filter),
    getPortfolioFilterOptions(), listImports(),
  ]);
  const histogram = toHistogramPoints(records.map((record) => record.selectedPnl), "250");
  return <div className="dashboard-page">
    <header className="page-header"><div><p className="eyebrow">PORTFOLIO</p><h1>매매 성과 대시보드</h1><p>{filter.from} – {filter.to} · {filter.timeZone} · {filter.pnlMode} 기준</p></div></header>
    <PortfolioFilterBar filter={filter} options={options} />
    <FilterPresetMenu filter={filter} />
    <KpiGrid summary={summary} pnlMode={filter.pnlMode} />
    <section className="dashboard-grid">
      <CumulativePnlChart data={series.cumulative} />
      <DailyPnlChart data={series.daily} />
      <PnlHistogram data={histogram} />
      <TimeOfDayChart data={breakdowns.entryHour} />
      <ComparisonChart title="Long / Short" data={breakdowns.direction} />
      <ComparisonChart title="종목별 PnL" data={breakdowns.symbol} />
      <RankingTable title="프랍펌 순위" data={breakdowns.firm} />
      <RankingTable title="계좌 순위" data={breakdowns.account} />
      <RecentImports rows={recentImports} />
    </section>
  </div>;
}
