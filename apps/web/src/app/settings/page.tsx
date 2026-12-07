"use client";

import { useEffect, useState } from "react";
import type { SettingView } from "@builder/models";
import { Shell } from "@/components/Shell";
import { McpCard } from "@/components/McpCard";
import { WorkerCard } from "@/components/WorkerCard";
import { api, errorText } from "@/lib/api";

const META: Record<string, { label: string; help: string; link: string }> = {
  "eas.token": {
    label: "Expo access token",
    help: "Needed for EAS Cloud and EAS on this server. Create one at expo.dev under Account settings, Access tokens. See the EAS guide in Guides.",
    link: "https://docs.expo.dev/accounts/programmatic-access/",
  },
  "ai.anthropic.apiKey": { label: "Anthropic API key", help: "Stored for a planned in-panel AI generator. Nothing uses it yet. To work with AI today, use the MCP section above.", link: "https://docs.claude.com" },
  "ai.gemini.apiKey": { label: "Google Gemini API key", help: "Stored for later. Nothing uses it yet.", link: "https://ai.google.dev/gemini-api/docs/api-key" },
  "ai.openai.apiKey": { label: "OpenAI API key", help: "Stored for later. Nothing uses it yet.", link: "https://platform.openai.com/api-keys" },
  "ai.custom.apiKey": { label: "Other AI key", help: "Stored for later. Nothing uses it yet. MCP tokens are made in the section above, not here.", link: "https://modelcontextprotocol.io" },
};

export default function SettingsPage() {
  const [items, setItems] = useState<SettingView[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = () =>
    api<{ settings: SettingView[] }>("/settings")
      .then((r) => setItems(r.settings))
      .catch((e) => setMsg({ kind: "error", text: errorText(e) }));
  useEffect(() => {
    load();
  }, []);

  const act = async (fn: () => Promise<unknown>, text: string) => {
    try {
      await fn();
      setMsg({ kind: "ok", text });
      setDrafts({});
      load();
    } catch (e) {
      setMsg({ kind: "error", text: errorText(e) });
    }
  };

  return (
    <Shell>
      <div className="head"><h1>Settings</h1></div>
      <div style={{ marginBottom: 24 }}><WorkerCard /></div>
      <div style={{ marginBottom: 24 }}><McpCard /></div>
      <h2>Keys</h2>
      <p className="muted" style={{ marginBottom: 16, maxWidth: 640 }}>Keys are stored encrypted. Only the last characters are ever shown again.</p>
      {msg ? <div className={`alert ${msg.kind}`} style={{ marginBottom: 12 }}>{msg.text}</div> : null}
      <div className="card" style={{ padding: 0 }}>
        {items.map((s, i) => {
          const m = META[s.key];
          const key = encodeURIComponent(s.key);
          return (
            <div key={s.key} style={{ padding: 18, borderTop: i ? "1px solid var(--line)" : undefined, display: "grid", gap: 10 }}>
              <div className="row between">
                <b>{m?.label ?? s.key}</b>
                {s.isSet ? <span className="badge done">Saved, ends in {s.preview?.slice(-4)}</span> : <span className="badge">Not set</span>}
              </div>
              <p className="field-help">
                {m?.help} {m ? <a href={m.link} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>Docs</a> : null}
              </p>
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <input
                  type="password"
                  autoComplete="off"
                  aria-label={m?.label ?? s.key}
                  placeholder={s.isSet ? "Paste a new value to replace it" : "Paste the value"}
                  value={drafts[s.key] ?? ""}
                  onChange={(e) => setDrafts({ ...drafts, [s.key]: e.target.value })}
                  style={{ flex: 1, maxWidth: 460 }}
                />
                <button disabled={!drafts[s.key]} onClick={() => act(() => api(`/settings/${key}`, { method: "PUT", body: { value: drafts[s.key] } }), `${m?.label ?? s.key} saved.`)}>
                  Save
                </button>
                {s.isSet ? (
                  <button className="danger" onClick={() => act(() => api(`/settings/${key}`, { method: "DELETE" }), `${m?.label ?? s.key} removed.`)}>Remove</button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}
