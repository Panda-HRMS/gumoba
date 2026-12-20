"use client";

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { mediaSrc } from "./MediaInput";
import { CATALOG, type AppSchema, type Node } from "@builder/schema";
import { aggregate, areaPoints, bindText, bucket, compact, filterRows, formatNumber, groupBy, rowsOf, type Ctx, type Row } from "./data";
import { Icon, Ion } from "./icons";
import { samePath, type Path, type Target } from "./tree";

export const MIME = "application/x-mobile-builder";

export type Palette = { primary: string; bg: string; surface: string; text: string; muted: string; border: string; radius: number; chart: string[] };

/** "#1F6F5C" → "#1F6F5C24" (14% alpha), the soft fill behind icon tiles. */
export const tint = (c: string, a = 0.14) => (/^#[0-9a-f]{6}$/i.test(c) ? c + Math.round(a * 255).toString(16).padStart(2, "0") : c);

export function paletteOf(schema: AppSchema): Palette {
  const t = schema.app.theme ?? {};
  const dark = t.mode === "dark";
  const primary = t.primary ?? "#1F6F5C";
  return {
    primary,
    bg: t.background ?? (dark ? "#0E1117" : "#F6F7FB"),
    surface: t.surface ?? (dark ? "#171B24" : "#FFFFFF"),
    text: t.text ?? (dark ? "#F3F4F6" : "#12141C"),
    muted: t.muted ?? (dark ? "#9CA3AF" : "#6B7280"),
    border: dark ? "#262C38" : "#E5E7EB",
    radius: t.radius ?? 14,
    chart: [primary, "#D08A2E", "#3D6FB6", "#B5523B", "#7A8B3A", "#8A5A9E", "#4A9BA8", "#9C7A54"],
  };
}

type Ed = {
  schema: AppSchema;
  pal: Palette;
  tablet: boolean;
  selected: Path | null;
  select(p: Path): void;
  dragging: boolean;
  setDragging(v: boolean): void;
  drop(e: DragEvent, t: Target): void;
};

export const EdContext = createContext<Ed | null>(null);
const useEd = () => useContext(EdContext)!;

const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

type NodeProps = { node: Node; path: Path; ctx: Ctx; live: boolean; axis?: "x" | "y"; parent?: Node };

const OUTER = new Set(["width", "height", "minHeight", "maxWidth", "flex", "alignSelf", "margin", "marginTop", "marginBottom", "marginHorizontal", "marginVertical"]);

export function splitStyle(style: Record<string, unknown> | undefined) {
  const outer: CSSProperties = {};
  const inner: CSSProperties = {};
  for (const [k, v] of Object.entries(style ?? {})) {
    if (v === undefined || v === "") continue;
    const target = (OUTER.has(k) ? outer : inner) as Record<string, unknown>;
    if (k === "paddingHorizontal") Object.assign(target, { paddingLeft: v, paddingRight: v });
    else if (k === "paddingVertical") Object.assign(target, { paddingTop: v, paddingBottom: v });
    else if (k === "marginHorizontal") Object.assign(target, { marginLeft: v, marginRight: v });
    else if (k === "marginVertical") Object.assign(target, { marginTop: v, marginBottom: v });
    else if (k === "flex") target.flex = `${v} 1 0`;
    else target[k] = v;
  }
  if ((inner as Record<string, unknown>).borderWidth !== undefined) inner.borderStyle = "solid";
  if (outer.height !== undefined) inner.height = "100%";
  if (outer.width !== undefined || outer.flex !== undefined || outer.alignSelf === "stretch") inner.width = "100%";
  return { outer, inner };
}

function spanStyle(node: Node, parent?: Node): CSSProperties {
  const span = Number((node.props as Row | undefined)?.span ?? 0);
  return parent?.type === "grid" && span > 1 ? { gridColumn: `span ${span}` } : {};
}

export function PNode({ node, path, ctx, live, axis = "y", parent }: NodeProps) {
  const { outer, inner } = splitStyle(node.style);
  const body = <Body node={node} path={path} ctx={ctx} live={live} sx={inner} />;
  const style = { ...outer, ...spanStyle(node, parent) };
  if (live) return <Wrap node={node} path={path} axis={axis} style={style}>{body}</Wrap>;
  return Object.keys(style).length ? <div style={style}>{body}</div> : body;
}

function Wrap({ node, path, axis, style, children }: { node: Node; path: Path; axis: "x" | "y"; style: CSSProperties; children: ReactNode }) {
  const ed = useEd();
  const ref = useRef<HTMLDivElement>(null);
  const [hint, setHint] = useState<"before" | "after" | null>(null);
  const [size, setSize] = useState<[number, number] | null>(null);
  const root = path.length === 0;
  const last = path[path.length - 1];
  const droppable = !root && last !== "item";
  const selected = samePath(ed.selected, path);

  useEffect(() => {
    if (!selected || !ref.current) return;
    const el = ref.current;
    const read = () => setSize([Math.round(el.offsetWidth), Math.round(el.offsetHeight)]);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [selected]);

  const side = (e: DragEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return (axis === "x" ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2) ? "before" : "after";
  };

  return (
    <div
      ref={ref}
      style={style}
      className={`b-node${selected ? " sel" : ""}${root ? " root" : ""}${hint ? ` drop-${hint}-${axis}` : ""}`}
      draggable={!root}
      onDragStart={(e) => {
        e.stopPropagation();
        e.dataTransfer.setData(MIME, JSON.stringify({ kind: "move", path }));
        e.dataTransfer.effectAllowed = "move";
        ed.setDragging(true);
      }}
      onDragEnd={() => ed.setDragging(false)}
      onClick={(e) => {
        e.stopPropagation();
        ed.select(path);
      }}
      onDragOver={
        droppable
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              setHint(side(e));
            }
          : undefined
      }
      onDragLeave={droppable ? () => setHint(null) : undefined}
      onDrop={
        droppable
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              const s = side(e);
              setHint(null);
              ed.drop(e, { kind: "insert", parent: path.slice(0, -1), index: (last as number) + (s === "before" ? 0 : 1) });
            }
          : undefined
      }
    >
      {children}
      {selected && !root && size ? (
        <span className="b-tag">
          {CATALOG[node.type].label}  {size[0]} × {size[1]}
        </span>
      ) : null}
    </div>
  );
}

