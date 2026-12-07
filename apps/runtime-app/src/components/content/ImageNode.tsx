import { Image } from "react-native";
import { bind } from "../../engine/bind";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function ImageNode({ node, ctx }: NodeProps) {
  const t = useTheme();
  const uri = bind(node.props?.uri, ctx);
  if (!uri) return null;
  return (
    <Image
      source={{ uri: String(uri) }}
      resizeMode={node.props?.fit ?? "cover"}
      style={[{ width: "100%", aspectRatio: Number(node.props?.ratio ?? 16 / 9), borderRadius: t.radius }, node.style]}
    />
  );
}
