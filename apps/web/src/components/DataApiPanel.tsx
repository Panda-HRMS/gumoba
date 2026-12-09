"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";

type Field = { name: string; type: string };
type Table = { name: string; fields: Field[]; count: number; updatedAt: string | null };
type Overview = { basePath: string; publicApiUrl: string; key: string; tables: Table[] };
type Rec = { id: number; createdAt: string; updatedAt: string; [k: string]: unknown };

const show = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

export function DataApiPanel({ projectId }: { projectId: string }) {
  const [o, setO] = useState<Overview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [table, setTable] = useState<string | null>(null);
  const [rows, setRows] = useState<{ total: number; records: Rec[] } | null>(null);
  const [reveal, setReveal] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [example, setExample] = useState<"list" | "create" | "update" | "delete">("list");

  const load = useCallback(async () => {
    try {
      const r = await api<Overview>(`/projects/${projectId}/data`);
      setO(r);
      setTable((t) => t ?? r.tables[0]?.name ?? null);
    } catch (e) {
      setErr(errorText(e));
    }
  }, [projectId]);

  const loadRows = useCallback(async () => {
    if (!table) return setRows(null);
    try {
      setRows(await api(`/projects/${projectId}/data/${table}?limit=100`));
    } catch (e) {
      setErr(errorText(e));
    }
  }, [projectId, table]);

  useEffect(() => void load(), [load]);
  useEffect(() => void loadRows(), [loadRows]);

  const copy = (label: string, text: string) => {
    // Works on plain http too, where navigator.clipboard is missing.
    const done = () => {
      setCopied(label);
      setTimeout(() => setCopied(null), 1500);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => undefined);
    else {
      const t = Object.assign(document.createElement("textarea"), { value: text });
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
      done();
    }
  };

  const rotate = async () => {
    if (!confirm("Make a new data key? Installed apps keep using the old key and stop loading data until you build and install them again.")) return;
    try {
      const r = await api<{ key: string }>(`/projects/${projectId}/data/key`, { method: "POST" });
      setO((x) => (x ? { ...x, key: r.key } : x));
      setReveal(true);
    } catch (e) {
      setErr(errorText(e));
    }
  };

  const removeRow = async (id: number) => {
    if (!confirm(`Delete row ${id}?`)) return;
    await api(`/projects/${projectId}/data/${table}/${id}`, { method: "DELETE" }).catch((e) => setErr(errorText(e)));
    loadRows();
    load();
  };

  const clear = async () => {
    if (!confirm(`Delete every row in ${table}? This cannot be undone.`)) return;
    await api(`/projects/${projectId}/data/${table}`, { method: "DELETE" }).catch((e) => setErr(errorText(e)));
    loadRows();
    load();
  };

  if (err && !o) return <div className="card"><div className="alert error">{err}</div></div>;
  if (!o) return <div className="card muted">Loading…</div>;

  const base = `${o.publicApiUrl.replace(/\/+$/, "")}${o.basePath}`;
  const current = o.tables.find((t) => t.name === table);
  const fields = current?.fields ?? [];
  const sampleBody = Object.fromEntries(
    fields.slice(0, 4).map((f) => [f.name, f.type === "number" ? 1 : f.type === "boolean" ? true : f.type === "date" ? "2026-12-20" : "text"]),
  );
  const url = `${base}/${table ?? "TABLE"}`;
  const keyHeader = `-H "X-Api-Key: ${o.key}"`;
  const examples = {
    list: { label: "Read rows", status: "200, with the rows as a JSON array", cmd: `curl ${keyHeader} "${url}?limit=20&sort=id&order=desc"` },
    create: {
      label: "Create a row",
      status: "201, with the new row and its id",
      cmd: `curl -X POST ${keyHeader} -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(sampleBody)}' "${url}"`,
    },
    update: {
      label: "Change a row",
      status: "200, with the updated row. PATCH changes the fields you send; PUT replaces the whole row",
      cmd: `curl -X PATCH ${keyHeader} -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(Object.fromEntries(Object.entries(sampleBody).slice(0, 1)))}' "${url}/1"`,
    },
    delete: { label: "Delete a row", status: "204, with no body", cmd: `curl -X DELETE ${keyHeader} "${url}/1"` },
  } as const;
  const masked = reveal ? o.key : `${o.key.slice(0, 6)}${"•".repeat(18)}`;

  return (
    <div className="data-api">
      <div className="card" style={{ display: "grid", gap: 14 }}>
        <div>
          <b>Data on the server</b>
          <p className="field-help" style={{ marginTop: 4, maxWidth: 680 }}>
            Tables stored <b>On the Gumoba server</b> are shared by every phone. The app reads and writes them through this REST API, and so can any other program with the key. <a href="/guides/data-api">How the API works</a>
          </p>
        </div>
        <div className="kv-lines">
          <span className="muted small">Address</span>
          <span className="mono-line">
            <code>{base}/&lt;table&gt;</code>
            <button className="quiet" onClick={() => copy("base", base)}>{copied === "base" ? "Copied" : "Copy"}</button>
          </span>
          <span className="muted small">Data key</span>
          <span className="mono-line">
            <code>{masked}</code>
            <button className="quiet" onClick={() => setReveal(!reveal)}>{reveal ? "Hide" : "Show"}</button>
            <button className="quiet" onClick={() => copy("key", o.key)}>{copied === "key" ? "Copied" : "Copy"}</button>
            <button className="quiet" onClick={rotate}>New key</button>
          </span>
        </div>
        <p className="small muted" style={{ margin: 0 }}>The key is built into the app. Anyone with the app can find it, so treat the data as shared with your users, not secret.</p>
      </div>

      {err ? <div className="alert error">{err}</div> : null}

      {!o.tables.length ? (
        <div className="card empty">
          <b>No server tables yet</b>
          <p className="muted small">In <b>Design</b>, open the <b>Data</b> panel, add a data source and choose <b>On the Gumoba server</b>. Then come back here.</p>
        </div>
      ) : (
        <div className="card data-grid">
          <nav className="data-tables" aria-label="Tables">
            {o.tables.map((t) => (
              <button key={t.name} className={t.name === table ? "on" : ""} onClick={() => setTable(t.name)}>
                <span>{t.name}</span>
                <span className="muted small">{t.count}</span>
              </button>
            ))}
          </nav>
          <div style={{ minWidth: 0, display: "grid", gap: 10, alignContent: "start" }}>
            <div className="row between">
              <span className="small muted">{rows ? `${rows.total} row${rows.total === 1 ? "" : "s"}${rows.total > rows.records.length ? `, showing the newest ${rows.records.length}` : ""}` : "…"}</span>
              <span className="row" style={{ gap: 6 }}>
                <button className="quiet" onClick={() => { loadRows(); load(); }}>Refresh</button>
                {rows?.total ? <button className="quiet danger" onClick={clear}>Delete all rows</button> : null}
              </span>
            </div>
            {rows && rows.records.length ? (
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>id</th>
                      {fields.map((f) => <th key={f.name}>{f.name}</th>)}
                      <th>updated</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.records.map((r) => (
                      <tr key={r.id}>
                        <td className="num">{r.id}</td>
                        {fields.map((f) => <td key={f.name} className={f.type === "number" ? "num" : ""}>{show(r[f.name])}</td>)}
                        <td className="muted">{new Date(r.updatedAt).toLocaleString()}</td>
                        <td><button className="quiet danger" onClick={() => removeRow(r.id)}>Delete</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted small">No rows yet. Rows appear when the app or the API adds them. Sample rows in the design are added on <b>Publish</b> while the table is empty.</p>
            )}
          </div>
        </div>
      )}

      <div className="card" style={{ display: "grid", gap: 10 }}>
        <b>Try it from a terminal</b>
        <div className="seg snip-tabs" role="tablist" aria-label="Request">
          {(Object.keys(examples) as (keyof typeof examples)[]).map((k) => (
            <button key={k} role="tab" aria-selected={example === k} className={example === k ? "on" : ""} onClick={() => setExample(k)}>{examples[k].label}</button>
          ))}
        </div>
        <div className="snip">
          <div className="row between">
            <span>Answers {examples[example].status}.</span>
            <button className="quiet" onClick={() => copy("cmd", examples[example].cmd)}>{copied === "cmd" ? "Copied" : "Copy"}</button>
          </div>
          <pre>{examples[example].cmd}</pre>
        </div>
      </div>
    </div>
  );
}