export function Zone({ target, empty, label, style }: { target: Target; empty: boolean; label?: string; style?: CSSProperties }) {
  const ed = useEd();
  const [over, setOver] = useState(false);
  if (!empty && !ed.dragging) return null;
  return (
    <div
      className={`b-zone${empty ? " empty" : ""}${over ? " over" : ""}`}
      style={style}
      onClick={(e) => e.stopPropagation()}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        ed.drop(e, target);
      }}
    >
      {empty ? label ?? "Drop components here" : ""}
    </div>
  );
}

function Kids({ node, path, ctx, live, dir = "column", grid, style }: Omit<NodeProps, "parent"> & { dir?: "row" | "column"; grid?: number; style?: CSSProperties }) {
  const kids = node.children ?? [];
  const axis = dir === "row" && !grid ? "x" : "y";
  const layout: CSSProperties = grid
    ? { display: "grid", gridTemplateColumns: `repeat(${grid}, minmax(0, 1fr))` }
    : { display: "flex", flexDirection: dir };
  return (
    <div style={{ ...layout, ...style }}>
      {kids.map((c, i) => (
        <PNode key={i} node={c} path={[...path, i]} ctx={ctx} live={live} axis={axis} parent={node} />
      ))}
      {live ? (
        <Zone
          target={{ kind: "insert", parent: path, index: kids.length }}
          empty={!kids.length}
          style={grid ? { gridColumn: "1 / -1" } : dir === "row" ? { minWidth: 48, alignSelf: "stretch" } : undefined}
        />
      ) : null}
    </div>
  );
}

