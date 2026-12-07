"use client";

import { useId } from "react";
import { Ion } from "./icons";
import { ALL_IONICONS } from "./ionicon-names";

const KNOWN = new Set(ALL_IONICONS);

/** Text field with every Ionicons name as a suggestion and a preview of the chosen icon. */
export function IconInput({ value, onChange, placeholder = "home-outline", label }: { value?: string; onChange(v: string | undefined): void; placeholder?: string; label?: string }) {
  const id = useId();
  const unknown = Boolean(value) && !KNOWN.has(value!);
  return (
    <span className="icon-input">
      <span className="icon-input-preview" aria-hidden>{value && !unknown ? <Ion name={value} size={18} /> : null}</span>
      <input
        list={id}
        aria-label={label ?? "Icon"}
        aria-invalid={unknown || undefined}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.trim() || undefined)}
      />
      <datalist id={id}>{ALL_IONICONS.map((i) => <option key={i} value={i} />)}</datalist>
      {unknown ? <span className="small" style={{ color: "var(--bad)", gridColumn: "1 / -1" }}>Not an Ionicons name. Pick one from the list.</span> : null}
    </span>
  );
}
