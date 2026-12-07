import { Text, View } from "react-native";
import { BarChart as GiftedBar } from "react-native-gifted-charts";
import { useSource } from "../../data/DataProvider";
import { aggregate, bucket, filterRows, formatNumber } from "../../engine/bind";
import { useWidth } from "../../hooks/useWidth";
import { useTheme } from "../../theme";
import type { NodeProps, Row } from "../../types";
import { ChartCard } from "./ChartCard";

type Bar = { value: number; label?: string; frontColor: string; spacing?: number; labelWidth?: number };

export function BarChart({ node }: NodeProps) {
  const t = useTheme();
  const p = node.props ?? {};
  const { width, onLayout } = useWidth();
  const source = useSource(node.source);
  const loading = source.loading;
  const bucketKind = p.dateBucket as "day" | "month" | undefined;
  const rows: Row[] = filterRows(source.rows, p.where).map((r) => ({ ...r, __label: bucket(r[p.labelField ?? "label"], bucketKind) }));
  const labelField = "__label";
  const valueField = p.valueField ?? "value";
  const seriesField: string | undefined = p.seriesField;
  const seriesColors: Row = p.seriesColors ?? {};

  const labels = [...new Set(rows.map((r) => String(r[labelField] ?? "-")))].sort();
  const series = seriesField ? [...new Set(rows.map((r) => String(r[seriesField])))].sort() : [""];
  const colorOf = (s: string, i: number) => seriesColors[s] ?? t.chart[i % t.chart.length];
  const barWidth = Number(p.barWidth ?? (series.length > 1 ? 12 : 22));

  const data: Bar[] = labels.flatMap((label) =>
    series.map((s, si) => {
      const subset = rows.filter((r) => String(r[labelField] ?? "-") === label && (!seriesField || String(r[seriesField]) === s));
      const last = si === series.length - 1;
      return {
        value: aggregate(subset, valueField, p.aggregate ?? "sum"),
        label: si === 0 ? label.slice(0, 8) : undefined,
        labelWidth: barWidth * series.length + 4 * (series.length - 1),
        frontColor: colorOf(s, si),
        spacing: last ? 18 : 4,
      };
    }),
  );

  return (
    <ChartCard title={p.title} subtitle={p.subtitle} style={node.style} onLayout={onLayout}>
      {loading || !data.length ? (
        <Text style={{ color: t.muted, textAlign: "center", padding: 24 }}>{loading ? "Loading…" : "No data yet"}</Text>
      ) : (
        <>
          <GiftedBar
            data={data}
            barWidth={barWidth}
            width={Math.max(120, width - 32 - 48)}
            height={Number(p.height ?? 180)}
            roundedTop
            isAnimated
            noOfSections={4}
            initialSpacing={10}
            rulesColor={t.border}
            yAxisThickness={0}
            xAxisThickness={0}
            yAxisLabelWidth={48}
            yAxisTextStyle={{ color: t.muted, fontSize: 10 }}
            xAxisLabelTextStyle={{ color: t.muted, fontSize: 10 }}
            formatYLabel={(v: string) => formatNumber(Number(v))}
          />
          {seriesField ? (
            <View style={{ flexDirection: "row", gap: 14, justifyContent: "center" }}>
              {series.map((s, i) => (
                <View key={s} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: colorOf(s, i) }} />
                  <Text style={{ color: t.muted, fontSize: 12 }}>{s}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}
    </ChartCard>
  );
}
