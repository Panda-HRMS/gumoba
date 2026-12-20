"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { androidLabel, type Project } from "@builder/models";
import { Shell } from "@/components/Shell";
import { api, errorText } from "@/lib/api";

type Summary = Omit<Project, "schema">;
const DEVICE: Record<string, string> = { both: "Phone and tablet", phone: "Phone", tablet: "Tablet" };

export default function AppsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Summary[] | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ projects: Summary[] }>("/projects")
      .then((r) => setProjects(r.projects))
      .catch((e) => setError(errorText(e)));
  }, []);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const r = await api<{ project: Project }>("/projects", { method: "POST", body: { name } });
      router.push(`/projects/${r.project.id}`);
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <Shell>
      <div className="head">
        <h1>Apps</h1>
        <form className="row" onSubmit={create}>
          <input placeholder="App name" aria-label="App name" value={name} onChange={(e) => setName(e.target.value)} required style={{ width: 240 }} />
          <button>Create app</button>
        </form>
      </div>
      {error ? <div className="alert error" style={{ marginBottom: 12 }}>{error}</div> : null}
      <div className="card" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Package</th>
              <th>Device</th>
              <th>Runs on</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {projects?.map((p) => (
              <tr key={p.id}>
                <td><Link href={`/projects/${p.id}`} style={{ fontWeight: 500 }}>{p.name}</Link></td>
                <td className="small muted">{p.androidPackage}</td>
                <td>{DEVICE[p.target.deviceType] ?? p.target.deviceType}</td>
                <td className="small">{androidLabel(p.target.android.minSdk)} and newer</td>
                <td>{p.publishedAt ? <span className="badge done">Published</span> : <span className="badge">Draft</span>}</td>
              </tr>
            ))}
            {projects?.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted" style={{ padding: 24 }}>No apps yet. Type a name above and choose Create app.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
