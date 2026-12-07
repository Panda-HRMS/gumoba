import { View } from "react-native";
import { RenderNode } from "../../engine/Render";
import { useDevice } from "../../hooks/useDevice";
import type { NodeProps } from "../../types";

export function Grid({ node, ctx }: NodeProps) {
  const { isTablet } = useDevice();
  const p = node.props ?? {};
  const columns = Math.max(1, Number(isTablet ? (p.tabletColumns ?? (p.columns ?? 2) * 2) : (p.columns ?? 2)));
  const gap = Number(p.gap ?? 12);
  return (
    <View style={[{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -gap / 2, marginVertical: -gap / 2 }, node.style]}>
      {node.children?.map((c, i) => {
        const span = Math.min(columns, Math.max(1, Number(c.props?.span ?? 1)));
        return (
          <View key={c.id ?? i} style={{ width: `${(span / columns) * 100}%`, padding: gap / 2 }}>
            <RenderNode node={c} ctx={ctx} />
          </View>
        );
      })}
    </View>
  );
}
