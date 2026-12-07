import { z } from "zod";
import { NODE_TYPES, type NodeType } from "./catalog";
import { ActionSchema, type Action } from "./actions";

export type Node = {
  type: NodeType;
  id?: string;
  props?: Record<string, unknown>;
  style?: Record<string, unknown>;
  children?: Node[];
  item?: Node;
  source?: string;
  onPress?: Action;
};

export const NodeSchema: z.ZodType<Node> = z.lazy(() =>
  z.strictObject({
    type: z.enum(NODE_TYPES),
    id: z.string().optional(),
    props: z.record(z.string(), z.unknown()).optional(),
    style: z.record(z.string(), z.unknown()).optional(),
    children: z.array(NodeSchema).optional(),
    item: NodeSchema.optional(),
    source: z.string().optional(),
    onPress: ActionSchema.optional(),
  }),
);
