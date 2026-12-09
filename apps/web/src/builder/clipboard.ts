import { CATALOG, type AppSchema, type Node } from "@builder/schema";
import { getAt, type Path, type Target } from "./tree";

/** What goes on the clipboard: the node plus the data sources it reads, so it can be pasted into another app. */
export type ClipPayload = { gumoba: "component"; version: 1; node: Node; dataSources: AppSchema["dataSources"] };

export const CLIP_MIME = "application/x-gumoba+json";

function sourcesIn(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => sourcesIn(v, out));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (k === "source" && typeof v === "string") out.add(v);
      else sourcesIn(v, out);
    }
  }
  return out;
}

export function toClip(schema: AppSchema, node: Node): ClipPayload {
  const used = sourcesIn(node);
  return { gumoba: "component", version: 1, node: structuredClone(node), dataSources: schema.dataSources.filter((d) => used.has(d.id)) };
}

/** Reads a payload copied from Gumoba, or a bare node JSON typed elsewhere. Returns null for anything else. */
export function fromClip(text: string): ClipPayload | null {
  try {
    const v = JSON.parse(text) as Partial<ClipPayload> & Partial<Node>;
    const valid = (n: unknown): n is Node => Boolean(n && typeof n === "object" && (n as Node).type in CATALOG);
    if (v?.gumoba === "component" && valid(v.node)) return { gumoba: "component", version: 1, node: v.node, dataSources: Array.isArray(v.dataSources) ? v.dataSources : [] };
    if (valid(v)) return { gumoba: "component", version: 1, node: v as Node, dataSources: [] };
  } catch {
    // not JSON
  }
  return null;
}

/** Inside the selected container, as the template of an empty list, or right after the selected component. */
export function pasteTarget(root: Node, selected: Path | null, isContainer: (n: Node) => boolean): Target {
  const sel = selected ? getAt(root, selected) : undefined;
  if (sel && selected) {
    if (sel.type === "list" && !sel.item) return { kind: "item", list: selected };
    if (isContainer(sel)) return { kind: "insert", parent: selected, index: sel.children?.length ?? 0 };
    const last = selected[selected.length - 1];
    if (typeof last === "number") return { kind: "insert", parent: selected.slice(0, -1), index: last + 1 };
  }
  return { kind: "insert", parent: [], index: root.children?.length ?? 0 };
}

/** Adds the copied data sources the app doesn't have yet. Sources with the same id are kept as they are. */
export function mergeSources(schema: AppSchema, incoming: AppSchema["dataSources"]): { schema: AppSchema; added: string[] } {
  const have = new Set(schema.dataSources.map((d) => d.id));
  const add = incoming.filter((d) => !have.has(d.id));
  return { schema: add.length ? { ...schema, dataSources: [...schema.dataSources, ...add] } : schema, added: add.map((d) => d.id) };
}
