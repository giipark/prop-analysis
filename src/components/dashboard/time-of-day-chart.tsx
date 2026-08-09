import type { SeriesPoint } from "@/modules/analytics/types";
import { selectedPoints } from "./chart-data";
import { MetricChart } from "./metric-chart";

export function TimeOfDayChart({ data }: Readonly<{ data: SeriesPoint[] }>) {
  return <MetricChart title="진입 시간대별 PnL" data={selectedPoints(data)} />;
}
