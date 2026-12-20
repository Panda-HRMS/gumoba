"use client";

import { useEffect, useState } from "react";
import { buildCall, readAnswer, templateRefs, type ApiEndpoint, type ApiLibrary, type ApiResult, type HttpCall, type Scope } from "@builder/schema";
import { Icon } from "../icons";
import { httpViaServer } from "./http";
import { JsonView } from "./JsonView";
import { KeyValues } from "./ValueInput";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type Tab = "params" | "query" | "headers" | "body";
type PickTarget = "messagePath" | "errorPath" | "dataPath" | "success";

export const pathParams = (path: string) => [...path.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((m) => m[1]);

/** Builds a scope from test values such as { "form.code": "A1", "app.token": "x" }. */
function sampleScope(sample: Record<string, string>): Scope {
  const scope: Scope = { form: {}, params: {}, app: {}, vars: {}, user: {} };
  for (const [k, v] of Object.entries(sample)) {
    const [head, ...rest] = k.split(".");
    if (!rest.length) continue;
    const root = head === "form" ? scope.form : head === "app" ? scope.app : head === "params" ? scope.params : head === "user" ? (scope.user as Record<string, unknown>) : (scope.vars[head] ??= {});
    let o = root as Record<string, any>;
    rest.slice(0, -1).forEach((p) => (o = o[p] ??= {}));
    o[rest[rest.length - 1]] = v;
  }
  return scope;
}

export function EndpointEditor({ lib, endpoint, taken, onChange, onClose, onRemove }: { lib: ApiLibrary; endpoint: ApiEndpoint; taken: string[]; onChange(e: ApiEndpoint): void; onClose(): void; onRemove(): void }) {
  const ep = endpoint;
  const [tab, setTab] = useState<Tab>(pathParams(ep.path).length ? "params" : ep.method === "GET" ? "query" : "body");
  const [busy, setBusy] = useState(false);
  const [run, setRun] = useState<{ call: HttpCall; result: ApiResult } | null>(null);
  const [pick, setPick] = useState<PickTarget>("messagePath");
  const set = (patch: Partial<ApiEndpoint>) => onChange({ ...ep, ...patch });
  const params = pathParams(ep.path);
  const hasBody = ep.method !== "GET" && ep.method !== "DELETE";
  const [name, setName] = useState(ep.id);
  useEffect(() => setName(ep.id), [ep.id]);
  const nameTaken = taken.includes(name);
  const nameBad = !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
  const commitName = () => {
    if (!nameTaken && !nameBad && name !== ep.id) set({ id: name });
    else setName(ep.id);
  };

  // Every value the test needs: path params, plus {{...}} used in this endpoint and the shared headers.
  const refs = [
    ...params,
    ...[...Object.values(ep.query ?? {}), ...Object.values(ep.headers ?? {}), ...Object.values(lib.headers ?? {}), ...Object.values(ep.body ?? {}).map(String)].flatMap((v) => templateRefs(String(v))),
  ].filter((v, i, a) => a.indexOf(v) === i && !/^(now|today)$/.test(v));
  const sample = ep.sample ?? {};

  const test = async () => {
    setBusy(true);
    const scope = sampleScope(sample);
    const call = buildCall(lib, ep, { params: Object.fromEntries(params.map((p) => [p, sample[p] ?? ""])) }, scope);
    const t0 = Date.now();
    const answer = await httpViaServer(call);
    setRun({ call, result: readAnswer(lib, ep, answer, answer.ms ?? Date.now() - t0) });
    setBusy(false);
  };

  const usePath = (path: string, v: unknown) => {
    if (pick === "success") set({ success: { field: path, equals: typeof v === "boolean" || typeof v === "number" ? v : String(v) } });
    else set({ [pick]: path } as Partial<ApiEndpoint>);
  };

  // Esc closes this editor (changes are already kept).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "Escape" && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);

  const r = run?.result;
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-label={`Endpoint ${ep.id}`}>
      <header className="ov-head">
        <button className="quiet icon" onClick={onClose} title="Close (Esc)" aria-label="Close the endpoint"><Icon name="close" size={18} /></button>
        <b>API</b>
        <span className="muted">/</span>
        <span>{ep.id}</span>
        <span style={{ flex: 1 }} />
        <button className="danger" onClick={onRemove}><Icon name="trash" size={14} /> Delete endpoint</button>
        <span className="small muted">Changes are kept as you type</span>
        <button className="solid" onClick={onClose}>Done</button>
      </header>
      <div className="ov-body ep">
        <main className="ep-main">
          <section className="card2">
            <div className="ep-line">
              <label className="fld" style={{ flex: "1 1 180px" }}>
                <span>Name</span>
                <input
                  className="mono"
                  value={name}
                  aria-invalid={nameTaken || nameBad}
                  onChange={(e) => setName(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))}
                  onBlur={commitName}
                  onKeyDown={(e) => e.key === "Enter" && commitName()}
                />
                {nameTaken ? <em className="bad small">Another endpoint has this name</em> : nameBad ? <em className="bad small">Start with a letter; letters, digits and _ only</em> : null}
              </label>
              <label className="fld" style={{ flex: "0 0 110px" }}>
                <span>Method</span>
                <select value={ep.method} onChange={(e) => set({ method: e.target.value as ApiEndpoint["method"] })}>
                  {METHODS.map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
              <label className="fld" style={{ flex: "2 1 260px" }}>
                <span>Path</span>
                <input className="mono" value={ep.path} placeholder="/items/{code}" onChange={(e) => set({ path: e.target.value })} />
              </label>
            </div>
            <p className="small muted" style={{ margin: 0 }}>
              Sent to <code>{(lib.baseUrl ?? "(set a base URL)").replace(/\/+$/, "")}{ep.path.startsWith("http") ? "" : ep.path}</code>. Put a name in braces, like <code>{"{code}"}</code>, for a value each workflow fills in.
            </p>
            <div className="tabs2" role="tablist">
              {(["params", "query", "headers", ...(hasBody ? (["body"] as const) : [])] as Tab[]).map((t) => (
                <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
                  {t === "params" ? `Path values (${params.length})` : t === "query" ? "Query" : t === "headers" ? "Headers" : "Body"}
                </button>
              ))}
            </div>
            {tab === "params" ? (
              params.length ? (
                <p className="small muted" style={{ margin: 0 }}>
                  {params.map((p) => <code key={p} style={{ marginRight: 8 }}>{`{${p}}`}</code>)} — each workflow that calls this endpoint picks the value, for example from a form field.
                </p>
              ) : (
                <p className="small muted" style={{ margin: 0 }}>This path has no values in braces.</p>
              )
            ) : null}
            {tab === "query" ? <KeyValues keyLabel="key" value={ep.query} onChange={(query) => set({ query })} /> : null}
            {tab === "headers" ? (
              <>
                <KeyValues keyLabel="header" value={ep.headers} onChange={(headers) => set({ headers })} />
                <p className="small muted" style={{ margin: 0 }}>Added to the shared headers from the API panel.</p>
              </>
            ) : null}
            {tab === "body" ? (
              <>
                <KeyValues keyLabel="field" value={ep.body as Record<string, string>} onChange={(body) => set({ body })} />
                <p className="small muted" style={{ margin: 0 }}>Fixed fields sent every time. Workflows add their own fields on top.</p>
              </>
            ) : null}
          </section>

          <section className="card2">
            <h3>When is it a success?</h3>
            <label className="checkline"><input type="checkbox" checked disabled /> HTTP status is 2xx</label>
            <div className="ep-line" style={{ alignItems: "center" }}>
              <label className="checkline" style={{ margin: 0 }}>
                <input type="checkbox" checked={Boolean(ep.success?.field)} onChange={(e) => set({ success: e.target.checked ? { field: "status", equals: true } : undefined })} />
                and body field
              </label>
              <input className="mono" aria-label="Body field" style={{ width: 140 }} disabled={!ep.success?.field} value={ep.success?.field ?? ""} placeholder="status" onChange={(e) => set({ success: { ...ep.success, field: e.target.value } })} />
              <span>equals</span>
              <input
                className="mono"
                aria-label="Value"
                style={{ width: 110 }}
                disabled={!ep.success?.field}
                value={ep.success?.equals === undefined ? "" : String(ep.success.equals)}
                placeholder="true"
                onChange={(e) => {
                  const v = e.target.value;
                  set({ success: { ...ep.success, equals: v === "true" ? true : v === "false" ? false : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v } });
                }}
              />
            </div>
            {lib.success?.field && !ep.success ? <p className="small muted" style={{ margin: 0 }}>Uses the shared rule: <code>{lib.success.field}</code> equals <code>{String(lib.success.equals ?? true)}</code>.</p> : null}
            <div className="ep-grid">
              {(
                [
                  ["messagePath", "Success message", lib.messagePath ?? "message"],
                  ["errorPath", "Failure message", lib.errorPath ?? "found by itself"],
                  ["dataPath", "Data", lib.dataPath ?? "data, or the whole answer"],
                ] as const
              ).map(([k, label, ph]) => (
                <label key={k} className="fld">
                  <span>{label}</span>
                  <input className="mono" value={ep[k] ?? ""} placeholder={ph} onChange={(e) => set({ [k]: e.target.value || undefined } as Partial<ApiEndpoint>)} />
                </label>
              ))}
            </div>
            <p className="small muted" style={{ margin: 0 }}>Tip: run a test, then click a value in the answer to fill these in.</p>
          </section>
        </main>

        <aside className="card2 ep-test">
          <h3>Test</h3>
          {refs.length ? (
            refs.map((k) => (
              <label key={k} className="fld">
                <span className="mono">{params.includes(k) ? `{${k}}` : k}</span>
                <input className="mono" value={sample[k] ?? ""} onChange={(e) => set({ sample: { ...sample, [k]: e.target.value } })} />
              </label>
            ))
          ) : (
            <p className="small muted" style={{ margin: 0 }}>No values needed.</p>
          )}
          <button disabled={busy || !lib.baseUrl && !/^https?:\/\//.test(ep.path)} onClick={test}>
            <Icon name="play" size={14} /> {busy ? "Sending…" : "Run test"}
          </button>
          {run ? (
            <>
              <div className="ep-status">
                <span className={`pill ${r?.ok ? "good" : "bad"}`}>{r?.status ?? "No answer"}</span>
                <span className="muted small">{r?.ms} ms</span>
                <span className={`small ${r?.ok ? "good" : "bad"}`}>{r?.ok ? "Success rule passed" : r?.error}</span>
              </div>
              <div className="small muted mono" style={{ wordBreak: "break-all" }}>{run.call.method} {run.call.url}</div>
              {r?.ok && r.message ? <div className="small">Message: <b>{r.message}</b></div> : null}
              <div className="ep-pick">
                <span className="small muted">Click a value to use it as</span>
                <select value={pick} onChange={(e) => setPick(e.target.value as PickTarget)} aria-label="Use clicked value as">
                  <option value="messagePath">Success message</option>
                  <option value="errorPath">Failure message</option>
                  <option value="dataPath">Data</option>
                  <option value="success">Success rule field</option>
                </select>
              </div>
              <JsonView value={r?.body} onPick={usePath} highlight={[ep.messagePath ?? "", ep.errorPath ?? "", ep.dataPath ?? "", ep.success?.field ?? ""]} />
            </>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
