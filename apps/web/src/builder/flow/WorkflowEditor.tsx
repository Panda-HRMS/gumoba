"use client";

import { Fragment, useMemo, useState, type DragEvent, type ReactNode } from "react";
import {
  STEP_LABEL,
  flatten,
  runWorkflow,
  savedNames,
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
import { pathParams } from "./EndpointEditor";
import { checkNames, formFields, pickGroups, prettyRef } from "./fields";
import { httpViaServer } from "./http";
import { JsonView } from "./JsonView";
import { example, find, insert, make, move, reId, remove, slotOf, update, type Slot } from "./steps";
import { KeyValues, PickContext, ValueInput } from "./ValueInput";

type Mode = "press" | "check";
type Props = { schema: AppSchema; root: Node; node: Node; mode: Mode; value?: Workflow; onChange(wf: Workflow | undefined): void; onClose(): void; onOpenApi(): void };
type Drag = { kind: "new"; step: StepKind } | { kind: "move"; id: string };

const MIME = "application/x-gumoba-step";
type Cat = "check" | "logic" | "show";
const CAT: Record<StepKind, Cat> = {
  validate: "check",
  callApi: "logic",
  if: "logic",
  setValue: "logic",
  forEach: "logic",
  wait: "logic",
  stop: "logic",
  action: "logic",
  message: "show",
  confirm: "check",
  navigate: "show",
  goBack: "show",
  clearForm: "show",
  refresh: "show",
};
const PALETTE: { title: string; kinds: StepKind[] }[] = [
  { title: "Check", kinds: ["validate", "confirm"] },
  { title: "Logic", kinds: ["callApi", "if", "setValue", "forEach", "wait", "stop"] },
  { title: "Show", kinds: ["message", "navigate", "goBack", "clearForm", "refresh", "action"] },
];
const PALETTE_LABEL: Partial<Record<StepKind, string>> = { message: "Success / failure / toast", setValue: "Set value (form, app, variable)", stop: "Stop here" };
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

export function WorkflowEditor({ schema, root, node, mode, value, onChange, onClose, onOpenApi }: Props) {
  const wf: Workflow = value ?? { steps: [] };
  const steps = wf.steps;
  const [selected, setSelected] = useState<string | null>(steps[0]?.id ?? null);
  const [view, setView] = useState<"canvas" | "list">("canvas");
  const [side, setSide] = useState<"block" | "run">("block");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const fields = formFields(root).map((f) => f.name);
  const saved = useMemo(() => [...new Set([...checkNames(root), ...savedNames(steps)])], [root, steps]);
  const groups = useMemo(() => pickGroups(schema, root, steps), [schema, root, steps]);
  const sel = selected ? find(steps, selected) : undefined;
  const lib = schema.api;
  const title = mode === "check" ? `When “${node.props?.label ?? node.props?.name ?? "field"}” is filled or scanned` : `When “${node.props?.label ?? "Button"}” is tapped`;

  const setSteps = (next: Step[]) => onChange({ ...wf, steps: next });
  const ctx = { schema, fields, saved };

  const dropAt = (slot: Slot, d: Drag | null) => {
    setOver(null);
    setDrag(null);
    if (!d) return;
    if (d.kind === "new") {
      const s = make(d.step, ctx);
      setSteps(insert(steps, slot, s));
      setSelected(s.id);
      setSide("block");
    } else setSteps(move(steps, d.id, slot));
  };

  const addByClick = (kind: StepKind) => {
    const s = make(kind, ctx);
    const at = selected ? slotOf(steps, selected) : undefined;
    setSteps(insert(steps, at ? { ...at, index: at.index + 1 } : { parent: null, branch: "steps", index: steps.length }, s));
    setSelected(s.id);
    setSide("block");
  };

  const readDrag = (e: DragEvent): Drag | null => {
    try {
      return drag ?? (JSON.parse(e.dataTransfer.getData(MIME)) as Drag);
    } catch {
      return null;
    }
  };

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
      className={`wf-block c-${CAT[s.kind]}${selected === s.id ? " sel" : ""}`}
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
        if (e.key === "Enter" || e.key === " ") setSelected(s.id);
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

  return (
    <PickContext.Provider value={groups}>
      <div className="ov" role="dialog" aria-modal="true" aria-label="Workflow">
        <header className="ov-head">
          <b>Workflow</b>
          <span className="muted">/</span>
          <span>{title}</span>
          <span style={{ flex: 1 }} />
          <div className="seg">
            <button className={view === "canvas" ? "on" : ""} onClick={() => setView("canvas")}>Blocks</button>
            <button className={view === "list" ? "on" : ""} onClick={() => setView("list")}>List</button>
          </div>
          <button className="ghost" onClick={() => setSide("run")}><Icon name="play" size={14} /> Run workflow</button>
          <button onClick={onClose}>Done</button>
        </header>

        <div className="ov-body wf">
          <aside className="wf-pal" aria-label="Blocks">
            <div className="small muted">Drag a block onto the flow, or click to add it after the selected block.</div>
            {PALETTE.map((g) => (
              <div key={g.title} className="grid" style={{ gap: 6 }}>
                <div className="group-title">{g.title}</div>
                {g.kinds.map((k) => (
                  <button
                    key={k}
                    className={`wf-pal-item c-${CAT[k]}`}
                    draggable
                    onDragStart={(e) => {
                      const d: Drag = { kind: "new", step: k };
                      e.dataTransfer.setData(MIME, JSON.stringify(d));
                      e.dataTransfer.effectAllowed = "copy";
                      setDrag(d);
                    }}
                    onDragEnd={() => {
                      setDrag(null);
                      setOver(null);
                    }}
                    onClick={() => addByClick(k)}
                  >
                    <span className="dot" />
                    {PALETTE_LABEL[k] ?? STEP_LABEL[k]}
                  </button>
                ))}
              </div>
            ))}
          </aside>

          <main className={view === "canvas" ? "wf-canvas" : "wf-outline"} onClick={() => setSelected(null)}>
            {view === "canvas" ? (
              <div className="wf-flow">
                <div className="wf-start">
                  {title}
                  {mode === "press" ? ` · loading: ${wf.loading === "modal" ? "pop-up" : wf.loading === "none" ? "none" : "spinner in button"}` : " · ✓ or ✗ under the field"}
                </div>
                <div className="wf-line" />
                {list(steps, null, "steps", "Drag the first block here")}
                {!steps.length ? (
                  <button className="ghost" style={{ marginTop: 18 }} onClick={(e) => (e.stopPropagation(), setSteps(example(lib, fields, mode)))}>
                    Start from an example
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="wf-rows">
                <div className="wf-row-start">{title}</div>
                {steps.length ? outline(steps, 0, null, "steps") : <p className="muted small" style={{ padding: 12 }}>No steps yet. Click a block on the left to add it.</p>}
              </div>
            )}
          </main>

          <aside className="wf-side">
            <div className="tabs2" role="tablist">
              <button role="tab" aria-selected={side === "block"} className={side === "block" ? "on" : ""} onClick={() => setSide("block")}>Block</button>
              <button role="tab" aria-selected={side === "run"} className={side === "run" ? "on" : ""} onClick={() => setSide("run")}>Run</button>
            </div>
            {side === "block" ? (
              sel ? (
                <Settings key={sel.id} s={sel} schema={schema} fields={fields} saved={saved} onChange={(n) => setSteps(update(steps, sel.id, () => n))} onOpenApi={onOpenApi} onDuplicate={() => {
                  const at = slotOf(steps, sel.id)!;
                  const copy = reId(sel);
                  setSteps(insert(steps, { ...at, index: at.index + 1 }, copy));
                  setSelected(copy.id);
                }} />
              ) : (
                <FlowSettings wf={wf} mode={mode} onChange={onChange} count={flatten(steps).length} />
              )
            ) : (
              <RunPanel schema={schema} root={root} wf={wf} mode={mode} fields={fields} saved={saved} onSelect={(id) => setSelected(id)} />
            )}
          </aside>
        </div>
      </div>
    </PickContext.Provider>
  );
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
      return t(<>{s.target}.{s.name}</>, <>= {prettyRef(s.value) || "empty"}</>);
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

function Settings({ s, schema, fields, saved, onChange, onOpenApi, onDuplicate }: { s: Step; schema: AppSchema; fields: string[]; saved: string[]; onChange(s: Step): void; onOpenApi(): void; onDuplicate(): void }) {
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
          <F label="Value"><ValueInput label="Value" value={s.value} onChange={(v) => onChange({ ...s, value: v })} /></F>
        </>
      );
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
