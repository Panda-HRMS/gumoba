"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { CATALOG, NODE_TYPES, entryOf, validateSchema, type AppSchema, type Node, type NodeType } from "@builder/schema";
import { sampleSource } from "./data";
import { DataPanel } from "./DataPanel";
import { ApiPanel } from "./flow/ApiPanel";
import { WorkflowEditor } from "./flow/WorkflowEditor";
import { useDragScroll } from "./usePan";
import { ProjectContext } from "./MediaInput";
import { PRESETS } from "./presets";
import { Icon, Ion, type IconName } from "./icons";
import { Inspector } from "./Inspector";
import { Layers } from "./Layers";
import { CATEGORY_LABEL, META } from "./meta";
import { newScreen, PagesPanel } from "./PagesPanel";
import { EdContext, MIME, paletteOf, PNode } from "./Preview";
import { CLIP_MIME, fromClip, mergeSources, pasteTarget, toClip } from "./clipboard";
import { getAt, moveSibling, place, removeAt, replaceAt, type Path, type Target } from "./tree";

type Props = { value: AppSchema; projectId?: string; tablet?: boolean; onSave(s: AppSchema): Promise<boolean> };
type Panel = "insert" | "layers" | "screens" | "data" | "api";
type Payload = { kind: "new"; type: NodeType } | { kind: "preset"; id: string } | { kind: "move"; path: Path };

const PANELS: { id: Panel; label: string; icon: IconName }[] = [
  { id: "insert", label: "Insert", icon: "insert" },
  { id: "layers", label: "Layers", icon: "layers" },
  { id: "screens", label: "Screens and app", icon: "pages" },
  { id: "data", label: "Data", icon: "database" },
  { id: "api", label: "API endpoints", icon: "api" },
];
const HISTORY = 80;
const DEVICES = { phone: { w: 390, h: 844 }, tablet: { w: 820, h: 1180 } };
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5];
const isStageBackground = (t: HTMLElement) => t.classList.contains("stage") || t.classList.contains("stage-inner");

