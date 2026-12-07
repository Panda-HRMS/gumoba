"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DashboardStats } from "@builder/models";
import { Bars, Donut } from "@/components/charts";
import { Shell } from "@/components/Shell";
import { api, errorText } from "@/lib/api";

const STATUS_LABEL: Record<string, string> = { done: "Finished", failed: "Failed", running: "Running", queued: "Waiting", canceled: "Canceled" };
const DEVICE_LABEL: Record<string, string> = { both: "Phone and tablet", phone: "Phone only", tablet: "Tablet" };

export default function OverviewPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<DashboardStats>("/dashboard").then(setStats).catch((e) => setError(errorText(e)));
  }, []);

  return (
    <Shell>
      <div className="head">
        <h1>Overview</h1>
        <Link href="/projects"><button className="ghost">Open apps</button></Link>
      </div>
      {error ? <div className="alert error">{error}</div> : null}
      {stats ? (
        <div className="grid">
          <div className="grid cols-4">
            <Stat label="Apps" value={stats.totals.projects} />
            <Stat label="Builds" value={stats.totals.builds} />
            <Stat label="Finished builds" value={stats.totals.buildsDone} />
            <Stat label="Failed builds" value={stats.totals.buildsFailed} />
          </div>
          <div className="card">
            <h2>Builds per day, last 14 days</h2>
            <Bars data={stats.buildsPerDay} />
          </div>
          <div className="grid cols-2">
            <div className="card">
              <h2>Build results</h2>
              <Donut data={stats.buildsByStatus.map((d) => ({ ...d, label: STATUS_LABEL[d.label] ?? d.label, key: d.label }))} />
            </div>
            <div className="card">
              <h2>Apps by device</h2>
              <Donut data={stats.projectsByDevice.map((d) => ({ ...d, label: DEVICE_LABEL[d.label] ?? d.label }))} />
            </div>
          </div>
        </div>
      ) : (
        !error && <p className="muted">Loading…</p>
      )}
    </Shell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="card stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
    </div>
  );
}
