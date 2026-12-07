import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Text, View } from "react-native";
import { useSource } from "../../data/DataProvider";
import { aggregate, filterRows, formatNumber } from "../../engine/bind";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function StatCard({ node }: NodeProps) {
  const t = useTheme();
  const p = node.props ?? {};
  const { rows, loading } = useSource(node.source);
  const value = aggregate(filterRows(rows, p.where), p.field, p.aggregate ?? "sum");
  const icon = p.icon as keyof typeof Ionicons.glyphMap | undefined;
  const text = loading ? "…" : formatNumber(value, p.format);

  if (Array.isArray(p.gradient) && p.gradient.length >= 2) {
    return (
      <LinearGradient colors={p.gradient as [string, string]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ borderRadius: t.radius, padding: 16, gap: 6 }, node.style]}>
        <Text style={{ color: "#ffffffDD", fontSize: 13 }}>{p.title ?? ""}</Text>
        <Text style={{ color: "#fff", fontSize: 24, fontWeight: "700" }}>{text}</Text>
        {p.caption ? <Text style={{ color: "#ffffffBB", fontSize: 12 }}>{p.caption}</Text> : null}
      </LinearGradient>
    );
  }

  const accent = p.color ?? t.primary;
  return (
    <View style={[{ backgroundColor: t.surface, borderRadius: t.radius, borderWidth: 1, borderColor: t.border, padding: 14, gap: 4 }, node.style]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {icon ? <Ionicons name={icon} size={14} color={accent} /> : <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: accent }} />}
        <Text style={{ color: t.muted, fontSize: 13 }}>{p.title ?? ""}</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: t.text, fontSize: 20, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{text}</Text>
      {p.caption ? <Text style={{ color: t.muted, fontSize: 12 }}>{p.caption}</Text> : null}
    </View>
  );
}
