"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, errorText, token } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ needsSetup: boolean }>("/auth/status")
      .then((r) => setNeedsSetup(r.needsSetup))
      .catch((e) => setError(errorText(e)));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api<{ token: string }>(needsSetup ? "/auth/setup" : "/auth/login", { method: "POST", body: { email, password } });
      token.set(r.token);
      router.replace("/");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="center">
      <form className="card grid" style={{ width: 360, gap: 14 }} onSubmit={submit}>
        <span className="brand">
          <span className="brand-mark" aria-hidden />
          Mobile Builder
        </span>
        <h1>{needsSetup ? "Create the admin account" : "Sign in"}</h1>
        {needsSetup ? <p className="muted small">No accounts exist yet. The first account becomes the admin.</p> : null}
        <label>
          Email
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" autoComplete={needsSetup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          <span className="field-help">At least 8 characters.</span>
        </label>
        {error ? <div className="alert error">{error}</div> : null}
        <button disabled={busy || needsSetup === null} style={{ height: 34 }}>
          {needsSetup ? "Create account" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
