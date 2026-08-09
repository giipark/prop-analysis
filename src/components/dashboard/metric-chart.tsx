"use client";

import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export type MetricChartPoint = { key?: string; label: string; value: string; count?: number };

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const exact = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function MetricChart({
  title,
  data,
  kind = "bar",
}: Readonly<{ title: string; data: MetricChartPoint[]; kind?: "bar" | "line" }>) {
  if (data.length === 0) return <section className="chart-card"><h2>{title}</h2><p className="empty-state">선택한 조건에 해당하는 매매 데이터가 없습니다.</p></section>;
  const chartData = data.map((point) => ({ ...point, numericValue: Number(point.value) }));
  const tooltip = <Tooltip
    cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
    formatter={(value) => [exact.format(Number(value)), "PnL"]}
    labelStyle={{ color: "#0f172a" }}
  />;
  return <section className="chart-card"><h2>{title}</h2><div className="chart-frame">
    <ResponsiveContainer width="100%" height="100%">
      {kind === "line" ? <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.15)" /><XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
        <YAxis tickFormatter={(value) => compact.format(value)} tick={{ fill: "#94a3b8", fontSize: 11 }} />{tooltip}
        <Line type="monotone" dataKey="numericValue" stroke="#5eead4" strokeWidth={2} dot={false} />
      </LineChart> : <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.15)" /><XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
        <YAxis tickFormatter={(value) => compact.format(value)} tick={{ fill: "#94a3b8", fontSize: 11 }} />{tooltip}
        <Bar dataKey="numericValue" radius={[5, 5, 0, 0]}>{chartData.map((point) => <Cell key={point.key ?? point.label} fill={point.numericValue > 0 ? "#2dd4bf" : point.numericValue < 0 ? "#fb7185" : "#94a3b8"} />)}</Bar>
      </BarChart>}
    </ResponsiveContainer>
  </div></section>;
}