// While a full-screen editor (workflow, endpoint) is open, the builder's own shortcuts stay off.
const isTyping = (t: EventTarget | null) =>
  Boolean(document.querySelector(".ov")) || (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

export function Builder({ value, projectId, tablet: tabletDefault = false, onSave }: Props) {
  const [draft, setDraft] = useState<AppSchema>(value);
  const [dirty, setDirty] = useState(false);
  const [screenIdx, setScreenIdx] = useState(0);
  const [selected, setSelected] = useState<Path | null>(null);
  const [panel, setPanel] = useState<Panel | null>("insert");
  const [drawerW, setDrawerW] = useState(272);
  const [resizing, setResizing] = useState(false);
  const [tablet, setTablet] = useState(tabletDefault);
  const [zoom, setZoom] = useState(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const panned = useDragScroll(stageRef, isStageBackground);
  // Ctrl or ⌘ + scroll steps the zoom, as in design tools. Needs a non-passive listener to stop the page zooming.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => {
        const i = ZOOMS.indexOf(z);
        return ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? 2 : i) + (e.deltaY < 0 ? 1 : -1)))];
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  const [dragging, setDragging] = useState(false);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [flow, setFlow] = useState<"press" | "check" | null>(null);
  // Insert groups start closed and remember what the user opened.
  const [openCats, setOpenCats] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("gumoba.insertOpen") ?? "[]");
      if (Array.isArray(saved)) setOpenCats(new Set(saved.filter((x) => typeof x === "string")));
    } catch {
      /* nothing saved */
    }
  }, []);
  const toggleCat = (cat: string) =>
    setOpenCats((cur) => {
      const next = new Set(cur);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      try {
        localStorage.setItem("gumoba.insertOpen", JSON.stringify([...next]));
      } catch {
        /* private mode */
      }
      return next;
    });
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const note = (text: string) => {
    setFlash(text);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 1800);
  };
  const past = useRef<AppSchema[]>([]);
  const future = useRef<AppSchema[]>([]);

  useEffect(() => {
    const w = Number(store.get("builder.drawer.w"));
    if (w >= 220 && w <= 480) setDrawerW(w);
    const p = store.get("builder.drawer.panel");
    if (p === "none") setPanel(null);
    else if (PANELS.some((x) => x.id === p)) setPanel(p as Panel);
  }, []);

  useEffect(() => {
    if (!dirty) setDraft(value);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const idx = Math.min(screenIdx, draft.screens.length - 1);
  const screen = draft.screens[idx];
  const root = screen.root;
  const selectedNode = selected ? getAt(root, selected) : undefined;
  const parentNode = selected && selected.length ? getAt(root, selected.slice(0, -1)) : undefined;
  // Saving needs a design that isn't broken; unfinished parts only have to be fixed before publishing.
  const check = useMemo(() => validateSchema(draft, { draft: true }), [draft]);
  const todo = check.ok ? check.warnings : check.issues;

  const commit = useCallback(
    (next: AppSchema) => {
      past.current = [...past.current.slice(-HISTORY), draft];
      future.current = [];
      setDraft(next);
      setDirty(true);
    },
    [draft],
  );

  const withRoot = (schema: AppSchema, r: Node): AppSchema => ({ ...schema, screens: schema.screens.map((s, i) => (i === idx ? { ...s, root: r } : s)) });

  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(draft);
    setDraft(prev);
    setDirty(true);
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(draft);
    setDraft(next);
    setDirty(true);
  };

  const apply = (payload: Payload, target: Target) => {
    let schema = draft;
    let node: Node;
    let from: Path | undefined;
    if (payload.kind === "new") {
      let source = schema.dataSources[0];
      if (entryOf(payload.type).needsSource && !source) {
        source = sampleSource();
        schema = { ...schema, dataSources: [...schema.dataSources, source] };
      }
      node = META[payload.type].make({ source });
    } else if (payload.kind === "preset") {
      const pre = PRESETS.find((x) => x.id === payload.id);
      if (!pre) return;
      node = pre.make(schema);
      const msg = pre.note?.(schema);
      if (msg) note(msg);
    } else {
      from = payload.path;
      const n = getAt(root, from);
      if (!n) return;
      node = n;
    }
    const r = place(root, target, node, from);
    if (!r) return;
    commit(withRoot(schema, r.root));
    // After a ready-made block, clear the selection so the next component goes below it, not into it.
    setSelected(payload.kind === "preset" ? null : r.path);
  };

  const drop = (e: DragEvent, target: Target) => {
    setDragging(false);
    const raw = e.dataTransfer.getData(MIME);
    if (raw) apply(JSON.parse(raw) as Payload, target);
  };

  const addByClick = (type: NodeType | { preset: string }) => {
    const sel = selected ? getAt(root, selected) : undefined;
    let target: Target = { kind: "insert", parent: [], index: root.children?.length ?? 0 };
    if (sel && selected) {
      const last = selected[selected.length - 1];
      // A ready-made block is a whole section: put it after the selected component, never inside it.
      if (typeof type !== "string") {
        if (typeof last === "number") target = { kind: "insert", parent: selected.slice(0, -1), index: last + 1 };
      } else if (sel.type === "list" && !sel.item) target = { kind: "item", list: selected };
      else if (entryOf(sel.type).container) target = { kind: "insert", parent: selected, index: sel.children?.length ?? 0 };
      else if (typeof last === "number") target = { kind: "insert", parent: selected.slice(0, -1), index: last + 1 };
    }
    apply(typeof type === "string" ? { kind: "new", type } : { kind: "preset", id: type.preset }, target);
  };

  const removeSelected = () => {
    if (!selected?.length) return;
    commit(withRoot(draft, removeAt(root, selected)));
    setSelected(selected.length > 1 && typeof selected[selected.length - 1] === "number" ? selected.slice(0, -1) : null);
  };

  const isContainer = (n: Node) => Boolean(entryOf(n.type).container);
  const nameOf = (n: Node) => CATALOG[n.type]?.label ?? n.type;

  const pasteNode = (text: string) => {
    const clip = fromClip(text);
    if (!clip) return false;
    const merged = mergeSources(draft, clip.dataSources);
    const r = place(root, pasteTarget(root, selected, isContainer), structuredClone(clip.node));
    if (!r) return false;
    commit(withRoot(merged.schema, r.root));
    setSelected(r.path);
    note(`Pasted ${nameOf(clip.node)}${merged.added.length ? `, added data: ${merged.added.join(", ")}` : ""}`);
    return true;
  };

  const duplicateSelected = () => {
    if (!selected?.length) return;
    const last = selected[selected.length - 1];
    const n = getAt(root, selected);
    if (typeof last !== "number" || !n) return;
    const r = place(root, { kind: "insert", parent: selected.slice(0, -1), index: last + 1 }, structuredClone(n));
    if (r) {
      commit(withRoot(draft, r.root));
      setSelected(r.path);
      note(`Duplicated ${nameOf(n)}`);
    }
  };

  // The copy and paste events work on plain http too, unlike navigator.clipboard.
  useEffect(() => {
    const onCopy = (e: ClipboardEvent, cut: boolean) => {
      if (isTyping(e.target) || !selected) return;
      const n = getAt(root, selected);
      if (!n || !e.clipboardData) return;
      if (cut && !selected.length) return;
      const json = JSON.stringify(toClip(draft, n), null, 2);
      e.clipboardData.setData("text/plain", json);
      e.clipboardData.setData(CLIP_MIME, json);
      e.preventDefault();
      if (cut) {
        removeSelected();
        note(`Cut ${nameOf(n)}`);
      } else note(`Copied ${nameOf(n)}. Press Ctrl+V to paste.`);
    };
    const copy = (e: ClipboardEvent) => onCopy(e, false);
    const cut = (e: ClipboardEvent) => onCopy(e, true);
    const paste = (e: ClipboardEvent) => {
      if (isTyping(e.target) || !e.clipboardData) return;
      const text = e.clipboardData.getData(CLIP_MIME) || e.clipboardData.getData("text/plain");
      if (pasteNode(text)) e.preventDefault();
      else if (text.trim().startsWith("{")) note("That isn't a Gumoba component.");
    };
    window.addEventListener("copy", copy);
    window.addEventListener("cut", cut);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("copy", copy);
      window.removeEventListener("cut", cut);
      window.removeEventListener("paste", paste);
    };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && k === "y") {
        e.preventDefault();
        redo();
      } else if (mod && k === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (mod && k === "s") {
        e.preventDefault();
        if (check.ok && dirty) save();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selected?.length) {
        e.preventDefault();
        removeSelected();
      } else if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!resizing) return;
    const move = (e: MouseEvent) => {
      const w = Math.min(480, Math.max(220, e.clientX - (document.querySelector(".bld")?.getBoundingClientRect().left ?? 0) - 44));
      setDrawerW(w);
    };
    const up = () => {
      setResizing(false);
      store.set("builder.drawer.w", String(drawerW));
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, [resizing, drawerW]);

  const save = async () => {
    setSaving(true);
    const ok = await onSave(draft);
    setSaving(false);
    if (ok) setDirty(false);
  };

  const togglePanel = (p: Panel) => {
    const next = panel === p ? null : p;
    setPanel(next);
    store.set("builder.drawer.panel", next ?? "none");
  };

  const goScreen = (i: number) => {
    setScreenIdx(i);
    setSelected(null);
  };

  const pal = paletteOf(draft);
  const tabs = draft.app.navigation?.type === "tabs" ? draft.app.navigation.tabs ?? [] : [];
  const inTabs = tabs.includes(screen.id);
  const device = tablet ? DEVICES.tablet : DEVICES.phone;
  const q = query.trim().toLowerCase();
  const presets = PRESETS.filter((pr) => !q || `${pr.label} ${pr.desc}`.toLowerCase().includes(q));
  const byCat = NODE_TYPES.filter((t) => !q || `${CATALOG[t].label} ${META[t].desc} ${t}`.toLowerCase().includes(q)).reduce<Record<string, NodeType[]>>((acc, t) => {
    (acc[CATALOG[t].category] ??= []).push(t);
    return acc;
  }, {});

  return (
    <ProjectContext.Provider value={projectId ?? null}>
    <EdContext.Provider value={{ schema: draft, pal, tablet, selected, select: setSelected, dragging, setDragging, drop }}>
      <div className="bld" style={{ gridTemplateColumns: panel ? `44px ${drawerW}px minmax(0, 1fr) 296px` : "44px minmax(0, 1fr) 296px" }}>
        <nav className="rail" aria-label="Builder panels">
          {PANELS.map((p) => (
            <button key={p.id} className={panel === p.id ? "active" : ""} title={p.label} aria-label={p.label} aria-pressed={panel === p.id} onClick={() => togglePanel(p.id)}>
              <Icon name={p.icon} size={18} />
            </button>
          ))}
        </nav>

        <aside className="drawer" style={{ display: panel ? "flex" : "none" }}>
          <div className="drawer-head">
            <b>{PANELS.find((p) => p.id === panel)?.label}</b>
            <button className="quiet icon" title="Close panel" aria-label="Close panel" onClick={() => panel && togglePanel(panel)}>
              <Icon name="close" size={15} />
            </button>
          </div>
          <div className="drawer-body">
            {panel === "insert" ? (
              <>
                <div className="search">
                  <Icon name="search" size={15} />
                  <input placeholder="Find a component" aria-label="Find a component" value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
                <div className="ins-tools">
                  <span className="small muted">{q ? "Matching components" : "Open a group to see its components"}</span>
                  {!q && openCats.size ? (
                    <button
                      className="quiet"
                      onClick={() => {
                        setOpenCats(new Set());
                        try {
                          localStorage.setItem("gumoba.insertOpen", "[]");
                        } catch {
                          /* private mode */
                        }
                      }}
                    >
                      Close all
                    </button>
                  ) : null}
                </div>
                {[["ready", presets] as const, ...Object.entries(byCat)].map(([cat, items]) => {
                  if (!items.length) return null;
                  const open = Boolean(q) || openCats.has(cat);
                  return (
                    <div key={cat} className={`ins-group${open ? " open" : ""}`}>
                      <button className="ins-head" aria-expanded={open} onClick={() => toggleCat(cat)} disabled={Boolean(q)}>
                        <Icon name="chevron" size={14} />
                        <span>{cat === "ready" ? "Ready-made" : CATEGORY_LABEL[cat] ?? cat}</span>
                        <span className="small muted">{items.length}</span>
                      </button>
                      {open ? (
                        <div className="palette">
                          {cat === "ready"
                            ? presets.map((pr) => (
                                <button
                                  key={pr.id}
                                  className="pal-item"
                                  draggable
                                  title={`${pr.desc}. Drag onto the screen, or click to add below the selection.`}
                                  onDragStart={(e) => {
                                    e.dataTransfer.setData(MIME, JSON.stringify({ kind: "preset", id: pr.id } satisfies Payload));
                                    e.dataTransfer.effectAllowed = "copy";
                                    setDragging(true);
                                  }}
                                  onDragEnd={() => setDragging(false)}
                                  onClick={() => addByClick({ preset: pr.id })}
                                >
                                  <Icon name={pr.icon} size={18} />
                                  <b>{pr.label}</b>
                                </button>
                              ))
                            : (items as NodeType[]).map((t) => (
                                <button
                                  key={t}
                                  className="pal-item"
                                  draggable
                                  title={`${META[t].desc}. Drag onto the screen, or click to add below the selection.`}
                                  onDragStart={(e) => {
                                    e.dataTransfer.setData(MIME, JSON.stringify({ kind: "new", type: t } satisfies Payload));
                                    e.dataTransfer.effectAllowed = "copy";
                                    setDragging(true);
                                  }}
                                  onDragEnd={() => setDragging(false)}
                                  onClick={() => addByClick(t)}
                                >
                                  <Icon name={META[t].icon} size={18} />
                                  <b>{CATALOG[t].label}</b>
                                </button>
                              ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {!Object.keys(byCat).length && !presets.length ? <p className="small muted">No component matches “{query}”.</p> : null}
              </>
            ) : null}
            {panel === "layers" ? <Layers root={root} selected={selected} onSelect={setSelected} /> : null}
            {panel === "screens" ? <PagesPanel schema={draft} screenIdx={idx} onChange={commit} onScreen={goScreen} /> : null}
            {panel === "data" ? <DataPanel schema={draft} onChange={commit} /> : null}
            {panel === "api" ? <ApiPanel schema={draft} onChange={commit} /> : null}
          </div>
          <div className={`resizer${resizing ? " on" : ""}`} onMouseDown={() => setResizing(true)} role="separator" aria-orientation="vertical" aria-label="Resize panel" />
        </aside>

        <section className="stage-wrap">
          {flash ? <div className="bld-flash" role="status">{flash}</div> : null}
          <div className="toolbar">
            <div className="screens" role="tablist" aria-label="Screens">
              {draft.screens.map((s, i) => (
                <button key={s.id} role="tab" aria-selected={i === idx} className={i === idx ? "active" : ""} onClick={() => goScreen(i)}>
                  {s.title}
                </button>
              ))}
              <button
                title="Add screen"
                aria-label="Add screen"
                onClick={() => {
                  commit({ ...draft, screens: [...draft.screens, newScreen(draft)] });
                  goScreen(draft.screens.length);
                }}
              >
                <Icon name="plus" size={15} />
              </button>
            </div>
            <span style={{ flex: 1 }} />
            <button className="quiet icon" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!past.current.length} onClick={undo}><Icon name="undo" size={16} /></button>
            <button className="quiet icon" title="Redo (Ctrl+Y)" aria-label="Redo" disabled={!future.current.length} onClick={redo}><Icon name="redo" size={16} /></button>
            <span className="tool-sep" />
            <div className="seg">
              <button className={!tablet ? "on" : ""} title="Phone" aria-label="Phone" onClick={() => setTablet(false)}><Icon name="phone" size={15} /></button>
              <button className={tablet ? "on" : ""} title="Tablet" aria-label="Tablet" onClick={() => setTablet(true)}><Icon name="tablet" size={15} /></button>
            </div>
            <select value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" style={{ width: 74 }}>
              {ZOOMS.map((z) => <option key={z} value={z}>{z * 100}%</option>)}
            </select>
            <span className="tool-sep" />
            <details className="status">
              <summary>
                {!check.ok ? (
                  <span className="bad" style={{ display: "inline-flex", gap: 5, alignItems: "center" }}><Icon name="alert" size={14} /> {check.issues.length} to fix</span>
                ) : todo.length ? (
                  <span className="warnc" style={{ display: "inline-flex", gap: 5, alignItems: "center" }} title="You can save. Finish these before publishing.">
                    <Icon name="alert" size={14} /> {todo.length} to finish{dirty ? " · unsaved" : ""}
                  </span>
                ) : (
                  <><Icon name="check" size={14} /> {dirty ? "Unsaved changes" : "Saved"}</>
                )}
              </summary>
              {todo.length ? (
                <div className="issues">
                  {check.ok ? <div className="small muted">You can save now. Finish these before publishing or building:</div> : null}
                  {todo.slice(0, 12).map((i) => (
                    <div key={`${i.path}${i.message}`}>{i.message} <code>{i.path}</code></div>
                  ))}
                </div>
              ) : null}
            </details>
            <button disabled={!check.ok || saving || !dirty} onClick={save} title="Save (Ctrl+S)">{saving ? "Saving…" : "Save"}</button>
          </div>

          <div
            className="stage"
            ref={stageRef}
            title="Drag the background, or hold Space and drag, to move around. Ctrl + scroll zooms."
            onClick={() => (panned.current ? undefined : setSelected(null))}
          >
            <div className="stage-inner">
              <div className={`device${tablet ? " tablet" : ""}`} style={{ width: device.w, transform: `scale(${zoom})`, marginBottom: (zoom - 1) * device.h }}>
                <div className="device-label">
                  <span>{tablet ? "Tablet" : "Phone"}</span>
                  <span>{device.w} × {device.h}</span>
                </div>
                <div className="device-frame">
                  <div className="screen" style={{ height: device.h, background: pal.bg, color: pal.text }}>
                    <div className="screen-status" style={{ background: pal.surface, color: pal.text }}>
                      <span>9:41</span>
                      <span aria-hidden>▂▄▆ ▮</span>
                    </div>
                    <div className="screen-head" style={{ background: pal.surface, borderColor: pal.border, color: pal.text }}>
                      {!inTabs && screen.id !== draft.app.initialScreen ? <Icon name="back" size={18} /> : null}
                      {screen.title}
                    </div>
                    <div className="screen-body">
                      <PNode node={root} path={[]} ctx={{ params: {} }} live />
                    </div>
                    {tabs.length ? (
                      <div className="screen-tabs" style={{ background: pal.surface, borderColor: pal.border }}>
                        {(() => {
                          const center = draft.app.navigation?.centerButton;
                          const buttons = tabs.map((id) => {
                            const s = draft.screens.find((x) => x.id === id);
                            if (!s) return null;
                            const i = draft.screens.indexOf(s);
                            return (
                              <button
                                key={id}
                                style={{ color: i === idx ? pal.primary : pal.muted }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  goScreen(i);
                                }}
                              >
                                <Ion name={s.icon ?? "ellipse-outline"} size={22} />
                                {s.title}
                              </button>
                            );
                          });
                          if (!center) return buttons;
                          const half = Math.ceil(buttons.length / 2);
                          return [
                            ...buttons.slice(0, half),
                            <span key="__center" className="tab-fab-slot">
                              <span className="tab-fab" style={{ background: pal.primary, borderColor: pal.surface }} title={center.label ?? "Center button"}>
                                <Ion name={center.icon} size={28} color="#fff" />
                              </span>
                            </span>,
                            ...buttons.slice(half),
                          ];
                        })()}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <aside className="inspector" aria-label="Inspector">
          {selectedNode && selected ? (
            <Inspector
              schema={draft}
              node={selectedNode}
              parent={parentNode}
              isRoot={selected.length === 0}
              onChange={(n) => commit(withRoot(draft, replaceAt(root, selected, n)))}
              onRemove={removeSelected}
              onMove={(d) => {
                const r = moveSibling(root, selected, d);
                if (r) {
                  commit(withRoot(draft, r.root));
                  setSelected(r.path);
                }
              }}
              onDuplicate={duplicateSelected}
              onParent={() => setSelected(selected.slice(0, -1))}
              onOpenFlow={setFlow}
            />
          ) : (
            <div className="insp-empty">
              <b style={{ color: "var(--ink)" }}>Nothing selected</b>
              <span>Click a component on the screen to change its content, size and spacing.</span>
              <span>Press Esc to clear the selection, Delete to remove it.</span>
            </div>
          )}
        </aside>
      </div>
      {flow && selectedNode && selected ? (
        <WorkflowEditor
          schema={draft}
          root={root}
          node={selectedNode}
          mode={flow}
          value={flow === "press" ? selectedNode.workflow : selectedNode.onCheck}
          onChange={(wf) => {
            const key = flow === "press" ? "workflow" : "onCheck";
            const next = { ...selectedNode, [key]: wf } as Node;
            if (!wf) delete (next as Record<string, unknown>)[key];
            commit(withRoot(draft, replaceAt(root, selected, next)));
          }}
          onClose={() => setFlow(null)}
          onChangeApi={(api) => commit({ ...draft, api })}
        />
      ) : null}
    </EdContext.Provider>
    </ProjectContext.Provider>
  );
}
