"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Icon } from "../icons";
import { prettyRef, type PickGroup } from "./fields";

/** The values the picker offers, set once by the workflow editor. */
export const PickContext = createContext<PickGroup[]>([]);

/** A text box where a value can be typed, or picked from the form, earlier steps, the user and so on. */
export function ValueInput({ value, onChange, placeholder, label, mono = true }: { value: string; onChange(v: string): void; placeholder?: string; label: string; mono?: boolean }) {
  const groups = useContext(PickContext);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const insert = (token: string) => {
    const el = input.current;
    // An empty box, or a box that only holds one picked value, is replaced; otherwise the value goes in at the cursor.
    if (!value || /^\{\{[^{}]+\}\}$/.test(value) || !el) onChange(token);
    else {
      const at = el.selectionStart ?? value.length;
      onChange(value.slice(0, at) + token + value.slice(el.selectionEnd ?? at));
    }
    setOpen(false);
  };

  const whole = /^\{\{[^{}]+\}\}$/.test(value);
  return (
    <div className="vin" ref={box}>
      {whole ? (
        <button type="button" className="vin-chip" title="Change" onClick={() => onChange("")}>
          {prettyRef(value)}
          <Icon name="close" size={12} />
        </button>
      ) : (
        <input ref={input} aria-label={label} className={mono ? "mono" : undefined} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
      <button type="button" className="quiet icon vin-pick" title="Pick a value" aria-label={`Pick a value for ${label}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="plus" size={14} />
      </button>
      {open ? (
        <div className="vin-menu" role="menu">
          {groups.length ? (
            groups.map((g) => (
              <div key={g.title}>
                <div className="vin-group">{g.title}</div>
                {g.items.map((it) => (
                  <button type="button" role="menuitem" key={it.value} onClick={() => insert(it.value)}>
                    {it.label}
                  </button>
                ))}
              </div>
            ))
          ) : (
            <div className="small muted" style={{ padding: 8 }}>Add fields with a “Saves as” name to the screen first.</div>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Rows of name → value, for an API body, query or headers. */
export function KeyValues({ value, onChange, keyLabel = "name", valueLabel = "value", fixedKeys }: { value?: Record<string, unknown>; onChange(v?: Record<string, string>): void; keyLabel?: string; valueLabel?: string; fixedKeys?: string[] }) {
  const rows = Object.entries(value ?? {}).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)] as [string, string]);
  for (const k of fixedKeys ?? []) if (!rows.some((r) => r[0] === k)) rows.push([k, ""]);
  const set = (next: [string, string][]) => {
    const kept = next.filter(([k, v]) => k && (v !== "" || !fixedKeys?.includes(k)));
    onChange(kept.length ? Object.fromEntries(kept) : undefined);
  };
  return (
    <div className="kv2">
      {rows.map(([k, v], i) => (
        <div key={i} className="kv2-row">
          {fixedKeys?.includes(k) ? (
            <span className="mono kv2-key" title={k}>{k}</span>
          ) : (
            <input aria-label={keyLabel} className="mono" placeholder={keyLabel} value={k} onChange={(e) => set(rows.map((r, j) => (j === i ? [e.target.value.replace(/[^A-Za-z0-9_.-]/g, ""), r[1]] : r)))} />
          )}
          <ValueInput label={`${valueLabel} of ${k || "row"}`} value={v} onChange={(nv) => set(rows.map((r, j) => (j === i ? [r[0], nv] : r)))} />
          {fixedKeys?.includes(k) ? <span /> : (
            <button type="button" className="quiet icon" aria-label={`Remove ${k}`} onClick={() => set(rows.filter((_, j) => j !== i))}>
              <Icon name="close" size={14} />
            </button>
          )}
        </div>
      ))}
      <button type="button" className="quiet" style={{ justifySelf: "start" }} onClick={() => set([...rows, [`${keyLabel}${rows.length + 1}`, ""]])}>
        <Icon name="plus" size={14} /> Add {keyLabel}
      </button>
    </div>
  );
}
