"use client";

import type { HttpAnswer, HttpCall } from "@builder/schema";
import { api } from "../../lib/api";

type ToolAnswer = { ok: true; status: number; ms: number; json?: unknown; text?: string } | { ok: false; error: string };

/** Sends a workflow's HTTP call through the server, because browsers block most APIs with CORS. */
export async function httpViaServer(call: HttpCall): Promise<HttpAnswer & { ms?: number }> {
  try {
    const r = await api<ToolAnswer>("/tools/http-test", {
      method: "POST",
      body: { method: call.method, url: call.url, headers: call.headers, body: call.body, timeoutMs: Math.min(Math.max(call.timeoutMs, 1000), 60_000) },
    });
    if (!r.ok) return { status: null, body: null, error: r.error };
    return { status: r.status, body: r.json !== undefined ? r.json : (r.text ?? null), ms: r.ms };
  } catch (e) {
    return { status: null, body: null, error: (e as Error).message };
  }
}
