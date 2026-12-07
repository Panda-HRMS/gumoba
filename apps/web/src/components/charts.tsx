"use client";

type Point = { label: string; value: number; key?: string };

const PALETTE = ["#1F6F5C", "#D08A2E", "#3D6FB6", "#B5523B", "#7A8B3A", "#8A5A9E"];
const STATUS_COLOR: Record<string, string> = { done: "#1F7A4D", failed: "#B42318", running: "#D08A2E", queued: "#9AA1AB", canceled: "#68707C" };
const colorOf = (d: Point, i: number) => STATUS_COLOR[d.key ?? ""] ?? PALETTE[i % PALETTE.length];

export function Donut({ data, size = 168 }: { data: Point[]; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  let offset = 0;
  if (!total) return <p className="muted small">Nothing to show yet.</p>;
  return (
    <div className="row" style={{ gap: 24, flexWrap: "nowrap" }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Donut chart">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {data.map((d, i) => {
            const len = (d.value / total) * c;
            const el = (
              <circle key={d.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colorOf(d, i)} strokeWidth={16}
                strokeDasharray={`${Math.max(0, len - 2)} ${c - len + 2}`} strokeDashoffset={-offset} />
            );
            offset += len;
            return el;
          })}
        </g>
        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" fontSize="24" fontWeight="600" fill="currentColor">{total}</text>
      </svg>
      <div className="grid" style={{ gap: 8 }}>
        {data.map((d, i) => (
          <div key={d.label} className="row small" style={{ flexWrap: "nowrap" }}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: colorOf(d, i), flexShrink: 0 }} />
            <span>{d.label}</span>
            <span className="muted num">{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Bars({ data, height = 160 }: { data: Point[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 700;
  const bw = w / Math.max(1, data.length);
  return (
    <svg viewBox={`0 0 ${w} ${height + 24}`} width="100%" role="img" aria-label="Bar chart">
      <line x1={0} x2={w} y1={height} y2={height} stroke="currentColor" opacity={0.15} />
      {data.map((d, i) => {
        const h = (d.value / max) * height;
        return (
          <g key={d.label}>
            <rect x={i * bw + bw * 0.22} y={height - h} width={bw * 0.56} height={Math.max(h, d.value ? 2 : 0)} rx={2} fill="#1F6F5C">
              <title>{`${d.label}: ${d.value}`}</title>
            </rect>
            {i % Math.ceil(data.length / 7) === 0 ? (
              <text x={i * bw + bw / 2} y={height + 17} textAnchor="middle" fontSize="9" fill="currentColor" opacity={0.55}>{d.label}</text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
