"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";

type Token = { id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "Never");

export function McpCard() {
  const [tokens, setTokens] = useState<Token[]>([]);
  const [name, setName] = useState("");
  const [secret, setSecret] = useState<{ name: string; value: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [pick, setPick] = useState(0);

  const load = () =>
    api<{ tokens: Token[] }>("/tokens")
      .then((r) => setTokens(r.tokens))
      .catch((e) => setErr(errorText(e)));

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
  }, []);

  const create = async () => {
    setErr(null);
    try {
      const r = await api<{ token: Token; secret: string }>("/tokens", { method: "POST", body: { name: name.trim() } });
      setSecret({ name: r.token.name, value: r.secret });
      setName("");
      load();
    } catch (e) {
      setErr(errorText(e));
    }
  };

  const revoke = async (t: Token) => {
    if (!confirm(`Revoke "${t.name}"? Any AI tool using it stops working right away.`)) return;
    try {
      await api(`/tokens/${t.id}`, { method: "DELETE" });
      load();
    } catch (e) {
      setErr(errorText(e));
    }
  };

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };

  const url = `${origin}/api/mcp`;
  const tok = secret?.value ?? "<your token>";
  const tokUrl = `${url}/t/${tok}`;
  const snippets = [
    { tab: "Claude Code", label: "Run in a terminal", text: `claude mcp add-json mobile-builder '{"type":"http","url":"${url}","headers":{"Authorization":"Bearer ${tok}"}}'` },
    { tab: "Cursor", label: "~/.cursor/mcp.json", text: JSON.stringify({ mcpServers: { "mobile-builder": { url, headers: { Authorization: `Bearer ${tok}` } } } }, null, 2) },
    { tab: "VS Code", label: ".vscode/mcp.json", text: JSON.stringify({ servers: { "mobile-builder": { type: "http", url, headers: { Authorization: `Bearer ${tok}` } } } }, null, 2) },
    {
      tab: "Claude Desktop (no domain)",
      label: "claude_desktop_config.json, needs Node.js",
      text: JSON.stringify({ mcpServers: { "mobile-builder": { command: "npx", args: ["-y", "mcp-remote", tokUrl, ...(tokUrl.startsWith("http://") ? ["--allow-http"] : [])] } } }, null, 2),
    },
    { tab: "Claude.ai connector", label: "Paste in Customize, Connectors, Add custom connector. Needs https", text: tokUrl },
  ];

  return (
    <div className="card mcp">
      <div className="row between">
        <div>
          <b>AI tools (MCP)</b>
          <p className="field-help" style={{ marginTop: 4, maxWidth: 620 }}>
            Let Claude, Cursor or VS Code read and edit your app designs and start builds. Each tool gets its own token, so you can revoke one without touching the others.{" "}
            <a href="/guides/mcp">Step-by-step guide</a>
          </p>
        </div>
      </div>

      <div className="mcp-url">
        <span className="muted">Server address</span>
        <code>{url}</code>
        <button className="quiet" onClick={() => copy("url", url)}>{copied === "url" ? "Copied" : "Copy"}</button>
      </div>

      {err ? <div className="alert error">{err}</div> : null}

      <div className="row" style={{ flexWrap: "nowrap" }}>
        <input
          aria-label="Token name"
          placeholder="Name it after the tool, e.g. Claude Code on laptop"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && name.trim() && create()}
          style={{ flex: 1, maxWidth: 460 }}
        />
        <button disabled={!name.trim()} onClick={create}>Create token</button>
      </div>

      {secret ? (
        <div className="secret-box">
          <p>
            <b>Copy the token for “{secret.name}” now.</b> It is shown only once. The snippets below already include it.
          </p>
          <div className="mcp-url">
            <code>{secret.value}</code>
            <button onClick={() => copy("secret", secret.value)}>{copied === "secret" ? "Copied" : "Copy token"}</button>
          </div>
        </div>
      ) : null}

      <div className="snips">
        <div className="seg snip-tabs" role="tablist" aria-label="AI tool">
          {snippets.map((sn, i) => (
            <button key={sn.tab} role="tab" aria-selected={pick === i} className={pick === i ? "on" : ""} onClick={() => setPick(i)}>{sn.tab}</button>
          ))}
        </div>
        <div className="snip">
          <div className="row between">
            <span>{snippets[pick].label}</span>
            <button className="quiet" onClick={() => copy(snippets[pick].tab, snippets[pick].text)}>{copied === snippets[pick].tab ? "Copied" : "Copy"}</button>
          </div>
          <pre>{snippets[pick].text}</pre>
        </div>
        <p className="field-help">
          The connector URL holds the token inside it. Treat it like a password. Claude.ai and Claude Desktop connectors need an <b>https</b> address on port 443, so set up a domain first (see the <a href="/guides/https">HTTPS guide</a>).
        </p>
      </div>

      {tokens.length ? (
        <table className="tokens">
          <thead>
            <tr>
              <th>Name</th>
              <th>Starts with</th>
              <th>Created</th>
              <th>Last used</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {tokens.map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td><code>{t.prefix}…</code></td>
                <td>{when(t.createdAt)}</td>
                <td>{when(t.lastUsedAt)}</td>
                <td style={{ textAlign: "right" }}>
                  <button className="danger" onClick={() => revoke(t)}>Revoke</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">No tokens yet.</p>
      )}
    </div>
  );
}
