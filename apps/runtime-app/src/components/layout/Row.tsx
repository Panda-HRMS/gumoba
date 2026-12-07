import { View } from "react-native";
import { Children } from "../../engine/Render";
import type { NodeProps } from "../../types";

export function Row({ node, ctx }: NodeProps) {
  const p = node.props ?? {};
  return (
    <View
      style={[
        {
          flexDirection: "row",
          gap: Number(p.gap ?? 8),
          alignItems: p.align ?? "center",
          justifyContent: p.justify ?? "flex-start",
          flexWrap: p.wrap ? "wrap" : "nowrap",
        },
        node.style,
      ]}
    >
      <Children node={node} ctx={ctx} />
    </View>
  );
}
