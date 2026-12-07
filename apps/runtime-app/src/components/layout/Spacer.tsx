import { View } from "react-native";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function Spacer({ node }: NodeProps) {
  return <View style={[{ height: Number(node.props?.size ?? 16) }, node.style]} />;
}

export function Divider({ node }: NodeProps) {
  const t = useTheme();
  return <View style={[{ height: 1, backgroundColor: t.border, marginVertical: 8 }, node.style]} />;
}
