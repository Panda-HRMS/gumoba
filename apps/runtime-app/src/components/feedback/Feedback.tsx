import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Text, View } from "react-native";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function Loading({ node }: NodeProps) {
  const t = useTheme();
  return (
    <View style={[{ padding: 24, alignItems: "center" }, node.type === "loading" ? node.style : undefined]}>
      <ActivityIndicator color={t.primary} />
    </View>
  );
}

export function EmptyState({ node }: NodeProps) {
  const t = useTheme();
  const icon = (node.props?.icon ?? "file-tray-outline") as keyof typeof Ionicons.glyphMap;
  return (
    <View style={[{ padding: 24, alignItems: "center", gap: 8 }, node.type === "emptyState" ? node.style : undefined]}>
      <Ionicons name={icon} size={32} color={t.muted} />
      <Text style={{ color: t.muted, textAlign: "center" }}>{node.props?.text ?? "Nothing here yet"}</Text>
    </View>
  );
}
