import Decimal from "decimal.js";
import type { PnlMode, SeriesPoint } from "@/modules/analytics/types";

export function toCumulativePoints(
  rows: Array<{ exitedAt: string; gross: string; net: string }>,
  mode: PnlMode,
) {
  let cumulative = new Decimal(0);
  return rows.map((row) => {
    cumulative = cumulative.plus(mode === "GROSS" ? row.gross : row.net);
    return { label: row.exitedAt, value: cumulative.toFixed(8) };
  });
}

export function toHistogramPoints(values: string[], width: string) {
  const bucketWidth = new Decimal(width);
  if (bucketWidth.lte(0)) throw new Error("Histogram width must be positive.");
  const buckets = new Map<string, { start: Decimal; values: Decimal[] }>();
  for (const source of values) {
    const value = new Decimal(source);
    const start = value.div(bucketWidth).floor().mul(bucketWidth);
    const key = start.toString();
    const bucket = buckets.get(key) ?? { start, values: [] };
    bucket.values.push(value);
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort((a, b) => a.start.comparedTo(b.start)).map((bucket) => ({
    key: bucket.start.toString(),
    label: `${bucket.start.toString()} – < ${bucket.start.plus(bucketWidth).toString()}`,
    value: Decimal.sum(0, ...bucket.values).toFixed(8),
    count: bucket.values.length,
  }));
}

export function selectedPoints(points: SeriesPoint[]) {
  return points.map((point) => ({ key: point.key, label: point.label, value: point.selected, count: point.count }));
}
