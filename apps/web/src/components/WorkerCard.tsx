"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorText } from "@/lib/api";

type Status = { state: "missing" | "installing" | "ready" | "failed" | "removing"; message?: string; log?: string; sizeMb?: number; at: string; requestId?: string };
type Info = {
  worker: { lastSeen: string; startedAt: string | null; online: boolean; sdkReady: boolean; sdkHome: string | null; sdkOnVolume: boolean | null; memory?: { ramMb: number; swapMb: number } | null } | null;
  androidSdk: { wanted: { enabled: boolean; requestId: string } | null; status: Status | null };
};

/** Adds 8 GB of swap that survives a restart. Skips the parts already done, so it is safe to run twice. */
export const SWAP_CMD = [
  "sudo fallocate -l 8G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=8192",
  "sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile",
  "grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab",
  "free -h",
].join("\n");

/** A Gradle build of an Expo app peaks at about 6 GB; below about 11 GB of RAM + swap it can be killed. */
const memoryShort = (m: { ramMb: number; swapMb: number }) => m.ramMb < 7500 && m.ramMb + m.swapMb < 11_000;
const gb = (mb: number) => (mb / 1024).toFixed(mb < 10_240 ? 1 : 0);

const STATE: Record<string, { label: string; badge: string }> = {
  missing: { label: "Not installed", badge: "" },
  installing: { label: "Installing", badge: "running" },
  removing: { label: "Removing", badge: "running" },
  ready: { label: "Installed", badge: "done" },
  failed: { label: "Install failed", badge: "failed" },
};

export function WorkerCard() {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);

  const load = useCallback(() => {
    api<Info>("/system/worker").then(setInfo).catch((e) => setError(errorText(e)));
  }, []);

  const wanted = info?.androidSdk.wanted;
  const status = info?.androidSdk.status;
  const pending = Boolean(wanted && status?.requestId !== wanted.requestId);
  const working = pending || status?.state === "installing" || status?.state === "removing";

  useEffect(() => {
    load();
    const t = setInterval(load, working ? 2000 : 10_000);
    return () => clearInterval(t);
  }, [load, working]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [status?.log]);

  const set = async (enabled: boolean) => {
    if (!enabled && !confirm("Remove the Android SDK from the build worker? Gradle builds will stop working until you install it again.")) return;
    setBusy(true);
    setError("");
    try {
      await api("/system/worker/android-sdk", { method: "PUT", body: { enabled } });
      load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (!info) return <div className="card">{error ? <div className="alert error">{error}</div> : <p className="muted">Loading build worker…</p>}</div>;

  const worker = info.worker;
  const mem = worker?.online ? worker.memory : null;
  const copySwap = async () => {
    try {
      await navigator.clipboard.writeText(SWAP_CMD);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  const state = pending ? (wanted?.enabled ? "installing" : "removing") : status?.state ?? (worker?.sdkReady ? "ready" : "missing");
  const s = STATE[state] ?? STATE.missing;

  return (
    <div className="card grid" style={{ gap: 16 }}>
      <div className="row between">
        <h2 style={{ margin: 0 }}>Build worker</h2>
        {worker ? (
          <span className={`badge ${worker.online ? "done" : "failed"}`}>
            {worker.online ? "Online" : `Offline since ${new Date(worker.lastSeen).toLocaleString()}`}
          </span>
        ) : (
          <span className="badge failed">Not started</span>
        )}
      </div>
      {worker?.online && worker.startedAt ? (
        <p className="field-help" style={{ marginTop: -8 }}>
          Running since {new Date(worker.startedAt).toLocaleString()}
          {mem ? ` · ${gb(mem.ramMb)} GB RAM, ${mem.swapMb ? `${gb(mem.swapMb)} GB swap` : "no swap"}` : ""}
        </p>
      ) : null}
      {mem && memoryShort(mem) ? (
        <div className="alert warn" style={{ display: "grid", gap: 8 }}>
          <span>
            This server has {gb(mem.ramMb)} GB of RAM and {mem.swapMb ? `${gb(mem.swapMb)} GB of` : "no"} swap. A Gradle build needs about 6 GB at its peak, so it can be
            stopped halfway with <i>exit code 137</i>. Add 8 GB of swap by running this on the server once, or build with EAS Cloud instead.
          </span>
          <div className="row between" style={{ alignItems: "flex-start", gap: 8 }}>
            <pre className="mono" style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 12, flex: 1 }}>{SWAP_CMD}</pre>
            <button className="quiet" onClick={copySwap}>{copied ? "Copied" : "Copy"}</button>
          </div>
          <span className="field-help">Swap needs 8 GB of free disk. The worker notices it within 15 seconds; no restart is needed.</span>
        </div>
      ) : null}
      {worker?.online && worker.sdkOnVolume === false ? (
        <div className="alert warn">
          {worker.sdkHome ?? "The SDK folder"} is not on a Docker volume. Anything installed there is deleted when the worker container is recreated. Make sure
          docker-compose.yml mounts <code>android-sdk:/opt/android-sdk</code> for the worker, then run <code>docker compose --profile build up -d worker</code>.
        </div>
      ) : null}
      {!worker?.online ? (
        <div className="alert warn">
          The worker is not running, so nothing here takes effect yet. Start it on the server with{" "}
          <code>docker compose --profile build up -d worker</code>.
        </div>
      ) : null}

      <div style={{ display: "grid", gap: 10, borderTop: "1px solid var(--line)", paddingTop: 16 }}>
        <div className="row between">
          <div className="grid" style={{ gap: 2 }}>
            <b>Android SDK</b>
            <span className="field-help">Needed for “Gradle only” and “EAS on this server”. EAS Cloud does not need it.</span>
          </div>
          <span className={`badge ${s.badge}`}>
            {s.label}
            {state === "ready" && status?.sizeMb ? `, ${(status.sizeMb / 1024).toFixed(1)} GB` : ""}
          </span>
        </div>

        {state === "missing" || state === "failed" ? (
          <p className="field-help">
            Downloads about 3 GB and uses 5 to 6 GB of disk. Takes 10 to 20 minutes. Building with Gradle on a 4 GB server can still run out of memory; if it does, use EAS Cloud. Installing accepts the <a href="https://developer.android.com/studio/terms" target="_blank" rel="noreferrer">Android SDK License Agreement</a>.
          </p>
        ) : null}
        {working && status?.message ? <p className="small">{status.message}…</p> : null}
        {state === "failed" && status?.message ? <div className="alert error">{status.message}</div> : null}
        {state === "missing" && status?.message && status.message !== "Removed" ? <div className="alert warn">{status.message}</div> : null}

        <div className="row">
          {state === "missing" ? <button disabled={busy || !worker?.online} onClick={() => set(true)}>Install Android SDK</button> : null}
          {state === "failed" ? <button disabled={busy || !worker?.online} onClick={() => set(true)}>Try again</button> : null}
          {state === "ready" || state === "failed" ? (
            <button className="danger" disabled={busy || !worker?.online} onClick={() => set(false)}>Remove</button>
          ) : null}
        </div>

        {status?.log && (working || state === "failed") ? <pre ref={logRef} className="log" style={{ height: 220 }}>{status.log}</pre> : null}
        {error ? <div className="alert error">{error}</div> : null}
      </div>
    </div>
  );
}
