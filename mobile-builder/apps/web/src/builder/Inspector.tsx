"use client";

import { useEffect, useState, type ReactNode } from "react";
import { MediaInput } from "./MediaInput";
import { CATALOG, flatten, type Action, type AppSchema, type Node, type Step } from "@builder/schema";
import { fieldsOf, type Row } from "./data";
import { Icon, type IconName } from "./icons";
import { IconInput } from "./IconInput";
import { CONTAINERS, META, type PropField } from "./meta";

type Props = {
  schema: AppSchema;
  node: Node;
  parent?: Node;
  isRoot: boolean;
  onChange(n: Node): void;
  onRemove(): void;
  onMove(dir: -1 | 1): void;
  onDuplicate(): void;
  onParent(): void;
  onOpenFlow(mode: "press" | "check"): void;
};

type Style = Record<string, unknown>;

function clean(n: Node): Node {
  const out = { ...n } as Record<string, unknown>;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  for (const k of ["props", "style"]) if (out[k] && !Object.keys(out[k] as object).length) delete out[k];
  return out as Node;
}

const prune = (o: Style) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""));

export function Inspector({ schema, node, parent, isRoot, onChange, onRemove, onMove, onDuplicate, onParent, onOpenFlow }: Props) {
  const meta = META[node.type];
  const p = (node.props ?? {}) as Row;
  const st = (node.style ?? {}) as Style;
  const source = schema.dataSources.find((d) => d.id === node.source);
  const fieldNames = fieldsOf(source).map((x) => x.name);

  const setProp = (key: string, value: unknown) => onChange(clean({ ...node, props: prune({ ...p, [key]: value }) }));
  const setProps = (patch: Row) => onChange(clean({ ...node, props: prune({ ...p, ...patch }) }));
  const setStyle = (patch: Style) => onChange(clean({ ...node, style: prune({ ...st, ...patch }) }));

  return (
    <>
      <div className="insp-head">
        <div className="insp-title">
          <Icon name={meta.icon} size={16} />
          {isRoot ? "Screen" : CATALOG[node.type].label}
        </div>
        {!isRoot ? (
          <div className="insp-actions">
            <button className="quiet icon" title="Move up" aria-label="Move up" onClick={() => onMove(-1)}><Icon name="up" size={16} /></button>
            <button className="quiet icon" title="Move down" aria-label="Move down" onClick={() => onMove(1)}><Icon name="down" size={16} /></button>
            <button className="quiet icon" title="Duplicate" aria-label="Duplicate" onClick={onDuplicate}><Icon name="copy" size={16} /></button>
            <button className="quiet icon" title="Select parent" aria-label="Select parent" onClick={onParent}><Icon name="parent" size={16} /></button>
            <span style={{ flex: 1 }} />
            <button className="quiet icon" title="Delete (Del)" aria-label="Delete" onClick={onRemove} style={{ color: "var(--bad)" }}><Icon name="trash" size={16} /></button>
          </div>
        ) : null}
      </div>

      <div className="insp-body">
        {meta.fields.length ? (
          <Section title="Content">
            {meta.fields.map((f) => (
              <FieldInput
                key={f.key}
                f={f}
                schema={schema}
                node={node}
                value={f.key === "source" ? node.source : f.key === "onPress" ? node.onPress : p[f.key]}
                fieldNames={fieldNames}
                onProp={(v) => setProp(f.key, v)}
                onNode={(n) => onChange(clean(n))}
                onOpenFlow={onOpenFlow}
              />
            ))}
          </Section>
        ) : null}

        {node.type === "input" || node.type === "scanQr" ? (
          <Section title="Check the value">
            {node.onCheck ? (
              <FlowSummary count={countSteps(node.onCheck.steps)} onEdit={() => onOpenFlow("check")} what="when the field is filled or scanned" />
            ) : (
              <>
                <p className="small muted" style={{ margin: 0 }}>Call your API when this field is filled or scanned, and show ✓ or ✗ under it.</p>
                <button className="ghost" disabled={!p.name} onClick={() => onOpenFlow("check")}><Icon name="flow" size={15} /> Add a check</button>
                {!p.name ? <p className="small muted" style={{ margin: 0 }}>Give the field a “Saves as” name first.</p> : null}
              </>
            )}
          </Section>
        ) : null}

        {CONTAINERS.has(node.type) || node.type === "list" ? <LayoutSection node={node} p={p} setProps={setProps} onChange={onChange} /> : null}

        {!isRoot ? <SizeSection node={node} parent={parent} st={st} p={p} setStyle={setStyle} setProp={setProp} /> : null}

        <Section title="Spacing">
          <Prop label="Padding">
            <div className="pair">
              <Num lead="↔" value={st.paddingHorizontal} onChange={(v) => setStyle({ paddingHorizontal: v })} label="Horizontal padding" />
              <Num lead="↕" value={st.paddingVertical} onChange={(v) => setStyle({ paddingVertical: v })} label="Vertical padding" />
            </div>
          </Prop>
          {!isRoot ? (
            <Prop label="Margin">
              <div className="pair">
                <Num lead="↑" value={st.marginTop} onChange={(v) => setStyle({ marginTop: v })} label="Space above" />
                <Num lead="↓" value={st.marginBottom} onChange={(v) => setStyle({ marginBottom: v })} label="Space below" />
              </div>
            </Prop>
          ) : null}
        </Section>

        <Section title="Appearance">
          <Prop label="Fill"><ColorInput value={st.backgroundColor as string | undefined} onChange={(v) => setStyle({ backgroundColor: v })} /></Prop>
          <Prop label="Corners"><Num unit="px" value={st.borderRadius} onChange={(v) => setStyle({ borderRadius: v })} label="Corner radius" /></Prop>
          <Prop label="Border">
            <div className="pair">
              <Num unit="px" value={st.borderWidth} onChange={(v) => setStyle({ borderWidth: v, borderColor: v ? st.borderColor ?? "#C9CED4" : undefined })} label="Border width" />
              <ColorInput value={st.borderColor as string | undefined} onChange={(v) => setStyle({ borderColor: v })} />
            </div>
          </Prop>
          <Prop label="Opacity">
            <Num
              unit="%"
              max={100}
              value={st.opacity === undefined ? 100 : Math.round(Number(st.opacity) * 100)}
              onChange={(v) => setStyle({ opacity: v === undefined || v >= 100 ? undefined : Math.max(0, v) / 100 })}
              label="Opacity"
            />
          </Prop>
        </Section>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="sec">
      <div className="sec-title">{title}</div>
      {children}
    </section>
  );
}

