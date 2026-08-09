import type { SeriesPoint } from "@/modules/analytics/types";
import { selectedPoints } from "./chart-data";
import { MetricChart } from "./metric-chart";

export function ComparisonChart({ title, data }: Readonly<{ title: string; data: SeriesPoint[] }>) {
  return <MetricChart title={title} data={selectedPoints(data)} />;
}
