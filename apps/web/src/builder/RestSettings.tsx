"use client";

import { useState } from "react";
import type { ApiConfig, DataSource, Endpoint } from "@builder/schema";
import { api, errorText } from "@/lib/api";
import { Icon } from "./icons";

type Field = NonNullable<DataSource["fields"]>[number];
type TestResult =
  | { ok: false; error: string }
  | { ok: true; status: number; statusText: string; ms: number; location: string | null; json?: unknown; text?: string };

const pick = (v: unknown, path?: string) => (path ? path.split(".").reduce<any>((o, k) => (o == null ? undefined : o[k]), v) : v);

/** Paths inside a JSON answer that hold an array of objects, e.g. "data.items". */
function listPaths(v: unknown, prefix = "", depth = 0): string[] {
  if (Array.isArray(v)) return v.length && typeof v[0] === "object" ? [prefix] : [];
  if (!v || typeof v !== "object" || depth > 3) return [];
  return Object.entries(v).flatMap(([k, x]) => listPaths(x, prefix ? `${prefix}.${k}` : k, depth + 1));
}

function fieldsOf(row: Record<string, unknown>): Field[] {
  return Object.entries(row)
    .filter(([k, v]) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) && (v === null || typeof v !== "object"))
    .slice(0, 40)
    .map(([name, v]) => ({
      name,
      type:
        typeof v === "number" ? "number" : typeof v === "boolean" ? "boolean" : typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? "date" : typeof v === "string" && /^https:\/\/.+\.(png|jpe?g|webp|gif)(\?|$)/i.test(v) ? "image" : "text",
    }));
}

const statusClass = (s: number) => (s < 300 ? "s2" : s < 400 ? "s3" : s < 500 ? "s4" : "s5");
const STATUS_HINT: Record<string, string> = {
  s2: "Works.",
  s3: "The API redirects. The app follows 301, 302, 307 and 308 by itself; other 3xx answers fail. Using the final address is faster.",
  s4: "The API refused the request. Check the address and the headers (an API key usually goes in a header).",
  s5: "The API itself has an error. The app retries reading 2 times, then shows a message.",
};