function Prop({ label, children, top }: { label: string; children: ReactNode; top?: boolean }) {
  return (
    <div className={`prop${top ? " top" : ""}`}>
      <span>{label}</span>
      {children}
    </div>
  );
}

function Num({ value, onChange, unit, lead, label, min = 0, max }: { value: unknown; onChange(v: number | undefined): void; unit?: string; lead?: string; label: string; min?: number; max?: number }) {
  return (
    <div className={`unit${lead ? " lead" : ""}`}>
      <input
        type="number"
        min={min}
        max={max}
        aria-label={label}
        title={label}
        value={typeof value === "number" ? value : ""}
        placeholder="–"
        onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
      />
      {lead ? <em>{lead}</em> : unit ? <em>{unit}</em> : null}
    </div>
  );
}

function ColorInput({ value, onChange }: { value?: string; onChange(v: string | undefined): void }) {
  return (
    <div className="pair-3">
      <input type="color" value={value && /^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label="Pick color" />
      <input value={value ?? ""} placeholder="None" onChange={(e) => onChange(e.target.value || undefined)} aria-label="Color hex" />
    </div>
  );
}

type SegOpt = { value: string; label: string; icon?: IconName };
function Seg({ options, value, onChange, allowClear }: { options: SegOpt[]; value?: string; onChange(v: string | undefined): void; allowClear?: boolean }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          title={o.label}
          aria-label={o.label}
          className={value === o.value ? "on" : ""}
          onClick={() => onChange(allowClear && value === o.value ? undefined : o.value)}
        >
          {o.icon ? <Icon name={o.icon} size={15} /> : o.label}
        </button>
      ))}
    </div>
  );
}

