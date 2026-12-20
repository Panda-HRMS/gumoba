import { z } from "zod";
import { NODE_TYPES, type NodeType } from "./catalog";
import { ActionSchema, type Action } from "./actions";
import type { Workflow } from "./workflow/engine";
import { WorkflowSchema } from "./workflow/schema";

export type Node = {
  type: NodeType;
  id?: string;
  props?: Record<string, unknown>;
  style?: Record<string, unknown>;
  children?: Node[];
  item?: Node;
  source?: string;
  onPress?: Action;
  /** Steps run when a button is tapped. Used instead of onPress when set. */
  workflow?: Workflow;
  /** Steps run when a field is filled or scanned, shown as ✓ or ✗ under it. */
  onCheck?: Workflow;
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
    workflow: WorkflowSchema.optional(),
    onCheck: WorkflowSchema.optional(),
  }),
);
