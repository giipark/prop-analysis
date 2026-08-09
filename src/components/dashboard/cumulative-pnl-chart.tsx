import { MetricChart } from "./metric-chart";

export function CumulativePnlChart({ data }: Readonly<{ data: Array<{ exitedAt: string; selected: string }> }>) {
  return <MetricChart title="누적 PnL" kind="line" data={data.map((point) => ({ label: point.exitedAt.slice(5, 16).replace("T", " "), value: point.selected }))} />;
}
