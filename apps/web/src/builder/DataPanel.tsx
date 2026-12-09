"use client";

import { useState } from "react";
import type { AppSchema, DataSource } from "@builder/schema";
import { ident, sampleSource } from "./data";
import { Icon } from "./icons";
import { RestSettings } from "./RestSettings";

type Props = { schema: AppSchema; onChange(s: AppSchema): void };
const TYPES = [
  ["text", "Text"],
  ["number", "Number"],
  ["boolean", "Yes / no"],
  ["date", "Date"],
  ["image", "Image"],
] as const;

export function DataPanel({ schema, onChange }: Props) {
  const [newId, setNewId] = useState("");
  const [provider, setProvider] = useState<"sqlite" | "server" | "rest">("sqlite");

  const update = (i: number, d: DataSource) => onChange({ ...schema, dataSources: schema.dataSources.map((x, j) => (j === i ? d : x)) });
  const remove = (i: number) => {
    const d = schema.dataSources[i];
    if (!confirm(`Delete "${d.id}"? Components that use it will need new data.`)) return;
    onChange({ ...schema, dataSources: schema.dataSources.filter((_, j) => j !== i) });
  };
  const add = (d: DataSource) => {
    if (schema.dataSources.some((x) => x.id === d.id)) return alert(`"${d.id}" already exists`);
    onChange({ ...schema, dataSources: [...schema.dataSources, d] });
    setNewId("");
  };

  return (
    <>
      <div className="grid" style={{ gap: 8 }}>
        <div className="group-title">New data</div>
        <input placeholder="Name, for example products" aria-label="Data name" value={newId} onChange={(e) => setNewId(e.target.value)} />
        <div className="pair">
          <select value={provider} aria-label="Stored in" onChange={(e) => setProvider(e.target.value as "sqlite" | "server" | "rest")}>
            <option value="sqlite">On the phone</option>
            <option value="server">On the Gumoba server</option>
            <option value="rest">From an API</option>
          </select>
          <button
            className="ghost"
            disabled={!newId.trim()}
            onClick={() => {
              const id = ident(newId);
              add(provider === "rest" ? { id, provider, url: "https://" } : { id, provider, fields: [{ name: "title", type: "text" }] });
            }}
          >
            Add
          </button>
        </div>
        {!schema.dataSources.some((d) => d.id === "sample") ? (
          <button className="quiet" style={{ justifySelf: "start" }} onClick={() => add(sampleSource())}>Add sample expenses</button>
        ) : null}
      </div>

      {schema.dataSources.length === 0 ? <p className="small muted">Lists, tables and charts read from data you add here.</p> : null}

      {schema.dataSources.map((d, i) => (
        <div key={d.id} className="ds">
          <div className="row between">
            <b style={{ fontSize: 13 }}>{d.id}</b>
            <span className="small muted">{d.provider === "sqlite" ? "On the phone" : d.provider === "server" ? "On the server" : d.provider === "rest" ? "API" : d.provider}</span>
          </div>

          {d.provider === "server" ? (
            <p className="small muted" style={{ margin: 0 }}>
              Shared by every phone. Read and change the rows on the app's <b>Data</b> tab, or from any program with the data API.
            </p>
          ) : null}
          {d.provider === "sqlite" || d.provider === "server" ? (
            <>
              {(d.fields ?? []).map((f, fi) => (
                <div key={fi} className="ds-field">
                  <input aria-label="Field name" value={f.name} onChange={(e) => update(i, { ...d, fields: d.fields!.map((x, k) => (k === fi ? { ...x, name: ident(e.target.value, "field") } : x)) })} />
                  <select aria-label="Field type" value={f.type} onChange={(e) => update(i, { ...d, fields: d.fields!.map((x, k) => (k === fi ? { ...x, type: e.target.value as typeof f.type } : x)) })}>
                    {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <button className="quiet icon" title="Remove field" aria-label="Remove field" onClick={() => update(i, { ...d, fields: d.fields!.filter((_, k) => k !== fi) })}>
                    <Icon name="close" size={14} />
                  </button>
                </div>
              ))}
              <button className="quiet" style={{ justifySelf: "start" }} onClick={() => update(i, { ...d, fields: [...(d.fields ?? []), { name: `field${(d.fields?.length ?? 0) + 1}`, type: "text" }] })}>
                <Icon name="plus" size={14} /> Field
              </button>
              {d.seed?.length ? (
                <div className="row between small muted">
                  <span>{d.seed.length} sample rows, installed with the app</span>
                  <button className="quiet" onClick={() => update(i, { ...d, seed: undefined })}>Clear</button>
                </div>
              ) : null}
            </>
          ) : null}

          {d.provider === "rest" ? (
            <>
              <RestSettings source={d} onChange={(x) => update(i, x)} />
              <p className="small muted">The preview does not call APIs. Rows appear in the running app. <a href="/guides/rest-api" target="_blank" style={{ textDecoration: "underline" }}>API guide</a></p>
            </>
          ) : null}

          <button className="danger" style={{ justifySelf: "start" }} onClick={() => remove(i)}>Delete</button>
        </div>
      ))}
    </>
  );
}