const VARIANT: Record<string, CSSProperties> = {
  title: { fontSize: 22, fontWeight: 700 },
  subtitle: { fontSize: 17, fontWeight: 600 },
  body: { fontSize: 15 },
  caption: { fontSize: 12 },
};

function Body({ node, path, ctx, live, sx }: Omit<NodeProps, "axis" | "parent"> & { sx: CSSProperties }) {
  const ed = useEd();
  const pal = ed.pal;
  const p = (node.props ?? {}) as Row;
  const t = (v: unknown) => bindText(v, ctx);
  const rows = () => filterRows(rowsOf(ed.schema, node.source), p.where);
  const R = (base: CSSProperties): CSSProperties => ({ ...base, ...sx });
  const box: CSSProperties = { background: pal.surface, borderRadius: pal.radius, border: `1px solid ${pal.border}`, padding: 16 };
  const label = (s?: string) => (s ? <div style={{ color: pal.muted, fontSize: 13 }}>{s}</div> : null);
  const kid = { node, path, ctx, live };

  switch (node.type) {
    case "stack":
      return <Kids {...kid} style={R({ gap: n(p.gap, 12), padding: n(p.padding, 0), alignItems: p.align, justifyContent: p.justify })} />;
    case "row":
      return <Kids {...kid} dir="row" style={R({ gap: n(p.gap, 8), alignItems: p.align ?? "center", justifyContent: p.justify ?? "flex-start", flexWrap: p.wrap ? "wrap" : "nowrap" })} />;
    case "grid": {
      const cols = ed.tablet ? n(p.tabletColumns, n(p.columns, 2) * 2) : n(p.columns, 2);
      return <Kids {...kid} grid={Math.max(1, cols)} style={R({ gap: n(p.gap, 12) })} />;
    }
    case "scroll":
      return <Kids {...kid} dir={p.horizontal ? "row" : "column"} style={R({ gap: n(p.gap, 12), overflowX: p.horizontal ? "auto" : undefined })} />;
    case "spacer":
      return <div style={R({ height: n(p.size, 16) })} />;
    case "divider":
      return <div style={R({ height: 1, background: pal.border, margin: "8px 0" })} />;

    case "text": {
      const v = p.variant ?? "body";
      return <div style={R({ ...(VARIANT[v] ?? VARIANT.body), color: p.color ?? (v === "caption" ? pal.muted : pal.text), whiteSpace: "pre-wrap" })}>{t(p.text)}</div>;
    }
    case "image": {
      const uri = mediaSrc(t(p.uri));
      const style = R({ width: "100%", aspectRatio: String(n(p.ratio, 16 / 9)), borderRadius: pal.radius, objectFit: p.fit ?? "cover", display: "block" });
      return uri ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={uri} alt="" style={style} />
      ) : (
        <div style={{ ...style, background: pal.border, display: "grid", placeItems: "center", color: pal.muted }}>
          <Icon name="image" size={28} />
        </div>
      );
    }
    case "video": {
      const uri = mediaSrc(t(p.uri));
      const poster = mediaSrc(t(p.poster));
      const style = R({ width: "100%", aspectRatio: String(n(p.ratio, 16 / 9)), borderRadius: pal.radius, background: "#000", display: "block", objectFit: "contain" });
      return uri ? (
        <video src={uri} poster={poster} style={style} controls={p.controls !== false} muted playsInline loop={Boolean(p.loop)} preload="metadata" onClick={(e) => e.preventDefault()} />
      ) : (
        <div style={{ ...style, display: "grid", placeItems: "center", color: "#fff9" }}>
          <Icon name="video" size={30} />
        </div>
      );
    }
    case "audio": {
      const cover = mediaSrc(t(p.cover));
      return (
        <div style={R({ display: "flex", alignItems: "center", gap: 12, padding: 12, background: pal.surface, border: `1px solid ${pal.border}`, borderRadius: pal.radius })}>
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" style={{ width: 48, height: 48, borderRadius: 10, objectFit: "cover" }} />
          ) : (
            <span style={{ width: 48, height: 48, borderRadius: 10, background: pal.primary + "24", color: pal.primary, display: "grid", placeItems: "center", flex: "none" }}><Icon name="music" size={22} /></span>
          )}
          <span style={{ flex: 1, minWidth: 0 }}>
            <b style={{ display: "block", fontSize: 14, color: pal.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t(p.title) || "Untitled"}</b>
            <span style={{ display: "block", fontSize: 12, color: pal.muted }}>{t(p.artist) || (p.uri ? "Ready to play" : "Choose a sound")}</span>
            <span style={{ display: "block", height: 4, borderRadius: 2, background: pal.border, marginTop: 8 }}><span style={{ display: "block", width: "30%", height: 4, borderRadius: 2, background: pal.primary }} /></span>
          </span>
          <span style={{ width: 40, height: 40, borderRadius: 20, background: pal.primary, color: "#fff", display: "grid", placeItems: "center", flex: "none" }}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>
          </span>
        </div>
      );
    }
    case "webview": {
      const url = t(p.url);
      const h = n(p.height, 400);
      const ok = typeof url === "string" && /^https?:\/\//.test(url);
      return (
        <div style={R({ width: "100%", height: h, borderRadius: pal.radius, overflow: "hidden", border: `1px solid ${pal.border}`, background: pal.surface, position: "relative" })}>
          {ok ? (
            <iframe src={url} title="Web page" style={{ width: "100%", height: "100%", border: 0, pointerEvents: live ? "auto" : "none" }} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer" loading="lazy" />
          ) : (
            <div style={{ height: "100%", display: "grid", placeItems: "center", color: pal.muted, fontSize: 13, textAlign: "center", padding: 16 }}>
              <span><Icon name="globe" size={26} /><br />Put an https:// address in “Page address”</span>
            </div>
          )}
        </div>
      );
    }
    case "icon": {
      const c = p.color ?? pal.primary;
      const size = n(p.size, 22);
      if (p.tile) {
        const b = Math.round(size * 2.2);
        return (
          <span style={R({ width: b, height: b, borderRadius: Math.min(pal.radius, b / 3), background: tint(c), display: "inline-grid", placeItems: "center" })}>
            <Ion name={p.name} size={size} color={c} />
          </span>
        );
      }
      return (
        <span style={R({ color: c, display: "inline-flex" })}>
          <Ion name={p.name} size={size} />
        </span>
      );
    }
    case "sectionHeader": {
      const text = String(t(p.text ?? "Section"));
      const upper = p.uppercase !== false;
      return (
        <div style={R({ color: pal.muted, fontSize: 13, fontWeight: 700, letterSpacing: upper ? "0.09em" : 0, margin: "18px 4px 2px" })}>
          {upper ? text.toUpperCase() : text}
        </div>
      );
    }
    case "settingRow": {
      const c = p.color ?? pal.primary;
      const chevron = p.chevron ?? Boolean(node.onPress);
      const boxed = p.card !== false;
      return (
        <div style={R({ display: "flex", alignItems: "center", gap: 16, ...(boxed ? box : { padding: "12px 0" }) })}>
          {p.icon ? (
            <span style={{ width: 52, height: 52, flex: "none", borderRadius: Math.min(pal.radius, 16), background: tint(c), display: "grid", placeItems: "center" }}>
              <Ion name={p.icon} size={24} color={c} />
            </span>
          ) : null}
          <div style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
            <div style={{ color: pal.text, fontSize: 16, fontWeight: 600 }}>{t(p.title ?? "Menu item")}</div>
            {p.subtitle ? <div style={{ color: pal.muted, fontSize: 13, lineHeight: 1.35 }}>{t(p.subtitle)}</div> : null}
            {p.status ? <div style={{ color: p.statusColor ?? "#EF4444", fontSize: 13 }}>{t(p.status)}</div> : null}
          </div>
          {p.badge ? (
            <span style={{ background: p.badgeColor ?? "#F59E0B", color: "#fff", borderRadius: 99, padding: "7px 14px", fontWeight: 700, fontSize: 14 }}>{t(p.badge)}</span>
          ) : chevron ? (
            <Ion name="chevron-forward" size={20} color={pal.muted} />
          ) : null}
        </div>
      );
    }
    case "profileCard":
      return (
        <div style={R({ ...box, padding: 18, display: "flex", alignItems: "center", gap: 16 })}>
          <span style={{ width: n(p.avatarSize, 72), height: n(p.avatarSize, 72), flex: "none", borderRadius: "50%", background: tint(pal.primary, 0.16), color: pal.primary, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 24 }}>
            AS
          </span>
          <div style={{ display: "grid", gap: 3, minWidth: 0 }}>
            <div style={{ color: pal.text, fontSize: 19, fontWeight: 700 }}>Alya Saputra</div>
            <div style={{ color: pal.muted, fontSize: 14 }}>alya@gmail.com</div>
            {p.showProvider !== false ? (
              <span style={{ justifySelf: "start", marginTop: 4, background: tint(pal.primary, 0.12), color: pal.primary, borderRadius: 99, padding: "3px 12px", fontSize: 12, fontWeight: 600 }}>Google</span>
            ) : null}
          </div>
        </div>
      );
    case "backupCard":
      return (
        <div style={R({ ...box, display: "grid", gap: 14 })}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ width: 52, height: 52, flex: "none", borderRadius: Math.min(pal.radius, 16), background: tint("#1A73E8"), display: "grid", placeItems: "center" }}>
              <Ion name="cloud-upload-outline" size={24} color="#1A73E8" />
            </span>
            <div style={{ display: "grid", gap: 2 }}>
              <div style={{ color: pal.text, fontSize: 16, fontWeight: 600 }}>{t(p.title ?? "Google Drive backup")}</div>
              <div style={{ color: pal.muted, fontSize: 13 }}>Last backup 2 h ago</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <span style={{ flex: 1, textAlign: "center", background: pal.primary, color: "#fff", borderRadius: 99, padding: "11px 0", fontWeight: 700, fontSize: 14 }}>Back up now</span>
            <span style={{ flex: 1, textAlign: "center", border: `1px solid ${pal.border}`, color: pal.text, borderRadius: 99, padding: "11px 0", fontWeight: 700, fontSize: 14 }}>Restore</span>
          </div>
        </div>
      );
    case "badge": {
      const c = p.color ?? pal.primary;
      return <span style={R({ display: "inline-block", background: `${c}1F`, color: c, borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 600 })}>{t(p.text)}</span>;
    }

    case "button": {
      const v = p.variant ?? "primary";
      const c = v === "danger" ? "#B42318" : pal.primary;
      const solid = v !== "outline";
      return (
        <div style={R({ background: solid ? c : "transparent", color: solid ? "#fff" : c, border: solid ? "none" : `1px solid ${c}`, borderRadius: pal.radius, padding: "12px 16px", textAlign: "center", fontWeight: 600 })}>
          {t(p.label ?? "Button")}
        </div>
      );
    }
    case "input":
      return (
        <div style={R({ display: "grid", gap: 6 })}>
          {label(p.label)}
          <div style={{ background: pal.surface, border: `1px solid ${pal.border}`, borderRadius: pal.radius, padding: "10px 12px", color: pal.muted, minHeight: p.multiline ? 80 : 42 }}>
            {p.placeholder ?? (p.secure ? "••••••" : "")}
          </div>
        </div>
      );
    case "switch":
      return (
        <div style={R({ display: "flex", justifyContent: "space-between", alignItems: "center", color: pal.text })}>
          <span>{p.label}</span>
          <span style={{ width: 40, height: 22, borderRadius: 999, background: pal.border, position: "relative" }}>
            <span style={{ position: "absolute", left: 3, top: 3, width: 16, height: 16, borderRadius: 999, background: "#fff" }} />
          </span>
        </div>
      );
    case "select":
      return (
        <div style={R({ display: "grid", gap: 6 })}>
          {label(p.label)}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(Array.isArray(p.options) ? p.options : []).map((o: string, i: number) => (
              <span key={o} style={{ padding: "6px 12px", borderRadius: 999, border: `1px solid ${i === 0 ? pal.primary : pal.border}`, background: i === 0 ? pal.primary : pal.surface, color: i === 0 ? "#fff" : pal.text, fontSize: 13 }}>
                {o}
              </span>
            ))}
          </div>
        </div>
      );

    case "list": {
      const all = filterRows(rowsOf(ed.schema, node.source), p.where).slice().reverse();
      const limit = n(p.limit, 0);
      const shown = (limit > 0 ? all.slice(0, limit) : all).slice(0, 4);
      if (!node.item) return live ? <Zone target={{ kind: "item", list: path }} empty label="Drop a component to design each row" /> : null;
      const itemPath: Path = [...path, "item"];
      return (
        <div style={R({ display: "flex", flexDirection: "column", gap: n(p.gap, 10) })}>
          {(shown.length ? shown : [undefined]).map((r, i) =>
            i === 0 ? (
              <PNode key={i} node={node.item!} path={itemPath} ctx={{ ...ctx, item: r }} live={live} />
            ) : (
              <div key={i} className="b-static">
                <PNode node={node.item!} path={itemPath} ctx={{ ...ctx, item: r }} live={false} />
              </div>
            ),
          )}
          {!shown.length ? <div style={{ color: pal.muted, fontSize: 12 }}>{node.source ? "This data has no sample rows" : "Choose data in the inspector"}</div> : null}
        </div>
      );
    }
    case "card":
      return <Kids {...kid} style={R({ ...box, gap: n(p.gap, 8) })} />;
    case "table": {
      const cols: { field: string; label?: string }[] = Array.isArray(p.columns) ? p.columns : [];
      return (
        <div style={R({ ...box, padding: 0, overflowX: "auto" })}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, color: pal.text }}>
            <thead>
              <tr>{cols.map((c) => <th key={c.field} style={{ textAlign: "left", padding: 8, color: pal.muted, borderBottom: `1px solid ${pal.border}`, fontWeight: 500 }}>{c.label ?? c.field}</th>)}</tr>
            </thead>
            <tbody>
              {rowsOf(ed.schema, node.source).slice(0, 5).map((r) => (
                <tr key={r.id}>{cols.map((c) => <td key={c.field} style={{ padding: 8, borderBottom: `1px solid ${pal.border}` }}>{String(r[c.field] ?? "")}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case "form":
      return <Kids {...kid} style={R({ gap: n(p.gap, 12) })} />;

    case "statCard": {
      const value = formatNumber(aggregate(rows(), p.field, p.aggregate ?? "sum"), p.format);
      if (Array.isArray(p.gradient) && p.gradient.length >= 2) {
        return (
          <div style={R({ background: `linear-gradient(135deg, ${p.gradient[0]}, ${p.gradient[1]})`, borderRadius: pal.radius, padding: 16, color: "#fff", display: "grid", gap: 6 })}>
            <div style={{ fontSize: 13, opacity: 0.9 }}>{p.title}</div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{value}</div>
          </div>
        );
      }
      const accent = p.color ?? pal.primary;
      return (
        <div style={R({ ...box, padding: 14, display: "grid", gap: 4 })}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: pal.muted, fontSize: 13 }}>
            {p.icon ? <span style={{ color: accent, display: "inline-flex" }}><Ion name={p.icon} size={14} /></span> : <span style={{ width: 8, height: 8, borderRadius: 2, background: accent }} />}
            {p.title}
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, color: pal.text, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={value}>{value}</div>
          {p.caption ? <div style={{ fontSize: 12, color: pal.muted }}>{p.caption}</div> : null}
        </div>
      );
    }
    case "donutChart":
      return <ChartBox p={p} pal={pal} sx={sx}><Donut rows={rows()} p={p} pal={pal} /></ChartBox>;
    case "areaChart":
      return <ChartBox p={p} pal={pal} sx={sx}><Area rows={rowsOf(ed.schema, node.source)} p={p} pal={pal} /></ChartBox>;
    case "barChart":
      return <ChartBox p={p} pal={pal} sx={sx}><Bars rows={rows()} p={p} pal={pal} /></ChartBox>;

    case "loading":
      return <div style={R({ textAlign: "center", padding: 20, color: pal.primary })}><Icon name="loading" size={24} /></div>;
    case "emptyState":
      return (
        <div style={R({ textAlign: "center", padding: 20, color: pal.muted, display: "grid", justifyItems: "center", gap: 8 })}>
          <Icon name="empty" size={30} />
          <span>{p.text ?? "Nothing here yet"}</span>
        </div>
      );
    case "imagePicker":
      return (
        <div style={R({ border: `1px dashed ${pal.border}`, borderRadius: pal.radius, padding: 16, display: "grid", justifyItems: "center", gap: 6, color: pal.muted })}>
          <Icon name="imagePicker" size={26} />
          <span>{p.label ?? "Choose photo"}</span>
        </div>
      );
    case "scanQr":
      return <div style={R({ background: pal.primary, color: "#fff", borderRadius: pal.radius, padding: 12, textAlign: "center", fontWeight: 600 })}>{p.label ?? "Scan QR code"}</div>;
    case "voiceInput":
      return (
        <div style={R({ display: "flex", alignItems: "center", gap: 12, color: pal.muted })}>
          <span style={{ background: pal.primary, color: "#fff", borderRadius: 999, padding: 10, display: "inline-flex" }}>
            <Icon name="mic" size={18} />
          </span>
          {p.placeholder ?? "Tap to speak"}
        </div>
      );
  }
  return null;
}

function ChartBox({ p, pal, sx, children }: { p: Row; pal: Palette; sx: CSSProperties; children: ReactNode }) {
  return (
    <div style={{ background: pal.surface, borderRadius: pal.radius, border: `1px solid ${pal.border}`, padding: 16, display: "grid", gap: 10, ...sx }}>
      {p.title ? (
        <div>
          <div style={{ color: pal.text, fontWeight: 600 }}>{p.title}</div>
          {p.subtitle ? <div style={{ color: pal.muted, fontSize: 12 }}>{p.subtitle}</div> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

const Nothing = ({ pal }: { pal: Palette }) => <div style={{ color: pal.muted, fontSize: 13, textAlign: "center", padding: 20 }}>No sample data yet</div>;

function Donut({ rows, p, pal }: { rows: Row[]; p: Row; pal: Palette }) {
  const groups = groupBy(rows, p.labelField ?? "label", p.valueField ?? "value", p.aggregate ?? "sum").filter((g) => g.value > 0).sort((a, b) => b.value - a.value);
  const total = groups.reduce((s, g) => s + g.value, 0);
  if (!total) return <Nothing pal={pal} />;
  const r = 52;
  const c = 2 * Math.PI * r;
  let off = 0;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
      <svg width={130} height={130} viewBox="0 0 130 130" style={{ flexShrink: 0 }}>
        <g transform="rotate(-90 65 65)">
          {groups.map((g, i) => {
            const len = (g.value / total) * c;
            const el = <circle key={g.label} cx={65} cy={65} r={r} fill="none" stroke={pal.chart[i % pal.chart.length]} strokeWidth={18} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} />;
            off += len;
            return el;
          })}
        </g>
        <text x={65} y={60} textAnchor="middle" fontSize={10} fill={pal.muted}>{p.centerLabel ?? "Total"}</text>
        <text x={65} y={77} textAnchor="middle" fontSize={14} fontWeight={700} fill={pal.text}>{compact(total, p.format)}</text>
      </svg>
      <div style={{ display: "grid", gap: 4, flex: "1 1 120px", minWidth: 0 }}>
        {groups.map((g, i) => (
          <div key={g.label} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: pal.text }}>
            <span style={{ width: 8, height: 8, borderRadius: 4, background: pal.chart[i % pal.chart.length], flexShrink: 0 }} />
            <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.label}</span>
            <span style={{ color: pal.muted }}>{Math.round((g.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Area({ rows, p, pal }: { rows: Row[]; p: Row; pal: Palette }) {
  const pts = areaPoints(rows, p);
  if (pts.length < 2) return <Nothing pal={pal} />;
  const W = 300;
  const H = 120;
  const vals = pts.map((x) => x.value);
  const min = Math.min(0, ...vals);
  const max = Math.max(...vals) || 1;
  const x = (i: number) => (i / (pts.length - 1)) * W;
  const y = (v: number) => H - ((v - min) / (max - min || 1)) * (H - 8) - 4;
  const line = pts.map((pt, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(pt.value).toFixed(1)}`).join(" ");
  const color = p.color ?? pal.primary;
  return (
    <svg viewBox={`0 0 ${W} ${H + 16}`} width="100%">
      <path d={`${line} L${W},${H} L0,${H} Z`} fill={color} opacity={0.15} />
      <path d={line} fill="none" stroke={color} strokeWidth={2.5} />
      <text x={0} y={H + 14} fontSize={10} fill={pal.muted}>{pts[0].label.slice(5)}</text>
      <text x={W} y={H + 14} fontSize={10} fill={pal.muted} textAnchor="end">{pts[pts.length - 1].label.slice(5)}</text>
    </svg>
  );
}

function Bars({ rows, p, pal }: { rows: Row[]; p: Row; pal: Palette }) {
  const lf = p.labelField ?? "label";
  const vf = p.valueField ?? "value";
  const withLabel: Row[] = rows.map((r) => ({ ...r, __l: bucket(r[lf], p.dateBucket) }));
  const labels = [...new Set(withLabel.map((r) => r.__l))].sort();
  const series: string[] = p.seriesField ? [...new Set(withLabel.map((r) => String(r[p.seriesField])))].sort() : [""];
  if (!labels.length) return <Nothing pal={pal} />;
  const data = labels.map((l) => series.map((s) => aggregate(withLabel.filter((r) => r.__l === l && (!p.seriesField || String(r[p.seriesField]) === s)), vf, p.aggregate ?? "sum")));
  const max = Math.max(1, ...data.flat());
  const W = 300;
  const H = 120;
  const slot = W / labels.length;
  const bw = Math.min(22, (slot * 0.7) / series.length);
  return (
    <svg viewBox={`0 0 ${W} ${H + 16}`} width="100%">
      {data.map((vals, li) =>
        vals.map((v, si) => {
          const h = (v / max) * H;
          const x0 = li * slot + (slot - bw * series.length) / 2 + si * bw;
          const color = (p.seriesColors as Row | undefined)?.[series[si]] ?? pal.chart[si % pal.chart.length];
          return <rect key={`${li}-${si}`} x={x0} y={H - h} width={bw - 2} height={h} rx={3} fill={color} />;
        }),
      )}
      {labels.map((l, i) => (
        <text key={l} x={i * slot + slot / 2} y={H + 13} fontSize={9} fill={pal.muted} textAnchor="middle">{l.slice(0, 8)}</text>
      ))}
    </svg>
  );
}
