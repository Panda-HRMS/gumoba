"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { MediaView } from "@builder/models";
import { api, errorText, token } from "../lib/api";
import { Icon } from "./icons";

/** The project being edited, so uploads know where to go. */
export const ProjectContext = createContext<string | null>(null);

type Kind = "image" | "video" | "audio";

/** "media:<id>" (an uploaded file) → the address the browser loads it from. */
export const mediaSrc = (v: unknown): string | undefined => {
  if (typeof v !== "string" || !v) return undefined;
  const m = v.match(/^media:([0-9a-f-]{36})$/i);
  return m ? `/api/public/media/${m[1]}` : v;
};

const ACCEPT: Record<Kind, string> = {
  image: "image/png,image/jpeg,image/webp,image/gif",
  video: "video/mp4,video/webm",
  audio: "audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/ogg,.mp3,.m4a,.aac,.wav,.ogg",
};
const BY_EXT: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", mp4: "video/mp4", webm: "video/webm", gif: "image/gif", webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };
const LIMIT_MB: Record<Kind, number> = { image: 5, video: 40, audio: 20 };
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(n > 1024 * 1024 * 10 ? 0 : 1)} MB`;

async function upload(projectId: string, file: File): Promise<MediaView> {
  const type = file.type || BY_EXT[file.name.split(".").pop()?.toLowerCase() ?? ""] || "application/octet-stream";
  const t = token.get();
  const res = await fetch(`/api/projects/${projectId}/media`, {
    method: "POST",
    headers: { "Content-Type": type, "X-File-Name": encodeURIComponent(file.name), ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.details?.[0]?.message ?? data?.error?.message ?? `Upload failed (${res.status})`);
  return data.media as MediaView;
}

/** Pick a picture, video or sound: upload one, choose an earlier upload, or paste a link. */
export function MediaInput({ value, onChange, accept, label }: { value?: string; onChange(v: string | undefined): void; accept: Kind; label: string }) {
  const projectId = useContext(ProjectContext);
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<MediaView[] | null>(null);
  const isMedia = typeof value === "string" && value.startsWith("media:");
  const src = mediaSrc(value);

  useEffect(() => {
    if (!open || !projectId) return;
    api<{ media: MediaView[] }>(`/projects/${projectId}/media`)
      .then((r) => setItems(r.media.filter((m) => m.kind === accept)))
      .catch((e) => setError(errorText(e)));
  }, [open, projectId, accept]);

  const pick = async (f: File | undefined) => {
    if (!f || !projectId) return;
    setError(null);
    if (f.size > LIMIT_MB[accept] * 1024 * 1024) return setError(`That file is ${mb(f.size)}. A ${accept} can be at most ${LIMIT_MB[accept]} MB.`);
    setBusy(true);
    try {
      const m = await upload(projectId, f);
      onChange(`media:${m.id}`);
      setItems((x) => (x ? [m, ...x] : x));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  };

  return (
    <div className="media-in">
      {src ? (
        <div className="media-cur">
          {accept === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" />
          ) : (
            <span className="media-ico"><Icon name={accept === "video" ? "video" : "music"} size={18} /></span>
          )}
          <span className="small media-name" title={value}>{isMedia ? "Uploaded file" : value}</span>
          <button className="quiet icon" aria-label={`Remove ${label}`} title="Remove" onClick={() => onChange(undefined)}><Icon name="close" size={14} /></button>
        </div>
      ) : null}
      <div className="media-btns">
        <button className="ghost" disabled={busy || !projectId} onClick={() => file.current?.click()}>
          <Icon name="upload" size={14} /> {busy ? "Uploading…" : "Upload"}
        </button>
        <button className="ghost" disabled={!projectId} onClick={() => setOpen((o) => !o)} aria-expanded={open}>Library</button>
      </div>
      <input ref={file} type="file" accept={ACCEPT[accept]} hidden onChange={(e) => pick(e.target.files?.[0])} aria-label={`Upload ${label}`} />
      {!isMedia ? (
        <input className="mono" aria-label={`${label} link`} placeholder="or paste a link: https://…" value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} />
      ) : null}
      {error ? <em className="bad small">{error}</em> : null}
      {open ? (
        <div className="media-lib">
          {items === null ? <span className="small muted">Loading…</span> : null}
          {items?.length === 0 ? <span className="small muted">Nothing uploaded yet.</span> : null}
          {items?.map((m) => (
            <div key={m.id} className={`media-item${value === `media:${m.id}` ? " on" : ""}`}>
              <button className="media-pick" onClick={() => (onChange(`media:${m.id}`), setOpen(false))} title={m.name}>
                {m.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt="" loading="lazy" />
                ) : (
                  <span className="media-ico"><Icon name={m.kind === "video" ? "video" : "music"} size={18} /></span>
                )}
                <span className="small">{m.name}</span>
                <span className="small muted">{mb(m.size)}</span>
              </button>
              <button
                className="quiet icon"
                aria-label={`Delete ${m.name}`}
                title="Delete from the library"
                onClick={async () => {
                  if (!projectId || !window.confirm(`Delete ${m.name}? Screens that use it will show nothing there.`)) return;
                  await api(`/projects/${projectId}/media/${m.id}`, { method: "DELETE" }).catch((e) => setError(errorText(e)));
                  setItems((x) => x?.filter((y) => y.id !== m.id) ?? null);
                  if (value === `media:${m.id}`) onChange(undefined);
                }}
              >
                <Icon name="trash" size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <em className="small muted">
        {accept === "image" ? "PNG, JPEG, WebP or GIF up to 5 MB." : accept === "video" ? "MP4 or WebM up to 40 MB." : "MP3, M4A, AAC, WAV or OGG up to 20 MB."} The app downloads it once and keeps it on the phone.
      </em>
    </div>
  );
}
