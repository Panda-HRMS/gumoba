import { Text } from "react-native";
import { LineChart } from "react-native-gifted-charts";
import { useSource } from "../../data/DataProvider";
import { filterRows, formatNumber, groupBy } from "../../engine/bind";
import { useWidth } from "../../hooks/useWidth";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";
import { ChartCard } from "./ChartCard";

export function AreaChart({ node }: NodeProps) {
  const t = useTheme();
  const p = node.props ?? {};
  const { width, onLayout } = useWidth();
  const { rows, loading } = useSource(node.source);

  const signed = p.signField
    ? rows.map((r) => ({ ...r, [p.yField ?? "value"]: (r[p.signField] === p.negativeWhen ? -1 : 1) * Number(r[p.yField ?? "value"] ?? 0) }))
    : rows;
  let points = groupBy(filterRows(signed, p.where), p.xField ?? "date", p.yField ?? "value", p.aggregate ?? "sum", p.dateBucket ?? "day").sort(
    (a, b) => a.label.localeCompare(b.label),
  );
  if (p.cumulative) {
    let run = Number(p.startValue ?? 0);
    points = points.map((pt) => ({ ...pt, value: (run += pt.value) }));
  }
  if (p.lastDays) {
    const since = new Date(Date.now() - Number(p.lastDays) * 86_400_000).toISOString().slice(0, 10);
    points = points.filter((pt) => pt.label >= since);
  }
  const step = Math.max(1, Math.ceil(points.length / 6));
  const data = points.map((pt, i) => ({ value: pt.value, label: i % step === 0 ? pt.label.slice(5) : "" }));
  const color = p.color ?? t.primary;
  const inner = Math.max(120, width - 32 - 48);

  return (
    <ChartCard title={p.title} subtitle={p.subtitle} style={node.style} onLayout={onLayout}>
      {loading || data.length < 2 ? (
        <Text style={{ color: t.muted, textAlign: "center", padding: 24 }}>{loading ? "Loading…" : "Not enough data yet"}</Text>
      ) : (
        <LineChart
          data={data}
          areaChart
          curved
          isAnimated
          width={inner}
          height={Number(p.height ?? 180)}
          adjustToWidth
          initialSpacing={6}
          endSpacing={6}
          thickness={2.5}
          color={color}
          startFillColor={color}
          endFillColor={color}
          startOpacity={0.35}
          endOpacity={0.02}
          hideDataPoints
          noOfSections={4}
          rulesColor={t.border}
          yAxisThickness={0}
          xAxisThickness={0}
          yAxisLabelWidth={48}
          yAxisTextStyle={{ color: t.muted, fontSize: 10 }}
          xAxisLabelTextStyle={{ color: t.muted, fontSize: 10 }}
          formatYLabel={(v: string) => formatNumber(Number(v)).replace(/\.000$/, "rb")}
        />
      )}
    </ChartCard>
  );
}