function KeyValues({ label, value, onChange, keyHint, valueHint }: { label: string; value?: Record<string, string>; onChange(v?: Record<string, string>): void; keyHint: string; valueHint: string }) {
  const rows = Object.entries(value ?? {});
  const set = (next: [string, string][]) => onChange(next.length ? Object.fromEntries(next) : undefined);
  return (
    <div className="kv">
      <div className="small muted">{label}</div>
      {rows.map(([k, v], i) => (
        <div key={i} className="kv-row">
          <input aria-label={`${label} name`} placeholder={keyHint} value={k} onChange={(e) => set(rows.map((r, j) => (j === i ? [e.target.value.replace(/[^A-Za-z0-9_-]/g, ""), r[1]] : r)))} />
          <input aria-label={`${label} value`} placeholder={valueHint} value={v} onChange={(e) => set(rows.map((r, j) => (j === i ? [r[0], e.target.value] : r)))} />
          <button className="quiet icon" aria-label={`Remove ${k}`} title="Remove" onClick={() => set(rows.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button>
        </div>
      ))}
      <button className="quiet" style={{ justifySelf: "start" }} onClick={() => set([...rows, [rows.length ? "" : keyHint, ""]])}>
        <Icon name="plus" size={14} /> {label.replace(/s$/, "")}
      </button>
    </div>
  );
}

export function RestSettings({ source: d, onChange }: { source: DataSource; onChange(d: DataSource): void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [showBody, setShowBody] = useState(false);
  const cfg: ApiConfig = d.api ?? {};

  const setApi = (patch: Partial<ApiConfig>) => {
    const next = { ...cfg, ...patch };
    for (const k of Object.keys(next) as (keyof ApiConfig)[]) if (next[k] === undefined || next[k] === "") delete next[k];
    onChange({ ...d, api: Object.keys(next).length ? next : undefined });
  };
  const setEp = (op: "list" | "create" | "update" | "remove", patch: Partial<Endpoint>) => {
    const ep = { ...cfg[op], ...patch };
    for (const k of Object.keys(ep) as (keyof Endpoint)[]) if (!ep[k]) delete ep[k];
    setApi({ [op]: Object.keys(ep).length ? ep : undefined });
  };

  const test = async () => {
    if (!d.url) return;
    setBusy(true);
    setResult(null);
    try {
      let url = d.url;
      if (cfg.list?.path) url = /^https:\/\//.test(cfg.list.path) ? cfg.list.path : d.url.replace(/\/+$/, "") + (cfg.list.path.startsWith("/") ? "" : "/") + cfg.list.path;
      if (cfg.query) url += (url.includes("?") ? "&" : "?") + new URLSearchParams(cfg.query).toString();
      setResult(await api<TestResult>("/tools/http-test", { method: "POST", body: { method: "GET", url, headers: cfg.headers } }));
    } catch (e) {
      setResult({ ok: false, error: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const listPath = cfg.list?.responsePath ?? d.responsePath;
  const okJson = result?.ok && result.status < 300 ? result.json : undefined;
  const found = okJson !== undefined ? pick(okJson, listPath) : undefined;
  const rows = Array.isArray(found) ? found : null;
  const candidates = okJson !== undefined && !rows ? listPaths(okJson) : [];
  const detected = rows?.[0] && typeof rows[0] === "object" ? fieldsOf(rows[0] as Record<string, unknown>) : [];

  return (
    <div className="rest">
      <label>
        Address
        <input placeholder="https://api.example.com/products" value={d.url ?? ""} onChange={(e) => onChange({ ...d, url: e.target.value })} />
      </label>
      <label>
        List is at
        <input placeholder="Empty if the answer is the list itself" value={d.responsePath ?? ""} onChange={(e) => onChange({ ...d, responsePath: e.target.value || undefined })} />
      </label>
      <div className="pair">
        <label>
          ID field
          <input placeholder="id" value={cfg.idField ?? ""} onChange={(e) => setApi({ idField: e.target.value.trim() || undefined })} />
        </label>
        <label>
          Edit with
          <select value={cfg.update?.method ?? "PUT"} onChange={(e) => setEp("update", { method: e.target.value === "PUT" ? undefined : (e.target.value as "PATCH") })}>
            <option value="PUT">PUT</option>
            <option value="PATCH">PATCH</option>
          </select>
        </label>
      </div>

      <KeyValues label="Headers" keyHint="Authorization" valueHint="Bearer …" value={cfg.headers} onChange={(headers) => setApi({ headers })} />
      <p className="small muted">Headers are built into the app and anyone with the app can read them. Use a key meant for public apps, never a secret server key.</p>

      <details className="rest-more">
        <summary>Paths, query and retries</summary>
        <p className="small muted">By default the app uses GET address, POST address, PUT address/{"{id}"} and DELETE address/{"{id}"}. Change them only if your API differs.</p>
        {(
          [
            ["list", "Read list", "GET", ""],
            ["create", "Create", "POST", ""],
            ["update", "Edit", cfg.update?.method ?? "PUT", "/{id}"],
            ["remove", "Delete", "DELETE", "/{id}"],
          ] as const
        ).map(([op, label, method, def]) => (
          <label key={op}>
            {label} <span className="muted">({method})</span>
            <input placeholder={def || "same address"} value={cfg[op]?.path ?? ""} onChange={(e) => setEp(op, { path: e.target.value || undefined })} />
          </label>
        ))}
        <label>
          Wrap sent data in
          <input placeholder='e.g. data → {"data": {…}}' value={cfg.create?.bodyWrap ?? ""} onChange={(e) => { setEp("create", { bodyWrap: e.target.value || undefined }); setEp("update", { bodyWrap: e.target.value || undefined }); }} />
        </label>
        <KeyValues label="Query parameters" keyHint="limit" valueHint="50" value={cfg.query} onChange={(query) => setApi({ query })} />
        <div className="pair">
          <label>
            Timeout (s)
            <input type="number" min={1} max={120} placeholder="20" value={cfg.timeoutSeconds ?? ""} onChange={(e) => setApi({ timeoutSeconds: e.target.value ? Math.min(120, Math.max(1, Number(e.target.value))) : undefined })} />
          </label>
          <label>
            Retries
            <input type="number" min={0} max={5} placeholder="2" value={cfg.retries ?? ""} onChange={(e) => setApi({ retries: e.target.value === "" ? undefined : Math.min(5, Math.max(0, Number(e.target.value))) })} />
          </label>
        </div>
      </details>

      <button className="ghost" disabled={busy || !d.url?.startsWith("https://")} onClick={test}>
        {busy ? "Calling…" : "Test the list request"}
      </button>

      {result ? (
        <div className="rest-result" role="status">
          {!result.ok ? (
            <div className="alert error">{result.error}</div>
          ) : (
            <>
              <div className="row" style={{ gap: 8 }}>
                <span className={`http ${statusClass(result.status)}`}>{result.status}</span>
                <span className="small">{result.statusText}</span>
                <span className="small muted" style={{ marginLeft: "auto" }}>{result.ms} ms</span>
              </div>
              <p className="small muted" style={{ margin: 0 }}>
                {STATUS_HINT[statusClass(result.status)]}
                {result.location ? ` Goes to ${result.location}.` : ""}
              </p>
              {rows ? (
                <p className="small" style={{ margin: 0 }}>Found <b>{rows.length}</b> rows{listPath ? ` at "${listPath}"` : ""}.</p>
              ) : okJson !== undefined ? (
                <div className="small">
                  No list {listPath ? `at "${listPath}"` : "at the top level"}.
                  {candidates.length ? (
                    <> Lists found:{" "}
                      {candidates.map((c) => (
                        <button key={c} className="chip" onClick={() => onChange({ ...d, responsePath: c || undefined })}>{c || "(top level)"}</button>
                      ))}
                    </>
                  ) : null}
                </div>
              ) : null}
              {detected.length ? (
                <div className="small">
                  Fields: {detected.map((f) => f.name).join(", ")}{" "}
                  <button className="quiet" onClick={() => onChange({ ...d, fields: detected })}>Use these fields</button>
                </div>
              ) : null}
              {result.json !== undefined || result.text ? (
                <>
                  <button className="quiet" style={{ justifySelf: "start" }} onClick={() => setShowBody(!showBody)}>{showBody ? "Hide answer" : "Show answer"}</button>
                  {showBody ? <pre className="rest-body">{result.text ?? JSON.stringify(result.json, null, 2).slice(0, 6000)}</pre> : null}
                </>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
