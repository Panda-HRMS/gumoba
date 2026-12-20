"use client";

import { useMemo, useState } from "react";
import { blankSchema, dashboardSchema, validateSchema } from "@builder/schema";

type Props = { name: string; value: unknown; onSave: (schema: unknown) => Promise<void> };

export function SchemaEditor({ name, value, onSave }: Props) {
  const [text, setText] = useState(() => JSON.stringify(value, null, 2));
  const [busy, setBusy] = useState(false);

  const result = useMemo(() => {
    try {
      const json = JSON.parse(text) as unknown;
      return { json, check: validateSchema(json) };
    } catch (e) {
      return { json: null, check: { ok: false as const, issues: [{ path: "JSON", message: (e as Error).message }] } };
    }
  }, [text]);

  return (
    <div className="grid" style={{ gap: 12 }}>
      <p className="muted small">The design as JSON. Changes here replace the design editor content when you save.</p>
      <div className="row">
        <button className="ghost" onClick={() => setText(JSON.stringify(blankSchema(name), null, 2))}>Start blank</button>
        <button className="ghost" onClick={() => setText(JSON.stringify(dashboardSchema(name), null, 2))}>Load money overview example</button>
        <span style={{ flex: 1 }} />
        <button
          disabled={!result.check.ok || busy}
          onClick={async () => {
            setBusy(true);
            await onSave(result.json).finally(() => setBusy(false));
          }}
        >
          Save JSON
        </button>
      </div>
      <textarea className="code" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} aria-label="Design JSON" />
      {result.check.ok ? (
        <div className="alert ok">No problems found.</div>
      ) : (
        <div className="alert error">
          {result.check.issues.slice(0, 8).map((i) => (
            <div key={`${i.path}${i.message}`}>
              <b>{i.path || "app"}</b>: {i.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
