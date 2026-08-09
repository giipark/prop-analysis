import type { SeriesPoint } from "@/modules/analytics/types";
import { selectedPoints } from "./chart-data";
import { MetricChart } from "./metric-chart";

export function DailyPnlChart({ data }: Readonly<{ data: SeriesPoint[] }>) {
  return <MetricChart title="일별 PnL" data={selectedPoints(data)} />;
}
