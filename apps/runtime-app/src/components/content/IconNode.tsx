import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";
import { tint } from "../account/Account";

export function IconNode({ node }: NodeProps) {
  const t = useTheme();
  const name = (node.props?.name ?? "ellipse") as keyof typeof Ionicons.glyphMap;
  const size = Number(node.props?.size ?? 22);
  const color = String(node.props?.color ?? t.primary);
  if (node.props?.tile) {
    const box = Math.round(size * 2.2);
    return (
      <View style={[{ width: box, height: box, borderRadius: Math.min(t.radius, box / 3), backgroundColor: tint(color), alignItems: "center", justifyContent: "center" }, node.style]}>
        <Ionicons name={name} size={size} color={color} />
      </View>
    );
  }
  return (
    <View style={node.style}>
      <Ionicons name={name} size={size} color={color} />
    </View>
  );
}