const ALIGN: SegOpt[] = [
  { value: "flex-start", label: "Start", icon: "alignStart" },
  { value: "center", label: "Center", icon: "alignCenter" },
  { value: "flex-end", label: "End", icon: "alignEnd" },
  { value: "stretch", label: "Stretch", icon: "alignStretch" },
];
const JUSTIFY: SegOpt[] = [
  { value: "flex-start", label: "Pack to start", icon: "justifyStart" },
  { value: "center", label: "Pack to center", icon: "justifyCenter" },
  { value: "flex-end", label: "Pack to end", icon: "justifyEnd" },
  { value: "space-between", label: "Spread out", icon: "justifyBetween" },
];

function LayoutSection({ node, p, setProps, onChange }: { node: Node; p: Row; setProps(patch: Row): void; onChange(n: Node): void }) {
  const t = node.type;
  return (
    <Section title="Layout">
      {t === "stack" || t === "row" ? (
        <Prop label="Direction">
          <Seg
            options={[{ value: "stack", label: "Top to bottom", icon: "vertical" }, { value: "row", label: "Side by side", icon: "horizontal" }]}
            value={t}
            onChange={(v) => v && v !== t && onChange({ ...node, type: v as "stack" | "row" })}
          />
        </Prop>
      ) : null}
      {t === "scroll" ? (
        <Prop label="Scrolls">
          <Seg
            options={[{ value: "v", label: "Up and down", icon: "vertical" }, { value: "h", label: "Sideways", icon: "horizontal" }]}
            value={p.horizontal ? "h" : "v"}
            onChange={(v) => setProps({ horizontal: v === "h" ? true : undefined })}
          />
        </Prop>
      ) : null}
      {t === "grid" ? (
        <Prop label="Columns">
          <div className="pair">
            <Num unit="phone" min={1} value={p.columns ?? 2} onChange={(v) => setProps({ columns: v ? Math.min(6, v) : undefined })} label="Columns on phones" />
            <Num unit="tablet" min={1} value={p.tabletColumns} onChange={(v) => setProps({ tabletColumns: v ? Math.min(8, v) : undefined })} label="Columns on tablets" />
          </div>
        </Prop>
      ) : null}
      <Prop label="Gap"><Num unit="px" value={p.gap} onChange={(v) => setProps({ gap: v })} label="Space between items" /></Prop>
      {t === "stack" || t === "row" ? (
        <>
          <Prop label={t === "row" ? "Vertical" : "Horizontal"}>
            <Seg options={ALIGN} value={p.align} allowClear onChange={(v) => setProps({ align: v })} />
          </Prop>
          <Prop label={t === "row" ? "Horizontal" : "Vertical"}>
            <Seg options={JUSTIFY} value={p.justify} allowClear onChange={(v) => setProps({ justify: v })} />
          </Prop>
        </>
      ) : null}
      {t === "row" ? (
        <label className="checkline">
          <input type="checkbox" checked={Boolean(p.wrap)} onChange={(e) => setProps({ wrap: e.target.checked || undefined })} />
          Wrap to a new line when full
        </label>
      ) : null}
    </Section>
  );
}

type WMode = "auto" | "fill" | "fixed" | "pct";
function widthMode(st: Style): WMode {
  if (st.flex !== undefined || st.width === "100%") return "fill";
  if (typeof st.width === "number") return "fixed";
  if (typeof st.width === "string" && st.width.endsWith("%")) return "pct";
  return "auto";
}

