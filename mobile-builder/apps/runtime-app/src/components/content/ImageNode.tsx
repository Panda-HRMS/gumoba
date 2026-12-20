import { Image } from "expo-image";
import { mediaUrl } from "../../data/media";
import { bind } from "../../engine/bind";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

/** Pictures are kept on the phone after the first load (disk cache), so they show offline too. */
export function ImageNode({ node, ctx }: NodeProps) {
  const t = useTheme();
  const uri = mediaUrl(bind(node.props?.uri, ctx));
  if (!uri) return null;
  return (
    <Image
      source={{ uri }}
      cachePolicy="memory-disk"
      contentFit={node.props?.fit === "contain" ? "contain" : "cover"}
      transition={150}
      accessibilityIgnoresInvertColors
      style={[{ width: "100%", aspectRatio: Number(node.props?.ratio ?? 16 / 9), borderRadius: t.radius }, node.style]}
    />
  );
}
