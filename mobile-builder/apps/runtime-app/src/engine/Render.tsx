import { Text } from "react-native";
import type { Node, NodeCtx } from "../types";
import { lookup } from "./registry";

export function RenderNode({ node, ctx }: { node: Node; ctx: NodeCtx }) {
  const Component = lookup(node.type);
  if (!Component) return <Text>{`Komponen tidak dikenal: ${node.type}`}</Text>;
  return <Component node={node} ctx={ctx} />;
}

export function Children({ node, ctx }: { node: Node; ctx: NodeCtx }) {
  return (
    <>
      {node.children?.map((c, i) => (
        <RenderNode key={c.id ?? i} node={c} ctx={ctx} />
      ))}
    </>
  );
}
