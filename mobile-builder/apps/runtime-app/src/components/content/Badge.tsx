import { Text, View } from "react-native";
import { bind } from "../../engine/bind";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function Badge({ node, ctx }: NodeProps) {
  const t = useTheme();
  const color = node.props?.color ?? t.primary;
  return (
    <View style={[{ alignSelf: "flex-start", backgroundColor: `${color}22`, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }, node.style]}>
      <Text style={{ color, fontSize: 12, fontWeight: "600" }}>{String(bind(node.props?.text ?? "", ctx) ?? "")}</Text>
    </View>
  );
}
