"use client";

const TOKEN_KEY = "builder.token";

export const token = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const t = token.get();
  const res = await fetch(`/api${path}`, {
    method: init.method ?? "GET",
    headers: {
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 401 && !path.startsWith("/auth/")) {
    token.clear();
    window.location.href = "/login";
  }
  if (res.status === 204) return undefined as T;
  const type = res.headers.get("content-type") ?? "";
  const data = type.includes("json") ? await res.json() : await res.text();
  if (!res.ok) {
    const e = (data as any)?.error ?? {};
    throw new ApiError(res.status, e.code ?? "HTTP", e.message ?? `HTTP ${res.status}`, e.details);
  }
  return data as T;
}

export async function downloadBuild(id: string): Promise<{ external: boolean }> {
  const r = await api<{ url: string; external: boolean; filename?: string }>(`/builds/${id}/download-link`, { method: "POST" });
  if (r.external) {
    window.open(r.url, "_blank", "noopener");
    return { external: true };
  }
  const a = Object.assign(document.createElement("a"), { href: r.url, download: r.filename ?? "" });
  document.body.appendChild(a);
  a.click();
  a.remove();
  return { external: false };
}

export const errorText = (e: unknown) => {
  if (e instanceof ApiError && Array.isArray(e.details)) {
    return `${e.message}: ${(e.details as { path: string; message: string }[]).map((d) => `${d.path} ${d.message}`).join("; ")}`;
  }
  return e instanceof Error ? e.message : String(e);
};

/** GET that returns raw bytes, for images behind sign-in. Null on 404. */
export async function apiBlob(path: string): Promise<Blob | null> {
  const t = token.get();
  const res = await fetch(`/api${path}`, { headers: t ? { Authorization: `Bearer ${t}` } : {} });
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(res.status, "HTTP", `HTTP ${res.status}`);
  return res.blob();
}

/** PUT raw bytes, such as a PNG. */
export async function apiUpload(path: string, blob: Blob): Promise<void> {
  const t = token.get();
  const res = await fetch(`/api${path}`, {
    method: "PUT",
    headers: { "Content-Type": blob.type || "application/octet-stream", ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: blob,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const e = (data as any)?.error ?? {};
    throw new ApiError(res.status, e.code ?? "HTTP", e.message ?? `HTTP ${res.status}`, e.details);
  }
}
