import { Text } from "react-native";
import { bind } from "../../engine/bind";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

const VARIANTS = {
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 17, fontWeight: "600" },
  body: { fontSize: 15, fontWeight: "400" },
  caption: { fontSize: 12, fontWeight: "400" },
} as const;

export function TextNode({ node, ctx }: NodeProps) {
  const t = useTheme();
  const variant = (node.props?.variant ?? "body") as keyof typeof VARIANTS;
  const color = node.props?.color ?? (variant === "caption" ? t.muted : t.text);
  const value = bind(node.props?.text ?? "", ctx);
  return <Text style={[VARIANTS[variant] ?? VARIANTS.body, { color }, node.style]}>{value == null ? "" : String(value)}</Text>;
}
