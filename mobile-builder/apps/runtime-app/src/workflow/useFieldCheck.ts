import { useRef } from "react";
import type { Node, NodeCtx } from "../types";
import { useWorkflow } from "./useWorkflow";
import { useScreenFlow } from "./WorkflowProvider";

/** Runs a field's "on check" workflow and keeps its ✓/✗ state, keyed by the field's name. */
export function useFieldCheck(node: Node, ctx: NodeCtx) {
  const name: string | undefined = node.props?.name;
  const screen = useScreenFlow();
  const run = useWorkflow();
  const lastChecked = useRef<string | null>(null);
  const runId = useRef(0);
  const state = name ? screen.fields[name] : undefined;

  const check = async (value: unknown) => {
    if (!node.onCheck || !name) return;
    const text = value == null ? "" : String(value).trim();
    if (!text) {
      lastChecked.current = null;
      return screen.setField(name, undefined);
    }
    if (text === lastChecked.current && state?.status !== "error") return;
    lastChecked.current = text;
    const id = ++runId.current;
    screen.setField(name, { status: "checking" });
    const out = await run(node.onCheck, ctx, "check", { [name]: value });
    if (id !== runId.current) return; // a newer value is being checked
    screen.setField(name, { status: out.status === "done" ? "ok" : "fail", message: out.message });
  };

  /** Called while typing: the old ✓ or ✗ no longer applies. */
  const changed = () => {
    if (name && state) screen.setField(name, undefined);
    lastChecked.current = null;
  };

  return { state, check, changed, hasCheck: Boolean(node.onCheck) };
}
