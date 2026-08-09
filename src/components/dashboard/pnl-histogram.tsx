import { MetricChart, type MetricChartPoint } from "./metric-chart";

export function PnlHistogram({ data }: Readonly<{ data: MetricChartPoint[] }>) {
  return <MetricChart title="PnL 분포" data={data.map((point) => ({ ...point, value: String(point.count ?? 0) }))} />;
}
