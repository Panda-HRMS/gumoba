"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Project, TargetConfig } from "@builder/models";
import type { AppSchema } from "@builder/schema";
import { Builder } from "@/builder/Builder";
import { BrandingPanel } from "@/components/BrandingPanel";
import { DataApiPanel } from "@/components/DataApiPanel";
import { BuildPanel } from "@/components/BuildPanel";
import { SchemaEditor } from "@/components/SchemaEditor";
import { Shell } from "@/components/Shell";
import { TargetForm } from "@/components/TargetForm";
import { api, errorText } from "@/lib/api";

type Tab = "design" | "data" | "brand" | "device" | "build" | "info";
type Res = { project: Project; warnings: string[] };
const TABS: [Tab, string][] = [
  ["design", "Design"],
  ["data", "Data"],
  ["brand", "Icon & splash"],
  ["device", "Devices"],
  ["build", "Build"],
  ["info", "App info"],
];

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<Res | null>(null);
  const [available, setAvailable] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("design");
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = (kind: "ok" | "error", text: string) => {
    setToast({ kind, text });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), kind === "error" ? 7000 : 3000);
  };

  useEffect(() => {
    api<Res>(`/projects/${id}`).then(setData).catch((e) => notify("error", errorText(e)));
    api<{ expoSdks: { id: string; available: boolean }[] }>("/system").then((s) => setAvailable(s.expoSdks.filter((x) => x.available).map((x) => x.id)));
  }, [id]);

  const save = async (body: Record<string, unknown>, okText: string) => {
    try {
      setData(await api<Res>(`/projects/${id}`, { method: "PUT", body }));
      notify("ok", okText);
      return true;
    } catch (e) {
      notify("error", errorText(e));
      return false;
    }
  };

  const publish = async () => {
    try {
      const r = await api<{ project: Project }>(`/projects/${id}/publish`, { method: "POST" });
      setData((d) => (d ? { ...d, project: r.project } : d));
      notify("ok", "Published. Installed apps load this version the next time they open.");
    } catch (e) {
      notify("error", errorText(e));
    }
  };

  if (!data) return <Shell>{toast ? <div className="alert error">{toast.text}</div> : <p className="muted">Loading…</p>}</Shell>;
  const p = data.project;

  return (
    <Shell full>
      <div className="project-bar">
        <h1>{p.name}</h1>
        <div className="tabs" role="tablist">
          {TABS.map(([t, label]) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
              {label}
            </button>
          ))}
        </div>
        <span className="small muted num">Version {p.version}{p.publishedAt ? "" : ", not published"}</span>
        <button onClick={publish}>Publish</button>
      </div>

      <div className={`project-body${tab === "design" ? " flush" : ""}`}>
        <div style={{ display: tab === "design" ? "contents" : "none" }}>
          <Builder
            value={p.schema as AppSchema}
            tablet={p.target.deviceType === "tablet"}
            onSave={(schema) => save({ schema }, "Design saved. Publish to send it to installed apps.")}
          />
        </div>
        {tab !== "design" ? (
          <div className="grid" style={{ gap: 16, maxWidth: 1040 }}>
            {data.warnings.map((w) => <div key={w} className="alert warn">{w}</div>)}
            {tab === "device" ? (
              <div className="card"><TargetForm value={p.target} available={available} onSave={async (target: TargetConfig) => void (await save({ target }, "Device settings saved."))} /></div>
            ) : null}
            {tab === "data" ? <DataApiPanel projectId={p.id} /> : null}
            {tab === "brand" ? (
              <BrandingPanel
                projectId={p.id}
                appName={p.name}
                branding={p.branding}
                onSaved={async (branding) => {
                  const ok = await save({ branding }, "Icon and splash saved.");
                  if (!ok) throw new Error("Could not save the colors.");
                }}
              />
            ) : null}
            {tab === "build" ? <BuildPanel projectId={p.id} published={Boolean(p.publishedAt)} /> : null}
            {tab === "info" ? (
              <div className="card">
                <InfoForm
                  project={p}
                  onSave={(b) => save(b, "App info saved.")}
                  onDelete={async () => {
                    if (!confirm(`Delete ${p.name} and all its builds? This cannot be undone.`)) return;
                    await api(`/projects/${p.id}`, { method: "DELETE" });
                    router.replace("/projects");
                  }}
                />
              </div>
            ) : null}
            {tab === "info" ? (
              <details className="card advanced">
                <summary>
                  <strong>Design JSON</strong>
                  <span className="muted">For backups, copying a design between servers, or bulk edits. The Design tab is easier for everything else.</span>
                </summary>
                <SchemaEditor name={p.name} value={p.schema} onSave={async (schema) => void (await save({ schema }, "Design saved."))} />
              </details>
            ) : null}
          </div>
        ) : null}
      </div>
      {toast ? <div className={`toast${toast.kind === "error" ? " error" : ""}`} role="status">{toast.text}</div> : null}
    </Shell>
  );
}

function InfoForm({ project, onSave, onDelete }: { project: Project; onSave: (b: Record<string, unknown>) => void; onDelete: () => void }) {
  const [name, setName] = useState(project.name);
  const [pkg, setPkg] = useState(project.androidPackage);
  const [eas, setEas] = useState(project.easProjectId ?? "");
  return (
    <div className="grid" style={{ gap: 20, maxWidth: 760 }}>
      <div className="form-grid">
        <label>
          App name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Android package
          <input value={pkg} onChange={(e) => setPkg(e.target.value)} />
          <span className="field-help">Cannot change after the app is on Google Play.</span>
        </label>
        <label>
          EAS project ID
          <input value={eas} onChange={(e) => setEas(e.target.value)} placeholder="Only needed for EAS builds" />
          <span className="field-help">Only for EAS builds. The project on expo.dev must use the slug <code>{project.slug}</code>. <a href="/guides/eas">How to get it</a></span>
        </label>
        <label>
          Slug
          <input value={project.slug} disabled />
          <span className="field-help">Used in the app download address. Set at creation.</span>
        </label>
      </div>
      <div className="row between">
        <button onClick={() => onSave({ name, androidPackage: pkg, easProjectId: eas.trim() || null })}>Save app info</button>
        <button className="danger" onClick={onDelete}>Delete app</button>
      </div>
    </div>
  );
}