function SizeSection({ node, parent, st, p, setStyle, setProp }: { node: Node; parent?: Node; st: Style; p: Row; setStyle(s: Style): void; setProp(k: string, v: unknown): void }) {
  const horizontalParent = parent?.type === "row" || (parent?.type === "scroll" && Boolean((parent.props as Row | undefined)?.horizontal));
  const wm = widthMode(st);
  const hm = typeof st.height === "number" ? "fixed" : typeof st.minHeight === "number" ? "min" : "auto";
  const pct = typeof st.width === "string" ? Number(st.width.replace("%", "")) : undefined;

  const setWidthMode = (m: WMode) => {
    if (m === "auto") setStyle({ width: undefined, flex: undefined });
    if (m === "fill") setStyle(horizontalParent ? { flex: 1, width: undefined } : { width: "100%", flex: undefined });
    if (m === "fixed") setStyle({ width: 160, flex: undefined });
    if (m === "pct") setStyle({ width: "50%", flex: undefined });
  };
  const setHeightMode = (m: string) => {
    if (m === "auto") setStyle({ height: undefined, minHeight: undefined });
    if (m === "fixed") setStyle({ height: typeof st.minHeight === "number" ? st.minHeight : 120, minHeight: undefined });
    if (m === "min") setStyle({ minHeight: typeof st.height === "number" ? st.height : 120, height: undefined });
  };

  return (
    <Section title="Size">
      <Prop label="Width">
        <div className="grid" style={{ gap: 6 }}>
          <Seg
            options={[{ value: "auto", label: "Auto" }, { value: "fill", label: "Fill" }, { value: "fixed", label: "px" }, { value: "pct", label: "%" }]}
            value={wm}
            onChange={(v) => setWidthMode((v ?? "auto") as WMode)}
          />
          {wm === "fixed" ? <Num unit="px" value={st.width} onChange={(v) => setStyle({ width: v })} label="Width in pixels" /> : null}
          {wm === "pct" ? <Num unit="%" value={pct} onChange={(v) => setStyle({ width: v === undefined ? undefined : `${Math.min(100, v)}%` })} label="Width in percent" /> : null}
        </div>
      </Prop>
      <Prop label="Height">
        <div className="grid" style={{ gap: 6 }}>
          <Seg options={[{ value: "auto", label: "Auto" }, { value: "fixed", label: "Fixed" }, { value: "min", label: "At least" }]} value={hm} onChange={(v) => setHeightMode(v ?? "auto")} />
          {hm === "fixed" ? <Num unit="px" value={st.height} onChange={(v) => setStyle({ height: v })} label="Height in pixels" /> : null}
          {hm === "min" ? <Num unit="px" value={st.minHeight} onChange={(v) => setStyle({ minHeight: v })} label="Minimum height in pixels" /> : null}
        </div>
      </Prop>
      {parent?.type === "grid" ? (
        <Prop label="Spans">
          <Num unit="cols" min={1} value={p.span ?? 1} onChange={(v) => setProp("span", v && v > 1 ? v : undefined)} label="Columns this item spans" />
        </Prop>
      ) : null}
      {parent && parent.type !== "grid" ? (
        <Prop label="Align self">
          <Seg options={ALIGN} value={st.alignSelf as string | undefined} allowClear onChange={(v) => setStyle({ alignSelf: v })} />
        </Prop>
      ) : null}
    </Section>
  );
}

type FieldProps = {
  f: PropField;
  schema: AppSchema;
  node: Node;
  value: any;
  fieldNames: string[];
  onProp(v: unknown): void;
  onNode(n: Node): void;
  onOpenFlow(mode: "press" | "check"): void;
};

function countSteps(steps: Step[]): number {
  return flatten(steps).length;
}

function FlowSummary({ count, onEdit, what }: { count: number; onEdit(): void; what: string }) {
  return (
    <div className="flow-sum">
      <Icon name="flow" size={18} />
      <div>
        <b>Workflow</b>
        <span className="small muted">{count} block{count === 1 ? "" : "s"}, runs {what}</span>
      </div>
      <button onClick={onEdit}>Edit</button>
    </div>
  );
}

