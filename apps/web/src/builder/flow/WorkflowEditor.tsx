"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import {
  STEP_LABEL,
  flatten,
  runWorkflow,
  savedNames,
  type ApiLibrary,
  type AppSchema,
  type Host,
  type LogEntry,
  type Node,
  type Outcome,
  type Rule,
  type Step,
  type StepKind,
  type Workflow,
} from "@builder/schema";
import { Icon } from "../icons";
import { MethodTag } from "./ApiPanel";
import { EndpointEditor, pathParams } from "./EndpointEditor";
import { checkNames, formFields, mapSteps, pickGroups, prettyRef } from "./fields";
import { httpViaServer } from "./http";
import { JsonView } from "./JsonView";
import { find, insert, make, move, reId, remove, slotOf, templates, update, warnings, type Slot } from "./steps";
import { useSpaceHeld } from "../usePan";
import { KeyValues, PickContext, ValueInput } from "./ValueInput";

type Mode = "press" | "check";
type Props = {
  schema: AppSchema;
  root: Node;
  node: Node;
  mode: Mode;
  value?: Workflow;
  /** Called with the finished workflow when the user saves, or undefined to remove it. */
  onChange(wf: Workflow | undefined): void;
  onClose(): void;
  /** Saves changes to the app's API endpoints, made without leaving the workflow. */
  onChangeApi(lib: ApiLibrary): void;
};
type Drag = { kind: "new"; step: StepKind; endpoint?: string } | { kind: "move"; id: string };

const MIME = "application/x-gumoba-step";
type Cat = "check" | "logic" | "show" | "data";
const CAT: Record<StepKind, Cat> = {
  validate: "check",
  confirm: "check",
  callApi: "data",
  record: "data",
  if: "logic",
  setValue: "logic",
  forEach: "logic",
  wait: "logic",
  stop: "logic",
  action: "show",
  message: "show",
  navigate: "show",
  goBack: "show",
  clearForm: "show",
  refresh: "show",
};
const PALETTE: { title: string; hint: string; kinds: StepKind[] }[] = [
  { title: "Check", hint: "Stop early when something is wrong", kinds: ["validate", "confirm"] },
  { title: "Logic", hint: "Decide, calculate and repeat", kinds: ["if", "setValue", "forEach", "wait", "stop"] },
  { title: "Show", hint: "What the user sees next", kinds: ["message", "navigate", "goBack", "clearForm", "refresh", "action"] },
];
const PALETTE_LABEL: Partial<Record<StepKind, string>> = {
  message: "Success / failure / toast",
  setValue: "Set or calculate a value",
  stop: "Stop here",
  record: "Save data in the app",
  callApi: "Call any endpoint",
};
const OPS: { value: string; label: string; needs?: boolean }[] = [
  { value: "success", label: "succeeded" },
  { value: "failed", label: "failed" },
  { value: "equals", label: "equals", needs: true },
  { value: "notEquals", label: "is not", needs: true },
  { value: "contains", label: "contains", needs: true },
  { value: "empty", label: "is empty" },
  { value: "notEmpty", label: "is not empty" },
  { value: "greater", label: "is more than", needs: true },
  { value: "less", label: "is less than", needs: true },
];

type View = { x: number; y: number; z: number };
const Z_MIN = 0.3;
const Z_MAX = 1.6;
const isCanvasBackground = (t: HTMLElement) => !t.closest(".wf-block, .wf-drop, .wf-start, .wf-tag, .wf-gallery, .wf-zoom, button, input, select, a");

