"use client";

import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { APP_VERSION, CHANGELOG } from "@builder/models";
import { api, errorText } from "@/lib/api";

type Sdk = { id: string; rn: string; react: string; minAndroidApi: number; compileSdk: number; targetSdk: number; node: string; released: string; available: boolean };
type Info = { version?: string; iosEnabled: boolean; tabletBreakpointDp: number; expoSdks: Sdk[] };

export default function SystemPage() {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");
  const [worker, setWorker] = useState<{ online: boolean; version: string | null } | null | undefined>(undefined);
  useEffect(() => {
    api<Info>("/system").then(setInfo).catch((e) => setError(errorText(e)));
    api<{ worker: { online: boolean; version: string | null } | null }>("/system/worker").then((r) => setWorker(r.worker), () => setWorker(null));
  }, []);
  const serverV = info ? info.version ?? "before 0.6.0" : "…";
  const workerV = worker === undefined ? "…" : !worker ? "not started" : worker.version ?? "before 0.6.0";
  const behind = (info && serverV !== APP_VERSION) || (worker?.online && workerV !== APP_VERSION);

  return (
    <Shell>
      <div className="head"><h1>System</h1></div>
      {error ? <div className="alert error">{error}</div> : null}
      <div className="card" style={{ display: "grid", gap: 16, marginBottom: 16 }}>
        <div className="versions">
          <div><span className="muted small">Panel</span><b>{APP_VERSION}</b></div>
          <div><span className="muted small">Server</span><b>{serverV}</b></div>
          <div><span className="muted small">Build worker</span><b>{workerV}</b>{worker && !worker.online ? <span className="small muted">offline</span> : null}</div>
        </div>
        {behind ? (
          <div className="alert warn">
            Not every part runs the same version, so the update is incomplete. On the server, in the project folder, run{" "}
            <code>docker compose up -d --build</code> and <code>docker compose --profile build up -d --build worker</code>, then press Ctrl+F5.
          </div>
        ) : null}
        <ol className="changes">
          {CHANGELOG.map((c) => (
            <li key={c.version}>
              <h3>{c.version}{c.version === APP_VERSION ? " (this version)" : ""}</h3>
              <ul>{c.changes.map((x) => <li key={x}>{x}</li>)}</ul>
            </li>
          ))}
        </ol>
      </div>
      {info ? (
        <div className="grid">
          <div className="card" style={{ padding: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Expo SDK</th>
                  <th>React Native</th>
                  <th>React</th>
                  <th>Oldest Android</th>
                  <th>Compile / target</th>
                  <th>Node.js</th>
                  <th>Released</th>
                  <th>On this server</th>
                </tr>
              </thead>
              <tbody>
                {info.expoSdks.map((s) => (
                  <tr key={s.id}>
                    <td>{s.id}</td>
                    <td>{s.rn}</td>
                    <td>{s.react}</td>
                    <td>API {s.minAndroidApi}</td>
                    <td className="num">{s.compileSdk} / {s.targetSdk}</td>
                    <td className="small">{s.node}</td>
                    <td className="small num">{s.released}</td>
                    <td>{s.available ? <span className="badge done">Enabled</span> : <span className="badge">Off</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card grid" style={{ gap: 6 }}>
            <p>A screen counts as a tablet when its shortest side is at least {info.tabletBreakpointDp} dp.</p>
            <p className="muted">iOS builds are {info.iosEnabled ? "on" : "off. See the iOS guide in docs to turn them on"}.</p>
          </div>
        </div>
      ) : null}
    </Shell>
  );
}
