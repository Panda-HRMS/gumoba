"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { DEFAULT_BRANDING, type Branding } from "@builder/models";
import { api, apiBlob, apiUpload, errorText } from "@/lib/api";
import { loadImage, makeAdaptive, makeIcon, makeSplash, normalizeLogo } from "@/lib/imaging";

type Props = { projectId: string; appName: string; branding?: Branding; onSaved(b: Branding): Promise<void> };

const ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml";

function ImageDrop({ label, help, img, onPick }: { label: string; help: string; img: HTMLImageElement | null; onPick(file: File): void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files[0];
    if (f) onPick(f);
  };
  return (
    <div
      className={`drop${over ? " over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <div className="drop-thumb">{img ? <img src={img.src} alt="" /> : <span className="muted small">No image</span>}</div>
      <div style={{ display: "grid", gap: 6 }}>
        <b>{label}</b>
        <span className="small muted">{help}</span>
        <div>
          <button type="button" className="ghost" onClick={() => input.current?.click()}>{img ? "Replace image" : "Choose image"}</button>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange(v: string): void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <label>
      {label}
      <span className="color-field">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={`${label}, picker`} />
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toUpperCase());
          }}
          maxLength={7}
        />
      </span>
    </label>
  );
}

export function BrandingPanel({ projectId, appName, branding, onSaved }: Props) {
  const [b, setB] = useState<Branding>(branding ?? DEFAULT_BRANDING);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [splash, setSplash] = useState<HTMLImageElement | null>(null);
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [hasCustom, setHasCustom] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const list = await api<{ assets: { kind: string }[] }>(`/projects/${projectId}/assets`).catch(() => ({ assets: [] }));
      if (!live) return;
      const kinds = new Set(list.assets.map((a) => a.kind));
      setHasCustom(kinds.has("icon"));
      if (kinds.has("logo")) {
        const blob = await apiBlob(`/projects/${projectId}/assets/logo`);
        if (blob && live) setLogo(await loadImage(blob));
      }
      if (kinds.has("splash") && branding && !branding.splashFromLogo) {
        const blob = await apiBlob(`/projects/${projectId}/assets/splash`);
        if (blob && live) setSplash(await loadImage(blob));
      }
    })();
    return () => {
      live = false;
    };
  }, [projectId, branding]);

  const set = (patch: Partial<Branding>) => {
    setB((x) => ({ ...x, ...patch }));
    setChanged(true);
    setMsg(null);
  };

  const pick = async (file: File, which: "logo" | "splash") => {
    setMsg(null);
    if (file.size > 10 * 1024 * 1024) return setMsg({ ok: false, text: "That file is larger than 10 MB. Use a smaller image." });
    try {
      const img = await loadImage(file);
      if (which === "logo") {
        if (Math.min(img.naturalWidth, img.naturalHeight) < 192 && !file.type.includes("svg")) {
          setMsg({ ok: false, text: `This image is only ${img.naturalWidth} × ${img.naturalHeight} px, so the icon will look blurry. 512 px or more works best.` });
        }
        setLogo(img);
      } else {
        setSplash(img);
        set({ splashFromLogo: false });
      }
      setChanged(true);
    } catch {
      setMsg({ ok: false, text: "That file couldn't be read as an image. Use PNG, JPG, WebP or SVG." });
    }
  };

  const save = async () => {
    if (!logo) return setMsg({ ok: false, text: "Choose a logo first." });
    setBusy(true);
    setMsg(null);
    try {
      const splashSource = !b.splashFromLogo && splash ? splash : logo;
      const [logoPng, icon, adaptive, splashPng] = await Promise.all([
        normalizeLogo(logo),
        makeIcon(logo, b.iconBackground, b.logoScale),
        makeAdaptive(logo, b.logoScale),
        makeSplash(splashSource),
      ]);
      await apiUpload(`/projects/${projectId}/assets/logo`, logoPng);
      await apiUpload(`/projects/${projectId}/assets/icon`, icon);
      await apiUpload(`/projects/${projectId}/assets/adaptive`, adaptive);
      await apiUpload(`/projects/${projectId}/assets/splash`, splashPng);
      await onSaved(b);
      setHasCustom(true);
      setChanged(false);
      setMsg({ ok: true, text: "Saved. Build the app again to see the new icon and splash on the phone." });
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!confirm("Go back to the default icon and splash? Your logo is removed from this app.")) return;
    setBusy(true);
    try {
      for (const k of ["logo", "icon", "adaptive", "splash"]) await api(`/projects/${projectId}/assets/${k}`, { method: "DELETE" });
      await onSaved(DEFAULT_BRANDING);
      setB(DEFAULT_BRANDING);
      setLogo(null);
      setSplash(null);
      setHasCustom(false);
      setChanged(false);
      setMsg({ ok: true, text: "Back to the default icon. Build again to apply it." });
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const splashImg = !b.splashFromLogo && splash ? splash : logo;
  const splashBg = dark && b.splashDarkBackground ? b.splashDarkBackground : b.splashBackground;
  const PHONE_W = 210;
  const dp = PHONE_W / 360;
  const logoPct = `${Math.round(b.logoScale * 100)}%`;
  const shortName = appName.length > 12 ? `${appName.slice(0, 11)}…` : appName;

  return (
    <div className="card brand-card">
      <div className="brand-grid">
        <div className="brand-form">
          <section>
            <h2>App icon</h2>
            <ImageDrop
              label="Logo"
              help="PNG, JPG, WebP or SVG. A square image of 512 px or more looks sharpest."
              img={logo}
              onPick={(f) => pick(f, "logo")}
            />
            <ColorField label="Icon background" value={b.iconBackground} onChange={(v) => set({ iconBackground: v })} />
            <label>
              Logo size <span className="muted">{logoPct}</span>
              <input type="range" min={30} max={100} step={1} value={Math.round(b.logoScale * 100)} onChange={(e) => set({ logoScale: Number(e.target.value) / 100 })} />
              <span className="small muted">Use 100% if your image is already a finished icon. Phones cut the corners into a circle or rounded square, so keep important parts away from the edges.</span>
            </label>
          </section>

          <section>
            <h2>Splash screen</h2>
            <p className="small muted" style={{ margin: 0 }}>Shown while the app opens. It stays until the design has loaded.</p>
            <label className="checkline">
              <input type="checkbox" checked={b.splashFromLogo} onChange={(e) => set({ splashFromLogo: e.target.checked })} />
              Use the logo
            </label>
            {!b.splashFromLogo ? (
              <ImageDrop label="Splash image" help="A logo or wordmark on a transparent background works best." img={splash} onPick={(f) => pick(f, "splash")} />
            ) : null}
            <ColorField label="Background" value={b.splashBackground} onChange={(v) => set({ splashBackground: v })} />
            <label className="checkline">
              <input
                type="checkbox"
                checked={Boolean(b.splashDarkBackground)}
                onChange={(e) => set({ splashDarkBackground: e.target.checked ? "#111318" : undefined })}
              />
              Different background in dark mode
            </label>
            {b.splashDarkBackground ? <ColorField label="Dark mode background" value={b.splashDarkBackground} onChange={(v) => set({ splashDarkBackground: v })} /> : null}
            <label>
              Image width <span className="muted">{b.splashImageWidth} dp</span>
              <input type="range" min={80} max={320} step={4} value={b.splashImageWidth} onChange={(e) => set({ splashImageWidth: Number(e.target.value) })} />
            </label>
          </section>

          {msg ? <div className={`alert ${msg.ok ? "ok" : "error"}`} role="status">{msg.text}</div> : null}
          <div className="row" style={{ gap: 8 }}>
            <button disabled={busy || !logo || (!changed && hasCustom)} onClick={save}>{busy ? "Saving…" : "Save icon and splash"}</button>
            {hasCustom ? <button className="ghost" disabled={busy} onClick={reset}>Use the default icon</button> : null}
          </div>
          <p className="small muted" style={{ margin: 0 }}>The icon and splash are part of the installed app, so they change with the next build, not with Publish.</p>
        </div>

        <div className="brand-previews" aria-label="Preview">
          <div className="home-strip">
            {[
              { cls: "round", name: "Circle" },
              { cls: "squircle", name: "Rounded" },
              { cls: "square", name: "Square" },
            ].map((s) => (
              <figure key={s.cls}>
                <span className={`app-ic ${s.cls}`} style={{ background: b.iconBackground }}>
                  {logo ? <img src={logo.src} alt="" style={{ width: logoPct, height: logoPct }} /> : <span className="ph">?</span>}
                </span>
                <figcaption>{s.cls === "round" ? shortName : s.name}</figcaption>
              </figure>
            ))}
          </div>
          <p className="small muted" style={{ margin: "4px 0 0" }}>Each phone brand cuts the icon into its own shape.</p>

          <div className="splash-head">
            <span className="small muted">Splash</span>
            {b.splashDarkBackground ? (
              <span className="seg small-seg" role="group" aria-label="Preview mode">
                <button className={!dark ? "on" : ""} onClick={() => setDark(false)}>Light</button>
                <button className={dark ? "on" : ""} onClick={() => setDark(true)}>Dark</button>
              </span>
            ) : null}
          </div>
          <div className="splash-phone" style={{ width: PHONE_W, background: splashBg }}>
            {splashImg ? <img src={splashImg.src} alt="" style={{ width: b.splashImageWidth * dp }} /> : <span className="ph">Logo</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
