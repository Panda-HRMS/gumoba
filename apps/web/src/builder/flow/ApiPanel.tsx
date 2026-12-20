"use client";

import { useState } from "react";
import type { ApiEndpoint, ApiLibrary, AppSchema } from "@builder/schema";
import { Icon } from "../icons";
import { EndpointEditor } from "./EndpointEditor";
import { renameEndpoint } from "./fields";
import { KeyValues, PickContext } from "./ValueInput";

const EMPTY: ApiLibrary = { endpoints: [] };

export function MethodTag({ method }: { method: string }) {
  return <span className={`mtag m-${method.toLowerCase()}`}>{method}</span>;
}

/** The app's own API: one base address and shared headers, then named endpoints that workflows call. */
export function ApiPanel({ schema, onChange }: { schema: AppSchema; onChange(s: AppSchema): void }) {
  const lib = schema.api ?? EMPTY;
  const [open, setOpen] = useState<number | null>(null);
  const set = (next: ApiLibrary) => onChange({ ...schema, api: next });
  const setEp = (i: number, e: ApiEndpoint) => {
    const old = lib.endpoints[i].id;
    // A rename also updates every workflow that calls the endpoint. The editor only sends free, valid names.
    const base = e.id !== old ? renameEndpoint(schema, old, e.id) : schema;
    onChange({ ...base, api: { ...lib, endpoints: lib.endpoints.map((x, j) => (j === i ? e : x)) } });
  };

  const add = () => {
    let n = lib.endpoints.length + 1;
    while (lib.endpoints.some((e) => e.id === `endpoint${n}`)) n++;
    set({ ...lib, endpoints: [...lib.endpoints, { id: `endpoint${n}`, method: "GET", path: "/" }] });
    setOpen(lib.endpoints.length);
  };

  return (
    <>
      <label className="fld">
        <span>Base URL</span>
        <input
          className="mono"
          placeholder="https://api.yourshop.com"
          value={lib.baseUrl ?? ""}
          onChange={(e) => set({ ...lib, baseUrl: e.target.value.trim() || undefined })}
        />
        {lib.baseUrl && !/^https?:\/\//.test(lib.baseUrl) ? <em className="bad small">Start with https:// or http://</em> : null}
        {lib.baseUrl?.startsWith("http://") ? <em className="small muted">Plain http works, but anyone on the network can read it. Use https for real users.</em> : null}
      </label>

      <div className="fld">
        <span>Headers for every call</span>
        <PickContext.Provider value={[{ title: "Saved in the app", items: [{ label: "token", value: "{{app.token}}" }] }]}>
          <KeyValues keyLabel="header" value={lib.headers} onChange={(headers) => set({ ...lib, headers })} />
        </PickContext.Provider>
        <em className="small muted">
          For a login token: a login workflow saves it with “Set value → app.token”, and here you send <code>Authorization</code> = <code>Bearer {"{{app.token}}"}</code>. A fixed key typed here is inside the app, so anyone with the app can read it.
        </em>
      </div>

      <div className="fld">
        <span>Endpoints</span>
        <div className="ep-list">
          {lib.endpoints.map((e, i) => (
            <button key={i} className="ep-item" onClick={() => setOpen(i)}>
              <MethodTag method={e.method} />
              <b>{e.id}</b>
              <span className="mono small muted">{e.path}</span>
            </button>
          ))}
          <button className="ep-add" onClick={add}>
            <Icon name="plus" size={14} /> New endpoint
          </button>
        </div>
      </div>

      <details className="small">
        <summary>Shared rules</summary>
        <div className="grid" style={{ gap: 8, marginTop: 8 }}>
          <label className="fld">
            <span>Success field (optional)</span>
            <div className="pair">
              <input className="mono" placeholder="status" aria-label="Success field" value={lib.success?.field ?? ""} onChange={(e) => set({ ...lib, success: e.target.value ? { ...lib.success, field: e.target.value } : undefined })} />
              <input
                className="mono"
                placeholder="true"
                aria-label="Equals"
                value={lib.success?.equals === undefined ? "" : String(lib.success.equals)}
                onChange={(e) => {
                  const v = e.target.value;
                  set({ ...lib, success: { ...lib.success, equals: v === "true" ? true : v === "false" ? false : v || undefined } });
                }}
              />
            </div>
          </label>
          <label className="fld"><span>Message path</span><input className="mono" placeholder="message" value={lib.messagePath ?? ""} onChange={(e) => set({ ...lib, messagePath: e.target.value || undefined })} /></label>
          <label className="fld"><span>Error path</span><input className="mono" placeholder="error.message" value={lib.errorPath ?? ""} onChange={(e) => set({ ...lib, errorPath: e.target.value || undefined })} /></label>
          <label className="fld"><span>Timeout (seconds)</span><input type="number" min={1} max={120} value={lib.timeoutSeconds ?? ""} placeholder="20" onChange={(e) => set({ ...lib, timeoutSeconds: e.target.value ? Number(e.target.value) : undefined })} /></label>
        </div>
      </details>

      {open !== null && lib.endpoints[open] ? (
        <EndpointEditor
          lib={lib}
          endpoint={lib.endpoints[open]}
          taken={lib.endpoints.filter((_, j) => j !== open).map((e) => e.id)}
          onChange={(e) => setEp(open, e)}
          onClose={() => setOpen(null)}
          onRemove={() => {
            set({ ...lib, endpoints: lib.endpoints.filter((_, j) => j !== open) });
            setOpen(null);
          }}
        />
      ) : null}
    </>
  );
}
