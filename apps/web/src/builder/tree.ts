import type { Node } from "@builder/schema";

export type Step = number | "item";
export type Path = Step[];

const MARK = "__mark";
const HOLE = "__hole";

export const samePath = (a: Path | null, b: Path | null) => !!a && !!b && a.length === b.length && a.every((s, i) => s === b[i]);
export const startsWith = (path: Path, prefix: Path) => prefix.length <= path.length && prefix.every((s, i) => path[i] === s);

export function getAt(root: Node, path: Path): Node | undefined {
  let n: Node | undefined = root;
  for (const s of path) n = s === "item" ? n?.item : n?.children?.[s];
  return n;
}

function setAt(root: Node, path: Path, value: Node | undefined): Node | undefined {
  if (!path.length) return value;
  const [s, ...rest] = path;
  const copy: Node = { ...root };
  if (s === "item") {
    const next = rest.length ? setAt(root.item!, rest, value) : value;
    if (next) copy.item = next;
    else delete copy.item;
    return copy;
  }
  const children = [...(root.children ?? [])];
  if (rest.length) children[s] = setAt(children[s], rest, value)!;
  else if (value) children[s] = value;
  else children.splice(s, 1);
  copy.children = children;
  return copy;
}

export const replaceAt = (root: Node, path: Path, node: Node) => setAt(root, path, node)!;
export const removeAt = (root: Node, path: Path) => (path.length ? setAt(root, path, undefined)! : root);

export function insertAt(root: Node, parent: Path, index: number, node: Node): Node {
  const p = getAt(root, parent)!;
  const children = [...(p.children ?? [])];
  children.splice(Math.max(0, Math.min(index, children.length)), 0, node);
  return replaceAt(root, parent, { ...p, children });
}

export function findPath(root: Node, pred: (n: Node) => boolean, path: Path = []): Path | null {
  if (pred(root)) return path;
  for (let i = 0; i < (root.children?.length ?? 0); i++) {
    const r = findPath(root.children![i], pred, [...path, i]);
    if (r) return r;
  }
  return root.item ? findPath(root.item, pred, [...path, "item"]) : null;
}

export type Target = { kind: "insert"; parent: Path; index: number } | { kind: "item"; list: Path };

const flagged = (key: string) => (n: Node) => Boolean((n.props as Record<string, unknown> | undefined)?.[key]);
const withFlag = (n: Node, key: string): Node => ({ ...n, props: { ...n.props, [key]: true } });
function withoutFlag(n: Node, key: string): Node {
  const props = { ...n.props };
  delete props[key];
  const out: Node = { ...n, props };
  if (!Object.keys(props).length) delete out.props;
  return out;
}

export function place(root: Node, target: Target, node: Node, from?: Path): { root: Node; path: Path } | null {
  const dest = target.kind === "insert" ? target.parent : target.list;
  if (from && startsWith(dest, from)) return null;
  let r = root;
  if (from) r = replaceAt(r, from, { type: "spacer", props: { [HOLE]: true } });
  const marked = withFlag(node, MARK);
  r = target.kind === "insert" ? insertAt(r, target.parent, target.index, marked) : replaceAt(r, [...target.list, "item"], marked);
  if (from) r = removeAt(r, findPath(r, flagged(HOLE))!);
  const path = findPath(r, flagged(MARK))!;
  r = replaceAt(r, path, withoutFlag(getAt(r, path)!, MARK));
  return { root: r, path };
}

export function moveSibling(root: Node, path: Path, dir: -1 | 1): { root: Node; path: Path } | null {
  const idx = path[path.length - 1];
  if (typeof idx !== "number") return null;
  const parentPath = path.slice(0, -1);
  const parent = getAt(root, parentPath)!;
  const to = idx + dir;
  if (to < 0 || to >= (parent.children?.length ?? 0)) return null;
  const children = [...parent.children!];
  [children[idx], children[to]] = [children[to], children[idx]];
  return { root: replaceAt(root, parentPath, { ...parent, children }), path: [...parentPath, to] };
}
