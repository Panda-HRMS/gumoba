import { View } from "react-native";
import { Children } from "../../engine/Render";
import type { NodeProps } from "../../types";

export function Stack({ node, ctx }: NodeProps) {
  const gap = Number(node.props?.gap ?? 12);
  const padding = Number(node.props?.padding ?? 0);
  return (
    <View style={[{ gap, padding, alignItems: node.props?.align, justifyContent: node.props?.justify }, node.style]}>
      <Children node={node} ctx={ctx} />
    </View>
  );
}
