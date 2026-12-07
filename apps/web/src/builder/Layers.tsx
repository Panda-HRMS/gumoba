"use client";

import { CATALOG, type Node } from "@builder/schema";
import { Icon } from "./icons";
import { META } from "./meta";
import { samePath, type Path } from "./tree";

function hint(n: Node): string {
  const p = (n.props ?? {}) as Record<string, unknown>;
  const v = p.text ?? p.label ?? p.title ?? n.source ?? "";
  return typeof v === "string" ? v.replace(/^\$\w+\./, "") : "";
}

export function Layers({ root, selected, onSelect }: { root: Node; selected: Path | null; onSelect(p: Path): void }) {
  const rows: { node: Node; path: Path; depth: number; slot?: boolean }[] = [];
  const walk = (n: Node, path: Path, depth: number, slot = false) => {
    rows.push({ node: n, path, depth, slot });
    n.children?.forEach((c, i) => walk(c, [...path, i], depth + 1));
    if (n.item) walk(n.item, [...path, "item"], depth + 1, true);
  };
  walk(root, [], 0);

  return (
    <div className="layers" role="tree">
      {rows.map(({ node, path, depth, slot }) => (
        <div
          key={path.join(".") || "root"}
          role="treeitem"
          aria-selected={samePath(selected, path)}
          tabIndex={0}
          className={`layer${samePath(selected, path) ? " sel" : ""}`}
          style={{ paddingLeft: 6 + depth * 14 }}
          onClick={() => onSelect(path)}
          onKeyDown={(e) => e.key === "Enter" && onSelect(path)}
        >
          <Icon name={META[node.type].icon} size={14} />
          <span>{path.length ? CATALOG[node.type].label : "Screen"}</span>
          <span className="hint">{slot ? "each row" : hint(node)}</span>
        </div>
      ))}
    </div>
  );
}
