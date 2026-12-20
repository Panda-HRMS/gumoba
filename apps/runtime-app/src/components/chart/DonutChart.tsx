import { Text, View } from "react-native";
import { PieChart } from "react-native-gifted-charts";
import { useSource } from "../../data/DataProvider";
import { compact, filterRows, groupBy } from "../../engine/bind";
import { useDevice } from "../../hooks/useDevice";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";
import { ChartCard } from "./ChartCard";

export function DonutChart({ node }: NodeProps) {
  const t = useTheme();
  const { isTablet } = useDevice();
  const p = node.props ?? {};
  const { rows, loading } = useSource(node.source);
  const groups = groupBy(filterRows(rows, p.where), p.labelField ?? "label", p.valueField ?? "value", p.aggregate ?? "sum")
    .filter((g) => g.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = groups.reduce((s, g) => s + g.value, 0);
  const data = groups.map((g, i) => ({ value: g.value, color: t.chart[i % t.chart.length], label: g.label }));
  const radius = isTablet ? 110 : 85;

  return (
    <ChartCard title={p.title} subtitle={p.subtitle} style={node.style}>
      {loading || !data.length ? (
        <Text style={{ color: t.muted, textAlign: "center", padding: 24 }}>{loading ? "Loading…" : "No data yet"}</Text>
      ) : (
        <View style={{ flexDirection: isTablet ? "row" : "column", alignItems: "center", gap: 16 }}>
          <PieChart
            data={data}
            donut
            radius={radius}
            innerRadius={radius * 0.62}
            innerCircleColor={t.surface}
            centerLabelComponent={() => (
              <View style={{ alignItems: "center" }}>
                <Text style={{ color: t.muted, fontSize: 11 }}>{p.centerLabel ?? "Total"}</Text>
                <Text style={{ color: t.text, fontSize: 15, fontWeight: "700" }}>{compact(total, p.format)}</Text>
              </View>
            )}
          />
          <View style={{ gap: 6, flex: isTablet ? 1 : undefined, alignSelf: "stretch" }}>
            {data.map((d) => (
              <View key={d.label} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: d.color }} />
                <Text style={{ color: t.text, flex: 1 }} numberOfLines={1}>{d.label}</Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>{total ? Math.round((d.value / total) * 100) : 0}%</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </ChartCard>
  );
}