function FieldInput({ f, schema, node, value, fieldNames, onProp, onNode, onOpenFlow }: FieldProps) {
  switch (f.kind) {
    case "text":
      return <Prop label={f.label}><input value={value ?? ""} placeholder={f.placeholder} onChange={(e) => onProp(e.target.value)} /></Prop>;
    case "textarea":
      return <Prop label={f.label} top><textarea rows={3} value={value ?? ""} onChange={(e) => onProp(e.target.value)} /></Prop>;
    case "number":
      return <Prop label={f.label}><Num value={value} onChange={onProp} label={f.label} /></Prop>;
    case "bool":
      return (
        <label className="checkline">
          <input type="checkbox" checked={Boolean(value)} onChange={(e) => onProp(e.target.checked || undefined)} />
          {f.label}
        </label>
      );
    case "select":
      return (
        <Prop label={f.label}>
          <select value={value ?? f.options?.[0]?.value ?? ""} onChange={(e) => onProp(e.target.value)}>
            {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Prop>
      );
    case "color":
      return <Prop label={f.label}><ColorInput value={value} onChange={onProp} /></Prop>;
    case "media":
      return (
        <Prop label={f.label} top>
          <MediaInput value={typeof value === "string" ? value : undefined} onChange={(v) => onProp(v)} accept={f.accept ?? "image"} label={f.label} />
        </Prop>
      );
    case "icon":
      return (
        <Prop label={f.label}>
          <IconInput value={value} label={f.label} onChange={(v) => onProp(v)} />
        </Prop>
      );
    case "list":
      return <Prop label={f.label}><ListText value={Array.isArray(value) ? value.join(", ") : ""} placeholder={f.placeholder} onCommit={(s) => onProp(splitList(s))} /></Prop>;
    case "columns":
      return (
        <Prop label={f.label} top>
          <div className="grid" style={{ gap: 4 }}>
            <ListText value={Array.isArray(value) ? value.map((c: { field: string }) => c.field).join(", ") : ""} placeholder={f.placeholder} onCommit={(s) => onProp(splitList(s).map((field) => ({ field })))} />
            {fieldNames.length ? <span className="small">Fields: {fieldNames.join(", ")}</span> : null}
          </div>
        </Prop>
      );
    case "source":
      return (
        <Prop label={f.label}>
          <select value={value ?? ""} onChange={(e) => onNode({ ...node, source: e.target.value || undefined })}>
            <option value="">Choose data</option>
            {schema.dataSources.map((d) => <option key={d.id} value={d.id}>{d.id}</option>)}
          </select>
        </Prop>
      );
    case "field":
      return (
        <Prop label={f.label}>
          <select value={value ?? ""} onChange={(e) => onProp(e.target.value || undefined)}>
            <option value="">None</option>
            {fieldNames.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </Prop>
      );
    case "where": {
      const [k, v] = Object.entries((value ?? {}) as Row)[0] ?? ["", ""];
      return (
        <Prop label={f.label}>
          <div className="pair">
            <select value={k} aria-label="Filter field" onChange={(e) => onProp(e.target.value ? { [e.target.value]: v } : undefined)}>
              <option value="">All rows</option>
              {fieldNames.map((n) => <option key={n} value={n}>{n} is</option>)}
            </select>
            <input disabled={!k} aria-label="Filter value" value={v == null ? "" : String(v)} onChange={(e) => onProp({ [k]: e.target.value })} />
          </div>
        </Prop>
      );
    }
    case "action":
      if (node.workflow) return <FlowSummary count={countSteps(node.workflow.steps)} onEdit={() => onOpenFlow("press")} what="when tapped" />;
      return (
        <>
          <ActionField schema={schema} action={node.onPress} label={f.label} onChange={(a) => onNode({ ...node, onPress: a })} />
          <button className="ghost" onClick={() => onOpenFlow("press")} title="Several steps: check input, call your API, show success or failure">
            <Icon name="flow" size={15} /> Use a workflow
          </button>
        </>
      );
  }
}

const splitList = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

function ListText({ value, onCommit, placeholder }: { value: string; onCommit(s: string): void; placeholder?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return <input value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onBlur={() => onCommit(text)} onKeyDown={(e) => e.key === "Enter" && onCommit(text)} />;
}

const ACTIONS: { value: string; label: string }[] = [
  { value: "", label: "Nothing" },
  { value: "navigate", label: "Open a screen" },
  { value: "goBack", label: "Go back" },
  { value: "createRecord", label: "Save the form" },
  { value: "updateRecord", label: "Update this row" },
  { value: "deleteRecord", label: "Delete this row" },
  { value: "request", label: "Call the API" },
  { value: "signIn", label: "Sign in with Google" },
  { value: "signOut", label: "Sign out" },
  { value: "backupNow", label: "Back up to Drive" },
  { value: "restoreBackup", label: "Restore from Drive" },
  { value: "showToast", label: "Show a message" },
  { value: "openUrl", label: "Open a link" },
  { value: "notify", label: "Send a notification" },
];

function ValuesEditor({ values, onChange }: { values?: Record<string, unknown>; onChange(v?: Record<string, unknown>): void }) {
  const rows = Object.entries(values ?? {}).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)] as [string, string]);
  // "12", "true" and "null" are sent as a number, boolean and null; "0812" stays text.
  const typed = (v: string): unknown => (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(v) ? Number(v) : v === "true" ? true : v === "false" ? false : v === "null" ? null : v);
  const set = (next: [string, string][]) => onChange(next.length ? Object.fromEntries(next.map(([k, v]) => [k, typed(v)])) : undefined);
  return (
    <div className="kv">
      <div className="small muted">Data sent</div>
      {rows.map(([k, v], i) => (
        <div key={i} className="kv-row">
          <input aria-label="Field" placeholder="field" value={k} onChange={(e) => set(rows.map((r, j) => (j === i ? [e.target.value.replace(/[^A-Za-z0-9_]/g, ""), r[1]] : r)))} />
          <input aria-label="Value" placeholder="$form.field" value={v} onChange={(e) => set(rows.map((r, j) => (j === i ? [r[0], e.target.value] : r)))} />
          <button className="quiet icon" aria-label="Remove" onClick={() => set(rows.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button>
        </div>
      ))}
      <button className="quiet" style={{ justifySelf: "start" }} onClick={() => set([...rows, [`field${rows.length + 1}`, ""]])}><Icon name="plus" size={14} /> Field</button>
    </div>
  );
}

function ActionField({ schema, action, onChange, label }: { schema: AppSchema; action?: Action; onChange(a?: Action): void; label: string }) {
  const kind = action?.action ?? "";
  const firstSource = schema.dataSources[0]?.id ?? "";
  const valuesFor = (id: string) => Object.fromEntries(fieldsOf(schema.dataSources.find((d) => d.id === id)).map((f) => [f.name, `$form.${f.name}`]));

  const start = (k: string): Action | undefined => {
    switch (k) {
      case "navigate": return { action: "navigate", screen: schema.screens[0].id };
      case "goBack": return { action: "goBack" };
      case "createRecord": return { action: "createRecord", source: firstSource, values: valuesFor(firstSource) };
      case "updateRecord": return { action: "updateRecord", source: firstSource, id: "$item.id", values: valuesFor(firstSource) };
      case "deleteRecord": return { action: "deleteRecord", source: firstSource, id: "$item.id" };
      case "request": {
        const rest = schema.dataSources.find((d) => d.provider === "rest")?.id ?? firstSource;
        return { action: "request", source: rest, method: "POST", path: "", values: valuesFor(rest), successMessage: "Done" };
      }
      case "signIn": return { action: "signIn", provider: "google" };
      case "signOut": return { action: "signOut" };
      case "backupNow": return { action: "backupNow" };
      case "restoreBackup": return { action: "restoreBackup" };
      case "showToast": return { action: "showToast", message: "Saved" };
      case "openUrl": return { action: "openUrl", url: "https://" };
      case "notify": return { action: "notify", title: "Reminder", body: "Message" };
    }
    return undefined;
  };

  const sourceSelect = (a: Extract<Action, { source: string }>, extra?: (id: string) => Partial<Action>) => (
    <Prop label="Into">
      <select value={a.source} onChange={(e) => onChange({ ...a, source: e.target.value, ...(extra?.(e.target.value) ?? {}) } as Action)}>
        {schema.dataSources.map((d) => <option key={d.id} value={d.id}>{d.id}</option>)}
      </select>
    </Prop>
  );

  return (
    <>
      <Prop label={label}>
        <select value={kind} onChange={(e) => onChange(start(e.target.value))}>
          {ACTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
        </select>
      </Prop>
      {action?.action === "navigate" ? (
        <Prop label="Screen">
          <select value={action.screen} onChange={(e) => onChange({ ...action, screen: e.target.value })}>
            {schema.screens.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </Prop>
      ) : null}
      {action?.action === "createRecord" ? (
        <>
          {schema.dataSources.length ? sourceSelect(action, (id) => ({ values: valuesFor(id) })) : <p className="small muted">Add a table in the Data panel first.</p>}
          <label className="checkline">
            <input type="checkbox" checked={Boolean(action.goBackAfter)} onChange={(e) => onChange({ ...action, goBackAfter: e.target.checked || undefined })} />
            Go back after saving
          </label>
          <p className="small muted">Each field takes the value of the text field with the same “Saves as” name.</p>
        </>
      ) : null}
      {action?.action === "updateRecord" ? (
        <>
          {schema.dataSources.length ? sourceSelect(action, (id) => ({ values: valuesFor(id) })) : null}
          <ValuesEditor values={action.values} onChange={(values) => onChange({ ...action, values })} />
          <p className="small muted">Updates the row the button sits in. Use $form.name for a text field, $item.name for the row's own value, or type a fixed value.</p>
        </>
      ) : null}
      {action?.action === "deleteRecord" && schema.dataSources.length ? sourceSelect(action) : null}
      {action?.action === "request" ? (
        <>
          <Prop label="API">
            <select value={action.source} onChange={(e) => onChange({ ...action, source: e.target.value })}>
              {schema.dataSources.filter((d) => d.provider === "rest").map((d) => <option key={d.id} value={d.id}>{d.id}</option>)}
            </select>
          </Prop>
          {!schema.dataSources.some((d) => d.provider === "rest") ? <p className="small muted">Add an API source in the Data panel first.</p> : null}
          <Prop label="Method">
            <select value={action.method} onChange={(e) => onChange({ ...action, method: e.target.value as typeof action.method })}>
              {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => <option key={m}>{m}</option>)}
            </select>
          </Prop>
          <Prop label="Path"><input placeholder="/orders/{item.id}/pay" value={action.path ?? ""} onChange={(e) => onChange({ ...action, path: e.target.value || undefined })} /></Prop>
          {action.method !== "GET" && action.method !== "DELETE" ? <ValuesEditor values={action.values} onChange={(values) => onChange({ ...action, values })} /> : null}
          <Prop label="On success"><input placeholder="Message, optional" value={action.successMessage ?? ""} onChange={(e) => onChange({ ...action, successMessage: e.target.value || undefined })} /></Prop>
          <label className="checkline">
            <input type="checkbox" checked={Boolean(action.goBackAfter)} onChange={(e) => onChange({ ...action, goBackAfter: e.target.checked || undefined })} />
            Go back after it succeeds
          </label>
          <p className="small muted">The path is added to the API address. {"{item.id}"} and {"{form.name}"} are filled in. Errors from the API are shown as a message.</p>
        </>
      ) : null}
      {action && ["signIn", "backupNow", "restoreBackup"].includes(action.action) && !(action.action === "signIn" ? schema.app.auth?.google?.enabled : schema.app.backup?.googleDrive) ? (
        <p className="small muted">Turn this on under Screens and app, Sign-in and backup.</p>
      ) : null}
      {action?.action === "showToast" ? <Prop label="Message"><input value={action.message} onChange={(e) => onChange({ ...action, message: e.target.value })} /></Prop> : null}
      {action?.action === "openUrl" ? <Prop label="Link"><input value={action.url} onChange={(e) => onChange({ ...action, url: e.target.value })} /></Prop> : null}
      {action?.action === "notify" ? (
        <>
          <Prop label="Title"><input value={action.title} onChange={(e) => onChange({ ...action, title: e.target.value })} /></Prop>
          <Prop label="Body"><input value={action.body} onChange={(e) => onChange({ ...action, body: e.target.value })} /></Prop>
        </>
      ) : null}
    </>
  );
}