export function WorkflowEditor({ schema, root, node, mode, value, onChange, onClose, onChangeApi }: Props) {
  const initial = useMemo<Workflow>(() => value ?? { steps: [] }, [value]);
  const [wf, setWf] = useState<Workflow>(initial);
  const past = useRef<Workflow[]>([]);
  const future = useRef<Workflow[]>([]);
  const steps = wf.steps;
  const [selected, setSelected] = useState<string | null>(steps[0]?.id ?? null);
  const [view, setView] = useState<"canvas" | "list">("canvas");
  const [side, setSide] = useState<"block" | "run">("block");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [gallery, setGallery] = useState(!steps.length);
  const [ep, setEp] = useState<number | null>(null);

  const fields = formFields(root).map((f) => f.name);
  const saved = useMemo(() => [...new Set([...checkNames(root), ...savedNames(steps)])], [root, steps]);
  const groups = useMemo(() => pickGroups(schema, root, steps), [schema, root, steps]);
  const sel = selected ? find(steps, selected) : undefined;
  const lib = schema.api;
  const sources = schema.dataSources.map((d) => d.id);
  const title = mode === "check" ? `When “${node.props?.label ?? node.props?.name ?? "field"}” is filled or scanned` : `When “${node.props?.label ?? "Button"}” is tapped`;
  const warn = useMemo(
    () => warnings(steps, { lib, sources, screens: schema.screens.map((x) => x.id), fields, savedOutside: checkNames(root) }),
    [steps, lib, sources, schema.screens, fields, root],
  );
  const dirty = JSON.stringify(wf) !== JSON.stringify(initial);

  /** Every change goes through here, so Ctrl+Z can take it back. */
  const commit = (next: Workflow) => {
    past.current.push(wf);
    if (past.current.length > 100) past.current.shift();
    future.current = [];
    setWf(next);
  };
  const setSteps = (next: Step[]) => commit({ ...wf, steps: next });
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(wf);
    setWf(prev);
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(wf);
    setWf(next);
  };
  const ctx = { schema, fields, saved };

  const close = () => {
    if (dirty && !window.confirm("Close without saving? Your changes to this workflow will be lost.")) return;
    onClose();
  };
  const save = () => {
    onChange(wf.steps.length || wf.loading ? wf : undefined);
    onClose();
  };

  // Esc closes, Ctrl+Z / Ctrl+Shift+Z undo and redo, Ctrl+S saves. The endpoint editor on top handles its own keys.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (ep !== null) return;
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === "Escape" && !typing) close();
      else if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      } else if (mod && e.key.toLowerCase() === "z" && !typing) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === "y" && !typing) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const newBlock = (d: Extract<Drag, { kind: "new" }>) => {
    const s = make(d.step, ctx);
    return s.kind === "callApi" && d.endpoint ? { ...s, endpoint: d.endpoint, saveAs: suggestName(d.endpoint, saved) } : s;
  };

  const dropAt = (slot: Slot, d: Drag | null) => {
    setOver(null);
    setDrag(null);
    if (!d) return;
    if (d.kind === "new") {
      const s = newBlock(d);
      setSteps(insert(steps, slot, s));
      setSelected(s.id);
      setSide("block");
      setGallery(false);
    } else setSteps(move(steps, d.id, slot));
  };

  const addByClick = (d: Extract<Drag, { kind: "new" }>) => {
    const s = newBlock(d);
    const at = selected ? slotOf(steps, selected) : undefined;
    setSteps(insert(steps, at ? { ...at, index: at.index + 1 } : { parent: null, branch: "steps", index: steps.length }, s));
    setSelected(s.id);
    setSide("block");
    setGallery(false);
  };

  const readDrag = (e: DragEvent): Drag | null => {
    try {
      return drag ?? (JSON.parse(e.dataTransfer.getData(MIME)) as Drag);
    } catch {
      return null;
    }
  };

  const newEndpoint = () => {
    const cur = lib ?? { endpoints: [] };
    let n = cur.endpoints.length + 1;
    while (cur.endpoints.some((e) => e.id === `endpoint${n}`)) n++;
    onChangeApi({ ...cur, endpoints: [...cur.endpoints, { id: `endpoint${n}`, method: mode === "check" ? "GET" : "POST", path: "/" }] });
    setEp(cur.endpoints.length);
  };

  // ---------- pan and zoom, like a design tool ----------
  const canvasRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [cam, setCam] = useState<View>({ x: 0, y: 24, z: 1 });
  const camRef = useRef(cam);
  camRef.current = cam;
  const space = useSpaceHeld();
  const panned = useRef(false);

  const fit = (onlyCenter = false) => {
    const c = canvasRef.current;
    const st = stageRef.current;
    if (!c || !st) return;
    const z = onlyCenter ? camRef.current.z : Math.min(1, Math.max(Z_MIN, Math.min((c.clientWidth - 64) / st.offsetWidth, (c.clientHeight - 64) / st.offsetHeight)));
    setCam({ z, x: (c.clientWidth - st.offsetWidth * z) / 2, y: 24 });
  };
  const zoomAt = (factor: number, px?: number, py?: number) => {
    const c = canvasRef.current;
    if (!c) return;
    const cx = px ?? c.clientWidth / 2;
    const cy = py ?? c.clientHeight / 2;
    setCam((v) => {
      const z = Math.min(Z_MAX, Math.max(Z_MIN, v.z * factor));
      // Keep the point under the cursor where it is.
      return { z, x: cx - ((cx - v.x) * z) / v.z, y: cy - ((cy - v.y) * z) / v.z };
    });
  };

  useLayoutEffect(() => {
    if (view === "canvas") fit(true);
    // Only when the canvas opens; later the user moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || view !== "canvas") return;
    let start: { x: number; y: number; cx: number; cy: number; id: number } | null = null;
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!(e.button === 1 || (e.button === 0 && (space.current || isCanvasBackground(t))))) return;
      start = { x: e.clientX, y: e.clientY, cx: camRef.current.x, cy: camRef.current.y, id: e.pointerId };
      panned.current = false;
      if (e.button === 1 || space.current) e.preventDefault();
    };
    const moveP = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!panned.current && Math.hypot(dx, dy) < 4) return;
      if (!panned.current) {
        panned.current = true;
        c.setPointerCapture(e.pointerId);
        c.classList.add("panning");
      }
      setCam((v) => ({ ...v, x: start!.cx + dx, y: start!.cy + dy }));
    };
    const up = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      start = null;
      c.classList.remove("panning");
      if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
      setTimeout(() => (panned.current = false), 0);
    };
    // Scroll moves the view; Ctrl or ⌘ + scroll (and a trackpad pinch) zooms around the cursor.
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), e.clientX - r.left, e.clientY - r.top);
      else setCam((v) => ({ ...v, x: v.x - (e.shiftKey ? e.deltaY : e.deltaX), y: v.y - (e.shiftKey ? 0 : e.deltaY) }));
    };
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", moveP);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("wheel", wheel, { passive: false });
    return () => {
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", moveP);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
      c.removeEventListener("wheel", wheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const zone = (slot: Slot, empty?: string) => {
    const key = `${slot.parent}:${slot.branch}:${slot.index}`;
    return (
      <div
        className={`wf-drop${drag ? " live" : ""}${over === key ? " over" : ""}${empty ? " empty" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (over !== key) setOver(key);
        }}
        onDragLeave={() => over === key && setOver(null)}
        onDrop={(e) => {
          e.preventDefault();
          dropAt(slot, readDrag(e));
        }}
      >
        {over === key ? "Drop here" : empty ?? null}
      </div>
    );
  };

  const block = (s: Step) => (
    <div
      className={`wf-block c-${CAT[s.kind]}${selected === s.id ? " sel" : ""}${warn.has(s.id) ? " warn" : ""}`}
      draggable
      onDragStart={(e) => {
        e.stopPropagation();
        const d: Drag = { kind: "move", id: s.id };
        e.dataTransfer.setData(MIME, JSON.stringify(d));
        e.dataTransfer.effectAllowed = "move";
        setDrag(d);
      }}
      onDragEnd={() => {
        setDrag(null);
        setOver(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        setSelected(s.id);
        setSide("block");
      }}
      role="button"
      tabIndex={0}
      aria-pressed={selected === s.id}
      onKeyDown={(e) => {
        if (e.key === "Enter") setSelected(s.id);
        if ((e.key === "Delete" || e.key === "Backspace") && e.target === e.currentTarget) {
          setSteps(remove(steps, s.id));
          setSelected(null);
        }
      }}
    >
      <div className="wf-kind">
        {STEP_LABEL[s.kind]}
        {s.kind === "callApi" ? <MethodTag method={lib?.endpoints.find((x) => x.id === s.endpoint)?.method ?? "?"} /> : null}
      </div>
      <Summary s={s} schema={schema} />
      {warn.has(s.id) ? <div className="wf-warn">{warn.get(s.id)}</div> : null}
      <button
        className="wf-x"
        title="Remove block"
        aria-label={`Remove ${STEP_LABEL[s.kind]}`}
        onClick={(e) => {
          e.stopPropagation();
          setSteps(remove(steps, s.id));
          if (selected === s.id) setSelected(null);
        }}
      >
        <Icon name="close" size={13} />
      </button>
    </div>
  );

  const list = (items: Step[], parent: string | null, branch: Slot["branch"], emptyText = "Drag a block here"): ReactNode => (
    <div className="wf-list">
      {items.map((s, i) => (
        <Fragment key={s.id}>
          {i === 0 ? null : <div className="wf-line" />}
          {zone({ parent, branch, index: i })}
          <div className="wf-line" />
          {block(s)}
          {s.kind === "if" ? (
            <>
              <div className="wf-line" />
              <div className="wf-branches">
                <div className="wf-col">
                  <span className="wf-tag yes">Yes</span>
                  <div className="wf-line" />
                  {list(s.then, s.id, "then")}
                </div>
                <div className="wf-col">
                  <span className="wf-tag no">No</span>
                  <div className="wf-line" />
                  {list(s.else, s.id, "else")}
                </div>
              </div>
            </>
          ) : null}
          {s.kind === "forEach" ? (
            <div className="wf-loop">
              <span className="wf-tag loop">For each {s.as}</span>
              {list(s.steps, s.id, "steps")}
            </div>
          ) : null}
        </Fragment>
      ))}
      {items.length ? <div className="wf-line" /> : null}
      {zone({ parent, branch, index: items.length }, items.length ? "+ drop a block" : emptyText)}
    </div>
  );

  const outline = (items: Step[], depth: number, parent: string | null, branch: Slot["branch"]): ReactNode =>
    items.map((s, i) => (
      <Fragment key={s.id}>
        <div className={`wf-row c-${CAT[s.kind]}${selected === s.id ? " sel" : ""}`} style={{ paddingLeft: 10 + depth * 22 }} onClick={() => setSelected(s.id)}>
          <span className="wf-row-kind">{STEP_LABEL[s.kind]}</span>
          <span className="wf-row-sum"><Summary s={s} schema={schema} inline /></span>
          {warn.has(s.id) ? <span className="wf-row-warn" title={warn.get(s.id)}>!</span> : null}
          <span style={{ flex: 1 }} />
          <button className="quiet icon" aria-label="Move up" disabled={i === 0} onClick={(e) => (e.stopPropagation(), setSteps(move(steps, s.id, { parent, branch, index: i - 1 })))}><Icon name="up" size={14} /></button>
          <button className="quiet icon" aria-label="Move down" disabled={i === items.length - 1} onClick={(e) => (e.stopPropagation(), setSteps(move(steps, s.id, { parent, branch, index: i + 2 })))}><Icon name="down" size={14} /></button>
          <button className="quiet icon" aria-label="Remove" onClick={(e) => (e.stopPropagation(), setSteps(remove(steps, s.id)))}><Icon name="close" size={14} /></button>
        </div>
        {s.kind === "if" ? (
          <>
            <div className="wf-row-branch yes" style={{ paddingLeft: 10 + (depth + 1) * 22 }}>Yes</div>
            {outline(s.then, depth + 2, s.id, "then")}
            <div className="wf-row-branch no" style={{ paddingLeft: 10 + (depth + 1) * 22 }}>No</div>
            {outline(s.else, depth + 2, s.id, "else")}
          </>
        ) : null}
        {s.kind === "forEach" ? outline(s.steps, depth + 1, s.id, "steps") : null}
      </Fragment>
    ));

  const palItem = (d: Extract<Drag, { kind: "new" }>, label: ReactNode, key: string, cat: Cat) => (
    <button
      key={key}
      className={`wf-pal-item c-${cat}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(MIME, JSON.stringify(d));
        e.dataTransfer.effectAllowed = "copy";
        setDrag(d);
      }}
      onDragEnd={() => {
        setDrag(null);
        setOver(null);
      }}
      onClick={() => addByClick(d)}
    >
      <span className="dot" />
      {label}
    </button>
  );

  const tpls = templates(mode, { lib, fields, sources, firstScreen: schema.screens[0].id, field: typeof node.props?.name === "string" ? node.props.name : undefined });
  const fixes = warn.size;

  return (
    <PickContext.Provider value={groups}>
      <div className="ov" role="dialog" aria-modal="true" aria-label="Workflow">
        <header className="ov-head">
          <button className="quiet icon" onClick={close} title="Close (Esc)" aria-label="Close the workflow"><Icon name="close" size={18} /></button>
          <b>Workflow</b>
          <span className="muted">/</span>
          <span>{title}</span>
          {dirty ? <span className="pill-unsaved">Unsaved</span> : null}
          <span style={{ flex: 1 }} />
          <button className="quiet icon" onClick={undo} disabled={!past.current.length} title="Undo (Ctrl+Z)" aria-label="Undo"><Icon name="undo" size={16} /></button>
          <button className="quiet icon" onClick={redo} disabled={!future.current.length} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><Icon name="redo" size={16} /></button>
          <div className="seg">
            <button className={view === "canvas" ? "on" : ""} onClick={() => setView("canvas")}>Blocks</button>
            <button className={view === "list" ? "on" : ""} onClick={() => setView("list")}>List</button>
          </div>
          <button className="ghost" onClick={() => setSide("run")}><Icon name="play" size={14} /> Test run</button>
          <button className="ghost" onClick={close}>Cancel</button>
          <button className="solid" onClick={save} title="Save (Ctrl+S)">{fixes ? `Save (${fixes} to fix)` : "Save"}</button>
        </header>

        <div className="ov-body wf">
          <aside className="wf-pal" aria-label="Blocks">
            <div className="small muted">Drag a block onto the flow, or click it to add it after the selected block.</div>

            <div className="grid" style={{ gap: 6 }}>
              <div className="group-title">Your API</div>
              <div className="small muted">Your own server: send, get, change or delete data</div>
              {(lib?.endpoints ?? []).map((e) =>
                palItem({ kind: "new", step: "callApi", endpoint: e.id }, <><MethodTag method={e.method} /> {e.id}</>, `ep-${e.id}`, "data"),
              )}
              {palItem({ kind: "new", step: "callApi" }, PALETTE_LABEL.callApi, "callApi", "data")}
              <button className="wf-pal-add" onClick={newEndpoint}><Icon name="plus" size={14} /> New endpoint</button>
            </div>

            <div className="grid" style={{ gap: 6 }}>
              <div className="group-title">Data in the app</div>
              <div className="small muted">{sources.length ? "Add, change or delete rows of your Data" : "Add data under Data in the builder first"}</div>
              {palItem({ kind: "new", step: "record" }, PALETTE_LABEL.record, "record", "data")}
            </div>

            {PALETTE.map((g) => (
              <div key={g.title} className="grid" style={{ gap: 6 }}>
                <div className="group-title">{g.title}</div>
                <div className="small muted">{g.hint}</div>
                {g.kinds.map((k) => palItem({ kind: "new", step: k }, PALETTE_LABEL[k] ?? STEP_LABEL[k], k, CAT[k]))}
              </div>
            ))}
            <button className="quiet" style={{ justifySelf: "start" }} onClick={() => setGallery(true)}>Show templates</button>
          </aside>

          {view === "canvas" ? (
            <main className="wf-canvas" ref={canvasRef} onClick={() => (panned.current ? undefined : setSelected(null))}>
              <div className="wf-stage" ref={stageRef} style={{ transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})` }}>
                <div className="wf-flow">
                  <div className="wf-start">
                    {title}
                    {mode === "press" ? ` · loading: ${wf.loading === "modal" ? "pop-up" : wf.loading === "none" ? "none" : "spinner in button"}` : " · ✓ or ✗ under the field"}
                  </div>
                  <div className="wf-line" />
                  {list(steps, null, "steps", "Drag the first block here")}
                </div>
              </div>

              {gallery ? (
                <div className="wf-gallery" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Start from a template">
                  <div className="wf-gallery-head">
                    <div>
                      <h3>What should happen {mode === "check" ? "when the field is filled?" : "when it's tapped?"}</h3>
                      <p className="small muted">Pick the closest one. Every block can be changed afterwards. {lib?.endpoints.length ? "" : "Templates that call your API need an endpoint: add one under Your API on the left."}</p>
                    </div>
                    <button className="quiet icon" aria-label="Close templates" onClick={() => setGallery(false)}><Icon name="close" size={16} /></button>
                  </div>
                  <div className="wf-gallery-grid">
                    {tpls.map((t) => (
                      <button
                        key={t.id}
                        className="wf-tpl"
                        onClick={() => {
                          const built = t.build();
                          setSteps(steps.length ? [...steps, ...built] : built);
                          setSelected(built[0]?.id ?? null);
                          setGallery(false);
                          setSide("block");
                          setTimeout(() => fit(), 30);
                        }}
                      >
                        <b>{t.title}</b>
                        <span>{t.text}</span>
                        <em>{t.blocks.join(" → ")}</em>
                      </button>
                    ))}
                    <button className="wf-tpl blank" onClick={() => setGallery(false)}>
                      <b>Start empty</b>
                      <span>Drag blocks in yourself from the left.</span>
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="wf-zoom" onClick={(e) => e.stopPropagation()}>
                <button className="quiet icon" aria-label="Zoom out" title="Zoom out (Ctrl + scroll)" onClick={() => zoomAt(1 / 1.2)}>−</button>
                <button className="quiet" title="Back to 100%" onClick={() => {
                    setCam((v) => ({ ...v, z: 1 }));
                    setTimeout(() => fit(true), 0);
                  }}>{Math.round(cam.z * 100)}%</button>
                <button className="quiet icon" aria-label="Zoom in" title="Zoom in (Ctrl + scroll)" onClick={() => zoomAt(1.2)}>+</button>
                <button className="quiet" title="Show the whole flow" onClick={() => fit()}>Fit</button>
              </div>
              <div className="wf-hint small muted">Drag the background or scroll to move · Ctrl + scroll to zoom · Space + drag anywhere</div>
            </main>
          ) : (
            <main className="wf-outline" onClick={() => setSelected(null)}>
              <div className="wf-rows">
                <div className="wf-row-start">{title}</div>
                {steps.length ? outline(steps, 0, null, "steps") : <p className="muted small" style={{ padding: 12 }}>No steps yet. Click a block on the left to add it, or show the templates.</p>}
              </div>
            </main>
          )}

          <aside className="wf-side">
            <div className="tabs2" role="tablist">
              <button role="tab" aria-selected={side === "block"} className={side === "block" ? "on" : ""} onClick={() => setSide("block")}>Block</button>
              <button role="tab" aria-selected={side === "run"} className={side === "run" ? "on" : ""} onClick={() => setSide("run")}>Test run</button>
            </div>
            {side === "block" ? (
              sel ? (
                <Settings
                  key={sel.id}
                  s={sel}
                  schema={schema}
                  fields={fields}
                  saved={saved}
                  problem={warn.get(sel.id)}
                  onChange={(n) => setSteps(update(steps, sel.id, () => n))}
                  onOpenApi={() => {
                    const i = lib?.endpoints.findIndex((e) => sel.kind === "callApi" && e.id === sel.endpoint) ?? -1;
                    if (i >= 0) setEp(i);
                    else newEndpoint();
                  }}
                  onDuplicate={() => {
                    const at = slotOf(steps, sel.id)!;
                    const copy = reId(sel);
                    setSteps(insert(steps, { ...at, index: at.index + 1 }, copy));
                    setSelected(copy.id);
                  }}
                />
              ) : (
                <FlowSettings wf={wf} mode={mode} onChange={(w) => (w ? commit(w) : (onChange(undefined), onClose()))} count={flatten(steps).length} />
              )
            ) : (
              <RunPanel schema={schema} root={root} wf={wf} mode={mode} fields={fields} saved={saved} onSelect={(id) => setSelected(id)} />
            )}
          </aside>
        </div>
      </div>

      {ep !== null && lib?.endpoints[ep] ? (
        <EndpointEditor
          lib={lib}
          endpoint={lib.endpoints[ep]}
          taken={lib.endpoints.filter((_, j) => j !== ep).map((e) => e.id)}
          onChange={(e) => {
            const old = lib.endpoints[ep].id;
            onChangeApi({ ...lib, endpoints: lib.endpoints.map((x, j) => (j === ep ? e : x)) });
            // Blocks in this workflow follow a rename.
            if (e.id !== old) setWf((w) => ({ ...w, steps: mapSteps(w.steps, (st) => (st.kind === "callApi" && st.endpoint === old ? { ...st, endpoint: e.id } : st)) }));
          }}
          onClose={() => setEp(null)}
          onRemove={() => {
            onChangeApi({ ...lib, endpoints: lib.endpoints.filter((_, j) => j !== ep) });
            setEp(null);
          }}
        />
      ) : null}
    </PickContext.Provider>
  );
}

/** "updateItem" → "updateItemResult", unless that name is already used. */
function suggestName(endpoint: string, taken: string[]): string {
  const base = endpoint.replace(/^(get|post|put|patch|delete)/i, "") || endpoint;
  let name = base.charAt(0).toLowerCase() + base.slice(1) + "Result";
  let n = 2;
  while (taken.includes(name)) name = `${base.charAt(0).toLowerCase() + base.slice(1)}Result${n++}`;
  return name;
}

// ---------- block text ----------

function Summary({ s, schema, inline }: { s: Step; schema: AppSchema; inline?: boolean }) {
  const t = (main: ReactNode, sub?: ReactNode) =>
    inline ? <>{main}{sub ? <span className="muted"> · {sub}</span> : null}</> : <><div className="wf-title">{main}</div>{sub ? <div className="wf-sub">{sub}</div> : null}</>;
  switch (s.kind) {
    case "validate":
      return t(s.rules.length ? s.rules.map((r) => r.label ?? r.field).join(", ") : "No rules yet", s.rules.map(ruleText).filter(Boolean).join(" · ") || undefined);
    case "callApi":
      return t(s.endpoint || "Choose an endpoint", <>{s.saveAs ? <>Saved as <code>{s.saveAs}</code></> : "Result not saved"}{s.onFail === "continue" ? " · goes on if it fails" : ""}</>);
    case "if": {
      const op = OPS.find((o) => o.value === s.condition.op);
      return t(<>{prettyRef(s.condition.value)} {op?.label} {op?.needs ? prettyRef(s.condition.compare ?? "") : ""}</>);
    }
    case "setValue":
      return t(<>{s.target}.{s.name}</>, <>{s.math ? "= calculate " : "= "}{prettyRef(s.value) || "empty"}</>);
    case "record":
      return t(<>{s.op === "create" ? "Add to" : s.op === "update" ? "Change in" : "Delete from"} {s.source || "…"}</>, s.saveAs ? <>Saved as <code>{s.saveAs}</code></> : undefined);
    case "message":
      return t(s.style === "toast" ? "Toast" : s.title || (s.style === "error" ? "Failure" : s.style === "success" ? "Success" : "Info"), <code>{s.text}</code>);
    case "confirm":
      return t(s.title, s.text);
    case "navigate":
      return t(schema.screens.find((x) => x.id === s.screen)?.title ?? s.screen);
    case "refresh":
      return t(s.source ?? "All lists");
    case "wait":
      return t(`${s.seconds} s`);
    case "forEach":
      return t(prettyRef(s.list), <>each as <code>{s.as}</code></>);
    case "stop":
      return t(s.text ? <code>{s.text}</code> : "Quietly");
    case "action":
      return t(String(s.run.action ?? "action"));
    default:
      return inline ? null : <div className="wf-title" />;
  }
}

function ruleText(r: Rule) {
  return [
    r.required && "required",
    r.minLength !== undefined && `min ${r.minLength}`,
    r.maxLength !== undefined && `max ${r.maxLength}`,
    r.pattern && "format",
    r.notEqualsField && `≠ ${r.notEqualsField}`,
    r.equalsField && `= ${r.equalsField}`,
  ]
    .filter(Boolean)
    .join(", ");
}

// ---------- settings ----------

function F({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="fld">
      <span>{label}</span>
      {children}
      {hint ? <em className="small muted">{hint}</em> : null}
    </label>
  );
}

function FlowSettings({ wf, mode, onChange, count }: { wf: Workflow; mode: Mode; onChange(w: Workflow | undefined): void; count: number }) {
  return (
    <div className="grid" style={{ gap: 12 }}>
      <h3 style={{ margin: 0 }}>This workflow</h3>
      <p className="small muted" style={{ margin: 0 }}>{count} block{count === 1 ? "" : "s"}. Click a block to change it.</p>
      {mode === "press" ? (
        <>
          <F label="While it runs">
            <select value={wf.loading ?? "button"} onChange={(e) => onChange({ ...wf, loading: e.target.value as Workflow["loading"] })}>
              <option value="button">Spinner in the button</option>
              <option value="modal">Loading pop-up</option>
              <option value="none">Nothing</option>
            </select>
          </F>
          {wf.loading === "modal" ? (
            <F label="Pop-up text">
              <input value={wf.loadingText ?? ""} placeholder="Please wait…" onChange={(e) => onChange({ ...wf, loadingText: e.target.value || undefined })} />
            </F>
          ) : null}
          <p className="small muted" style={{ margin: 0 }}>The form is locked while it runs, so it can't be sent twice.</p>
        </>
      ) : (
        <p className="small muted" style={{ margin: 0 }}>
          Runs when the field is left, Enter is pressed, or a code is scanned. It shows ✓ when every block succeeds and ✗ with the message when one fails. What a “Call API” block saves (for example <code>lama</code>) can be used by buttons on the same screen.
        </p>
      )}
      <button className="danger" onClick={() => confirm("Remove this workflow?") && onChange(undefined)}>
        <Icon name="trash" size={14} /> Remove workflow
      </button>
    </div>
  );
}

function Settings({ s, schema, fields, saved, problem, onChange, onOpenApi, onDuplicate }: { s: Step; schema: AppSchema; fields: string[]; saved: string[]; problem?: string; onChange(s: Step): void; onOpenApi(): void; onDuplicate(): void }) {
  const head = (
    <div className="wf-side-head">
      <div>
        <div className={`wf-kind c-${CAT[s.kind]}`}>{STEP_LABEL[s.kind]}</div>
        <h3 style={{ margin: "2px 0 0" }}>Block settings</h3>
      </div>
      <button className="quiet icon" title="Duplicate block" aria-label="Duplicate block" onClick={onDuplicate}><Icon name="copy" size={15} /></button>
    </div>
  );
  return (
    <div className="grid" style={{ gap: 12 }}>
      {head}
      {problem ? <div className="wf-problem" role="status">{problem}</div> : null}
      <StepFields s={s} schema={schema} fields={fields} saved={saved} onChange={onChange} onOpenApi={onOpenApi} />
    </div>
  );
}

function StepFields({ s, schema, fields, saved, onChange, onOpenApi }: { s: Step; schema: AppSchema; fields: string[]; saved: string[]; onChange(s: Step): void; onOpenApi(): void }) {
  switch (s.kind) {
    case "validate": {
      const setRule = (i: number, patch: Partial<Rule>) => onChange({ ...s, rules: s.rules.map((r, j) => (j === i ? clean({ ...r, ...patch }) : r)) });
      const num = (v: string) => (v === "" ? undefined : Number(v));
      return (
        <>
          {s.rules.map((r, i) => (
            <div key={i} className="wf-rule">
              <div className="pair">
                <select value={r.field} aria-label="Field" onChange={(e) => setRule(i, { field: e.target.value })}>
                  {[...new Set([r.field, ...fields])].map((f) => <option key={f}>{f}</option>)}
                </select>
                <button className="quiet icon" aria-label="Remove rule" onClick={() => onChange({ ...s, rules: s.rules.filter((_, j) => j !== i) })}><Icon name="close" size={14} /></button>
              </div>
              <label className="checkline"><input type="checkbox" checked={Boolean(r.required)} onChange={(e) => setRule(i, { required: e.target.checked || undefined })} /> Required</label>
              <div className="pair">
                <input type="number" min={0} aria-label="Minimum length" placeholder="Min length" value={r.minLength ?? ""} onChange={(e) => setRule(i, { minLength: num(e.target.value) })} />
                <input type="number" min={0} aria-label="Maximum length" placeholder="Max length" value={r.maxLength ?? ""} onChange={(e) => setRule(i, { maxLength: num(e.target.value) })} />
              </div>
              <div className="pair">
                <input type="number" aria-label="Lowest number" placeholder="Min number" value={r.min ?? ""} onChange={(e) => setRule(i, { min: num(e.target.value) })} />
                <input type="number" aria-label="Highest number" placeholder="Max number" value={r.max ?? ""} onChange={(e) => setRule(i, { max: num(e.target.value) })} />
              </div>
              <select aria-label="Compare with another field" value={r.notEqualsField ? `ne:${r.notEqualsField}` : r.equalsField ? `eq:${r.equalsField}` : ""} onChange={(e) => {
                const [k, f] = e.target.value.split(":");
                setRule(i, { notEqualsField: k === "ne" ? f : undefined, equalsField: k === "eq" ? f : undefined });
              }}>
                <option value="">No comparison</option>
                {fields.filter((f) => f !== r.field).flatMap((f) => [
                  <option key={`ne${f}`} value={`ne:${f}`}>Must differ from {f}</option>,
                  <option key={`eq${f}`} value={`eq:${f}`}>Must match {f}</option>,
                ])}
              </select>
              <input className="mono" aria-label="Format (regular expression)" placeholder="Format, e.g. ^BRG-[0-9]+$" value={r.pattern ?? ""} onChange={(e) => setRule(i, { pattern: e.target.value || undefined })} />
              <input aria-label="Field name in messages" placeholder={`Name in messages (${r.field})`} value={r.label ?? ""} onChange={(e) => setRule(i, { label: e.target.value || undefined })} />
              <input aria-label="Own message" placeholder="Own message (optional)" value={r.message ?? ""} onChange={(e) => setRule(i, { message: e.target.value || undefined })} />
            </div>
          ))}
          <button className="ghost" onClick={() => onChange({ ...s, rules: [...s.rules, { field: fields.find((f) => !s.rules.some((r) => r.field === f)) ?? fields[0] ?? "field", required: true }] })} disabled={!fields.length}>
            <Icon name="plus" size={14} /> Add rule
          </button>
          {!fields.length ? <p className="small muted" style={{ margin: 0 }}>Give the screen's fields a “Saves as” name first.</p> : null}
          <p className="small muted" style={{ margin: 0 }}>If a rule fails, the message shows in red under the field and the workflow stops.</p>
        </>
      );
    }
    case "callApi": {
      const eps = schema.api?.endpoints ?? [];
      const ep = eps.find((e) => e.id === s.endpoint);
      const params = ep ? pathParams(ep.path) : [];
      const hasBody = ep && ep.method !== "GET" && ep.method !== "DELETE";
      return (
        <>
          <F label="Endpoint">
            <select value={s.endpoint} onChange={(e) => onChange({ ...s, endpoint: e.target.value })}>
              {!ep ? <option value={s.endpoint}>{s.endpoint || "Choose…"}</option> : null}
              {eps.map((e) => <option key={e.id} value={e.id}>{e.method} {e.id}  {e.path}</option>)}
            </select>
          </F>
          <button className="quiet" style={{ justifySelf: "start" }} onClick={onOpenApi}><Icon name="api" size={14} /> {eps.length ? "Manage endpoints" : "Add an endpoint first"}</button>
          {params.length ? (
            <div className="fld">
              <span>Path values</span>
              <KeyValues fixedKeys={params} value={s.params} onChange={(v) => onChange(clean({ ...s, params: v }))} />
            </div>
          ) : null}
          {hasBody ? (
            <div className="fld">
              <span>Body</span>
              <KeyValues keyLabel="field" value={s.body as Record<string, string>} onChange={(v) => onChange(clean({ ...s, body: v }))} />
            </div>
          ) : null}
          <details>
            <summary className="small">Query values</summary>
            <KeyValues keyLabel="key" value={s.query} onChange={(v) => onChange(clean({ ...s, query: v }))} />
          </details>
          <F label="Save result as" hint={<>Later blocks use <code>{`{{${s.saveAs || "name"}.data}}`}</code>, <code>.message</code> and <code>.error</code>.</>}>
            <input className="mono" value={s.saveAs ?? ""} onChange={(e) => onChange(clean({ ...s, saveAs: e.target.value.replace(/[^A-Za-z0-9_]/g, "") || undefined }))} />
          </F>
          <F label="If the call fails or times out">
            <select value={s.onFail ?? "stop"} onChange={(e) => onChange({ ...s, onFail: e.target.value as "stop" | "continue" })}>
              <option value="stop">Stop and show the API's message</option>
              <option value="continue">Keep going (an If block decides)</option>
            </select>
          </F>
        </>
      );
    }
    case "if": {
      const op = OPS.find((o) => o.value === s.condition.op);
      const set = (patch: Partial<typeof s.condition>) => onChange({ ...s, condition: { ...s.condition, ...patch } });
      return (
        <>
          {saved.length ? (
            <div className="fld">
              <span>Quick pick</span>
              <div className="chips">
                {saved.map((n) => (
                  <button key={n} className="chip-btn" onClick={() => set({ value: `{{${n}}}`, op: "success", compare: undefined })}>{n} succeeded</button>
                ))}
              </div>
            </div>
          ) : null}
          <F label="Value"><ValueInput label="Value" value={s.condition.value} onChange={(v) => set({ value: v })} /></F>
          <F label="Check">
            <select value={s.condition.op} onChange={(e) => set({ op: e.target.value as typeof s.condition.op })}>
              {OPS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </F>
          {op?.needs ? <F label="Compare with"><ValueInput label="Compare with" value={s.condition.compare ?? ""} onChange={(v) => set({ compare: v })} /></F> : null}
          <p className="small muted" style={{ margin: 0 }}>“succeeded” uses the endpoint's success rule. Yes and No each get their own blocks.</p>
        </>
      );
    }
    case "setValue":
      return (
        <>
          <F label="Put the value in">
            <select value={s.target} onChange={(e) => onChange({ ...s, target: e.target.value as typeof s.target })}>
              <option value="form">A form field</option>
              <option value="app">The app (kept after closing, e.g. a token)</option>
              <option value="var">A variable for later blocks</option>
            </select>
          </F>
          <F label="Name">
            {s.target === "form" && fields.length ? (
              <select value={s.name} onChange={(e) => onChange({ ...s, name: e.target.value })}>
                {[...new Set([s.name, ...fields])].map((f) => <option key={f}>{f}</option>)}
              </select>
            ) : (
              <input className="mono" value={s.name} onChange={(e) => onChange({ ...s, name: e.target.value.replace(/[^A-Za-z0-9_]/g, "") })} />
            )}
          </F>
          <F
            label={s.math ? "Sum" : "Value"}
            hint={s.math ? <>Numbers and + − * / % with brackets, for example <code>{"{{form.qty}} * {{form.price}}"}</code>.</> : undefined}
          >
            <ValueInput label="Value" value={s.value} onChange={(v) => onChange({ ...s, value: v })} />
          </F>
          <label className="checkline">
            <input type="checkbox" checked={Boolean(s.math)} onChange={(e) => onChange(clean({ ...s, math: e.target.checked || undefined }))} />
            Calculate it as a number
          </label>
        </>
      );
    case "record": {
      const src = schema.dataSources.find((d) => d.id === s.source);
      return (
        <>
          <div className="seg" role="radiogroup" aria-label="What to do">
            {(["create", "update", "delete"] as const).map((op) => (
              <button key={op} className={s.op === op ? "on" : ""} role="radio" aria-checked={s.op === op} onClick={() => onChange(clean({ ...s, op, recordId: op === "create" ? undefined : s.recordId ?? "{{item.id}}" }))}>
                {op === "create" ? "Add" : op === "update" ? "Change" : "Delete"}
              </button>
            ))}
          </div>
          <F label="Data">
            <select value={s.source} onChange={(e) => onChange({ ...s, source: e.target.value })}>
              {!src ? <option value={s.source}>{s.source || "Choose…"}</option> : null}
              {schema.dataSources.map((d) => <option key={d.id} value={d.id}>{d.id} ({d.provider === "rest" ? "your API" : "on the phone"})</option>)}
            </select>
          </F>
          {s.op !== "create" ? (
            <F label="Which record (id)"><ValueInput label="Record id" value={s.recordId ?? ""} onChange={(v) => onChange(clean({ ...s, recordId: v || undefined }))} /></F>
          ) : null}
          {s.op !== "delete" ? (
            <div className="fld">
              <span>Fields</span>
              <KeyValues keyLabel="field" value={s.values as Record<string, string>} onChange={(v) => onChange(clean({ ...s, values: v }))} />
            </div>
          ) : null}
          <F label="Save result as" hint="Optional. Lets an If block check whether saving worked.">
            <input className="mono" value={s.saveAs ?? ""} onChange={(e) => onChange(clean({ ...s, saveAs: e.target.value.replace(/[^A-Za-z0-9_]/g, "") || undefined }))} />
          </F>
          <F label="If saving fails">
            <select value={s.onFail ?? "stop"} onChange={(e) => onChange({ ...s, onFail: e.target.value as "stop" | "continue" })}>
              <option value="stop">Stop and show why</option>
              <option value="continue">Keep going (an If block decides)</option>
            </select>
          </F>
        </>
      );
    }
    case "message":
      return (
        <>
          <div className="seg" role="radiogroup" aria-label="Kind">
            {(["success", "error", "info", "toast"] as const).map((k) => (
              <button key={k} className={s.style === k ? "on" : ""} role="radio" aria-checked={s.style === k} onClick={() => onChange({ ...s, style: k })}>
                {k === "error" ? "Failure" : k[0].toUpperCase() + k.slice(1)}
              </button>
            ))}
          </div>
          {s.style !== "toast" ? <F label="Title"><input value={s.title ?? ""} onChange={(e) => onChange({ ...s, title: e.target.value || undefined })} /></F> : null}
          <F label="Message" hint={<>Pick a value, or write text. <code>{"{{hasil.message ?? Saved}}"}</code> shows “Saved” when the API sends no message.</>}>
            <ValueInput label="Message" mono={false} value={s.text} onChange={(v) => onChange({ ...s, text: v })} />
          </F>
        </>
      );
    case "confirm":
      return (
        <>
          <F label="Question"><input value={s.title} onChange={(e) => onChange({ ...s, title: e.target.value })} /></F>
          <F label="More text"><ValueInput label="More text" mono={false} value={s.text ?? ""} onChange={(v) => onChange({ ...s, text: v || undefined })} /></F>
          <F label="Yes button"><input value={s.okLabel ?? ""} placeholder="OK" onChange={(e) => onChange({ ...s, okLabel: e.target.value || undefined })} /></F>
          <p className="small muted" style={{ margin: 0 }}>Cancel stops the workflow.</p>
        </>
      );
    case "navigate":
      return (
        <>
          <F label="Screen">
            <select value={s.screen} onChange={(e) => onChange({ ...s, screen: e.target.value })}>
              {schema.screens.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
            </select>
          </F>
          <div className="fld"><span>Send along</span><KeyValues keyLabel="param" value={s.params} onChange={(v) => onChange(clean({ ...s, params: v }))} /></div>
        </>
      );
    case "refresh":
      return (
        <F label="Data">
          <select value={s.source ?? ""} onChange={(e) => onChange(clean({ ...s, source: e.target.value || undefined }))}>
            <option value="">All lists on every screen</option>
            {schema.dataSources.map((d) => <option key={d.id}>{d.id}</option>)}
          </select>
        </F>
      );
    case "wait":
      return <F label="Seconds"><input type="number" min={0} max={30} step={0.5} value={s.seconds} onChange={(e) => onChange({ ...s, seconds: Math.min(30, Math.max(0, Number(e.target.value) || 0)) })} /></F>;
    case "forEach":
      return (
        <>
          <F label="List"><ValueInput label="List" value={s.list} onChange={(v) => onChange({ ...s, list: v })} /></F>
          <F label="Call each item" hint={<>Blocks inside use <code>{`{{${s.as}.field}}`}</code>.</>}>
            <input className="mono" value={s.as} onChange={(e) => onChange({ ...s, as: e.target.value.replace(/[^A-Za-z0-9_]/g, "") || "row" })} />
          </F>
        </>
      );
    case "stop":
      return <F label="Failure message (optional)" hint="Empty stops quietly."><ValueInput label="Failure message" mono={false} value={s.text ?? ""} onChange={(v) => onChange(clean({ ...s, text: v || undefined }))} /></F>;
    case "action": {
      const a = s.run as Record<string, string>;
      return (
        <>
          <F label="Action">
            <select value={a.action} onChange={(e) => {
              const k = e.target.value;
              onChange({ ...s, run: k === "openUrl" ? { action: k, url: "https://" } : k === "notify" ? { action: k, title: "Reminder", body: "" } : { action: k } });
            }}>
              <option value="openUrl">Open a link</option>
              <option value="notify">Send a notification</option>
              <option value="signIn">Sign in with Google</option>
              <option value="signOut">Sign out</option>
              <option value="backupNow">Back up to Drive</option>
            </select>
          </F>
          {a.action === "openUrl" ? <F label="Link"><ValueInput label="Link" value={a.url ?? ""} onChange={(v) => onChange({ ...s, run: { ...a, url: v } })} /></F> : null}
          {a.action === "notify" ? (
            <>
              <F label="Title"><ValueInput label="Title" mono={false} value={a.title ?? ""} onChange={(v) => onChange({ ...s, run: { ...a, title: v } })} /></F>
              <F label="Body"><ValueInput label="Body" mono={false} value={a.body ?? ""} onChange={(v) => onChange({ ...s, run: { ...a, body: v } })} /></F>
            </>
          ) : null}
        </>
      );
    }
    default:
      return <p className="small muted" style={{ margin: 0 }}>Nothing to set.</p>;
  }
}

function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

// ---------- run ----------

type RunLog = LogEntry & { n: number };

/** Fields on the screen that have their own check workflow. */
function fieldChecks(root: Node): { name: string; wf: Workflow }[] {
  const out: { name: string; wf: Workflow }[] = [];
  const walk = (n: Node) => {
    if (n.onCheck && typeof n.props?.name === "string") out.push({ name: n.props.name, wf: n.onCheck });
    n.children?.forEach(walk);
    if (n.item) walk(n.item);
  };
  walk(root);
  return out;
}

function RunPanel({ schema, root, wf, mode, fields, saved, onSelect }: { schema: AppSchema; root: Node; wf: Workflow; mode: Mode; fields: string[]; saved: string[]; onSelect(id: string): void }) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [token, setToken] = useState("");
  const [logs, setLogs] = useState<RunLog[]>([]);
  const [out, setOut] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const checks = mode === "press" ? fieldChecks(root) : [];
  const [withChecks, setWithChecks] = useState(true);

  const go = async () => {
    setBusy(true);
    setLogs([]);
    setOut(null);
    let n = 0;
    const scope = { form: { ...form }, params: {}, app: token ? { token } : {}, vars: {} as Record<string, unknown>, user: { email: "tester@example.com", name: "Tester", id: "1" } };
    const note = (e: Omit<LogEntry, "stepId"> & { stepId?: string }) => setLogs((l) => [...l, { stepId: "", ...e, n: ++n } as RunLog]);
    const host: Host = {
      http: (call) => httpViaServer(call),
      message: async (style, title, text) => note({ kind: "message", ok: style !== "error", text: `Pop-up (${style}): ${title ? `${title} — ` : ""}${text}` }),
      confirm: async (title) => (note({ kind: "confirm", ok: true, text: `Asked “${title}”, answered Yes` }), true),
      setForm: (name, v) => setForm((f) => ({ ...f, [name]: v == null ? "" : String(v) })),
      setApp: async (name, v) => {
        if (name === "token") setToken(v == null ? "" : String(v));
      },
      // Keeps the test values, so the next run doesn't start from empty fields.
      clearForm: () => undefined,
      navigate: (screen) => note({ kind: "navigate", ok: true, text: `Would open ${schema.screens.find((x) => x.id === screen)?.title ?? screen}` }),
      goBack: () => note({ kind: "goBack", ok: true, text: "Would go back" }),
      refresh: () => undefined,
      runAction: async (a) => note({ kind: "action", ok: true, text: `Would run ${String(a.action)}` }),
      // The app's own data lives on each phone, so a test run only shows what would be saved.
      record: async (op, source, id, values) =>
        note({ kind: "record", ok: true, text: `On the phone this would ${op === "create" ? "add to" : op === "update" ? `change ${id} in` : `delete ${id} from`} ${source}: ${JSON.stringify(values)}`.slice(0, 220) }),
      // Pop-ups are listed by message() above, so the message block's own line would say the same twice.
      log: (e) => (e.kind === "message" ? undefined : setLogs((l) => [...l, { ...e, n: ++n }])),
    };
    // Like on the phone: fields with a check run it first, so what they save (for example "lama") is there.
    if (withChecks) {
      for (const c of checks) {
        if (!String(scope.form[c.name] ?? "").trim()) continue;
        note({ kind: "callApi", ok: true, text: `— check of ${c.name} —` });
        const r = await runWorkflow(c.wf, schema.api, scope, host, "check");
        note({ kind: "callApi", ok: r.status === "done", text: `${c.name} shows ${r.status === "done" ? "✓" : "✗"}${r.message ? ` ${r.message}` : ""}` });
      }
      if (checks.length) note({ kind: "callApi", ok: true, text: "— this workflow —" });
    }
    const result = await runWorkflow(wf, schema.api, scope, host, mode);
    setOut(result);
    setBusy(false);
  };

  return (
    <div className="grid" style={{ gap: 10 }}>
      <h3 style={{ margin: 0 }}>Run against your API</h3>
      <p className="small muted" style={{ margin: 0 }}>Real calls go out through the Gumoba server. Pop-ups and screen changes are listed here instead of shown.</p>
      {fields.map((f) => (
        <F key={f} label={`form.${f}`}><input className="mono" value={form[f] ?? ""} onChange={(e) => setForm({ ...form, [f]: e.target.value })} /></F>
      ))}
      <F label="app.token (optional)"><input className="mono" value={token} onChange={(e) => setToken(e.target.value)} /></F>
      {checks.length ? (
        <label className="checkline">
          <input type="checkbox" checked={withChecks} onChange={(e) => setWithChecks(e.target.checked)} />
          Run the field checks first ({checks.map((c) => c.name).join(", ")})
        </label>
      ) : null}
      <button disabled={busy || !wf.steps.length} onClick={go}><Icon name="play" size={14} /> {busy ? "Running…" : "Run workflow"}</button>
      <div className="wf-log">
        {logs.map((l, i) =>
          l.text.startsWith("—") ? (
            <div key={i} className="wf-log-sep">{l.text.replace(/—/g, "").trim()}</div>
          ) : (
          <div key={i} className="wf-log-row">
            <button className="wf-log-head" onClick={() => (l.stepId ? onSelect(l.stepId) : undefined, setOpen(open === i ? null : i))}>
              <span className={l.ok ? "good" : "bad"}>{l.ok ? "✓" : "✗"}</span>
              <span><b>{STEP_LABEL[l.kind]}</b> {l.text}</span>
            </button>
            {open === i && l.result ? (
              <div className="grid" style={{ gap: 6 }}>
                {l.request?.body !== undefined ? (<><span className="small muted">Sent</span><JsonView value={l.request.body} /></>) : null}
                <span className="small muted">Answer · {l.result.ms} ms</span>
                <JsonView value={l.result.body} />
              </div>
            ) : null}
          </div>
          ),
        )}
        {out ? (
          <div className={`wf-out ${out.status === "failed" || out.style === "error" ? "bad" : out.status === "done" ? "good" : ""}`}>
            {out.status === "done" ? (out.style === "error" ? "Finished on the failure path" : "Finished") : out.status === "failed" ? "Stopped with a failure" : "Stopped"}
            {out.message ? `: ${out.message}` : ""}
            {mode === "check" ? ` · the field would show ${out.status === "done" ? "✓" : "✗"}` : ""}
          </div>
        ) : null}
      </div>
    </div>
  );
}
