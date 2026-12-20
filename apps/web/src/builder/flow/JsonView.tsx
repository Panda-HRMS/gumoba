"use client";

/** A JSON answer where each value can be clicked to use its path, for example "data.id" or "message". */
export function JsonView({ value, onPick, highlight }: { value: unknown; onPick?(path: string, v: unknown): void; highlight?: string[] }) {
  return (
    <pre className="json" aria-label="Response">
      <Val v={value} path="" depth={0} onPick={onPick} hl={new Set(highlight?.filter(Boolean))} />
    </pre>
  );
}

const pad = (d: number) => "  ".repeat(d);

function Val({ v, path, depth, onPick, hl }: { v: unknown; path: string; depth: number; onPick?(p: string, v: unknown): void; hl: Set<string> }) {
  if (v === null || typeof v !== "object") {
    const text = typeof v === "string" ? JSON.stringify(v) : String(v);
    const cls = typeof v === "string" ? "j-str" : typeof v === "number" ? "j-num" : "j-lit";
    return onPick && path ? (
      <button type="button" className={`j-pick ${cls}${hl.has(path) ? " on" : ""}`} title={`Use ${path}`} onClick={() => onPick(path, v)}>
        {text}
      </button>
    ) : (
      <span className={cls}>{text}</span>
    );
  }
  const arr = Array.isArray(v);
  const entries = arr ? (v as unknown[]).slice(0, 20).map((x, i) => [String(i), x] as const) : Object.entries(v as object);
  if (!entries.length) return <span>{arr ? "[]" : "{}"}</span>;
  return (
    <>
      {arr ? "[" : "{"}
      {onPick && path ? (
        <button type="button" className={`j-pick j-obj${hl.has(path) ? " on" : ""}`} title={`Use ${path}`} onClick={() => onPick(path, v)}>
          use
        </button>
      ) : null}
      {"\n"}
      {entries.map(([k, x], i) => (
        <span key={k}>
          {pad(depth + 1)}
          {arr ? null : <span className="j-key">{JSON.stringify(k)}: </span>}
          <Val v={x} path={path ? `${path}.${k}` : k} depth={depth + 1} onPick={onPick} hl={hl} />
          {i < entries.length - 1 ? "," : ""}
          {"\n"}
        </span>
      ))}
      {arr && (v as unknown[]).length > 20 ? `${pad(depth + 1)}… ${(v as unknown[]).length - 20} more\n` : null}
      {pad(depth)}
      {arr ? "]" : "}"}
    </>
  );
}
