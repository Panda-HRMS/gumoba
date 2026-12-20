import { ScrollView } from "react-native";
import { Children } from "../../engine/Render";
import type { NodeProps } from "../../types";

export function Scroll({ node, ctx }: NodeProps) {
  const horizontal = Boolean(node.props?.horizontal);
  return (
    <ScrollView
      horizontal={horizontal}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[{ gap: Number(node.props?.gap ?? 12) }, horizontal && { paddingRight: 16 }, node.style]}
    >
      <Children node={node} ctx={ctx} />
    </ScrollView>
  );
}
