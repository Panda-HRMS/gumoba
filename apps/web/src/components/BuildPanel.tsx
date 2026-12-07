"use client";

import { useCallback, useEffect, useState } from "react";
import { ERROR_CODES, type BuildMode, type BuildProfile } from "@builder/models";
import { api, downloadBuild, errorText } from "@/lib/api";
import { subscribe } from "@/lib/stream";
import { LiveLog } from "./LiveLog";

type BuildRow = {
  id: string;
  profile: BuildProfile;
  mode: BuildMode;
  status: string;
  errorCode: string | null;
  artifactUrl: string | null;
  hasArtifactFile: boolean;
  signingSha1?: string | null;
  artifactExt: string;
  artifactSize: number | null;
  createdAt: string;
};

const MODES: { id: BuildMode; label: string; help: string }[] = [
  { id: "eas-cloud", label: "EAS Cloud", help: "Expo builds it on their servers. Needs an Expo token and EAS project ID. Free plan has a monthly build limit." },
  { id: "local", label: "EAS on this server", help: "Same build process, run by the worker on this server. Unlimited. Needs about 8 GB RAM and the Android SDK (install it in Settings)." },
  { id: "gradle", label: "Gradle only", help: "No Expo account needed. Needs the Android SDK (install it in Settings). The APK is signed with a debug key, so it is for testing only." },
];
const PROFILES: { id: BuildProfile; label: string }[] = [
  { id: "preview", label: "Test APK" },
  { id: "production", label: "Play Store bundle (AAB)" },
  { id: "development", label: "Development client" },
];
const STATUS: Record<string, string> = { queued: "Waiting", running: "Building", done: "Finished", failed: "Failed", canceled: "Canceled" };

function formatSize(bytes: number) {
  return bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}

export function BuildPanel({ projectId, published }: { projectId: string; published: boolean }) {
  const [builds, setBuilds] = useState<BuildRow[]>([]);
  const [profile, setProfile] = useState<BuildProfile>("preview");
  const [mode, setMode] = useState<BuildMode>("eas-cloud");
  const [logId, setLogId] = useState<string | null>(null);
  const [dl, setDl] = useState<{ id: string; state: "preparing" | "started" | "external" } | null>(null);

  const startDownload = async (id: string) => {
    setError("");
    setDl({ id, state: "preparing" });
    try {
      const r = await downloadBuild(id);
      setDl({ id, state: r.external ? "external" : "started" });
      setTimeout(() => setDl((d) => (d?.id === id ? null : d)), 8000);
    } catch (e) {
      setDl(null);
      setError(errorText(e));
    }
  };
  const [error, setError] = useState("");

  const refresh = useCallback(() => {
    api<{ builds: BuildRow[] }>(`/projects/${projectId}/builds`).then((r) => setBuilds(r.builds)).catch((e) => setError(errorText(e)));
  }, [projectId]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 30_000);
    const stop = subscribe(`/projects/${projectId}/builds/stream`, (event) => {
      if (event === "status") refresh();
    });
    return () => {
      clearInterval(timer);
      stop();
    };
  }, [refresh, projectId]);

  const start = async () => {
    setError("");
    try {
      const r = await api<{ build: BuildRow }>(`/projects/${projectId}/builds`, { method: "POST", body: { platform: "android", profile, mode } });
      setLogId(r.build.id);
      refresh();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className="grid" style={{ gap: 20 }}>
      {!published ? <div className="alert warn">This app is not published. Installed copies will only show the design that was built in. Publish first to send later changes to phones.</div> : null}
      <div className="card grid" style={{ gap: 14 }}>
        <div className="form-grid">
          <label>
            What to build
            <select value={profile} onChange={(e) => setProfile(e.target.value as BuildProfile)}>
              {PROFILES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
          <label>
            Where to build
            <select value={mode} onChange={(e) => setMode(e.target.value as BuildMode)}>
              {MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>
        </div>
        <p className="field-help">
          {MODES.find((m) => m.id === mode)?.help}{" "}
          <a href={mode === "eas-cloud" ? "/guides/eas" : "/guides/server-build"} style={{ textDecoration: "underline" }}>Setup guide</a>
        </p>
        <div><button onClick={start}>Start Android build</button></div>
        {error ? <div className="alert error">{error}</div> : null}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr>
              <th>Started</th>
              <th>Build</th>
              <th>Where</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {builds.map((b) => (
              <tr key={b.id} style={b.id === logId ? { background: "var(--sunk)" } : undefined}>
                <td className="small num">{new Date(b.createdAt).toLocaleString()}</td>
                <td>{PROFILES.find((p) => p.id === b.profile)?.label ?? b.profile}</td>
                <td className="small">{MODES.find((m) => m.id === b.mode)?.label ?? b.mode}</td>
                <td>
                  <span className={`badge ${b.status}`}>{STATUS[b.status] ?? b.status}</span>
                  {b.errorCode ? <div className="small muted" style={{ maxWidth: 320 }}>{ERROR_CODES[b.errorCode as keyof typeof ERROR_CODES] ?? b.errorCode}</div> : null}
                </td>
                <td>
                  <div className="row" style={{ justifyContent: "flex-end", alignItems: "flex-start", gap: 6, flexWrap: "nowrap" }}>
                    <button className="ghost" onClick={() => setLogId(b.id)}>{b.status === "running" || b.status === "queued" ? "Watch" : "Log"}</button>
                    {b.status === "queued" || b.status === "running" ? (
                      <button className="ghost" onClick={() => api(`/builds/${b.id}/cancel`, { method: "POST" }).then(refresh)}>Cancel</button>
                    ) : null}
                    {b.artifactUrl || b.hasArtifactFile ? (
                      <div className="grid" style={{ gap: 2, justifyItems: "end" }}>
                        <button disabled={dl?.id === b.id && dl.state === "preparing"} onClick={() => startDownload(b.id)}>
                          {dl?.id === b.id && dl.state === "preparing" ? "Preparing…" : `Download ${b.artifactExt.toUpperCase()}`}
                          {b.artifactSize ? <span style={{ opacity: 0.6 }}>{formatSize(b.artifactSize)}</span> : null}
                        </button>
                        {dl?.id === b.id && dl.state === "started" ? <span className="small muted">Downloading. Progress shows in your browser’s downloads.</span> : null}
                        {dl?.id === b.id && dl.state === "external" ? <span className="small muted">Opened on expo.dev in a new tab.</span> : null}
                        {b.signingSha1 ? (
                          <button
                            className="quiet sha"
                            title="The SHA-1 of the key that signed this file. Google sign-in needs it. Click to copy."
                            onClick={() => navigator.clipboard?.writeText(b.signingSha1!).catch(() => undefined)}
                          >
                            SHA-1 {b.signingSha1.slice(0, 14)}…
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
            {!builds.length ? (
              <tr><td colSpan={5} className="muted" style={{ padding: 24 }}>No builds yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {logId ? <LiveLog key={logId} buildId={logId} onClose={() => setLogId(null)} /> : null}
    </div>
  );
}
