import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AppSchema } from "../types";

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";

export type AuthUser = { id: string; name: string | null; email: string; photo: string | null; provider: "google" };

type Auth = {
  enabled: boolean;
  ready: boolean;
  busy: boolean;
  user: AuthUser | null;
  signIn(): Promise<AuthUser | null>;
  signOut(): Promise<void>;
  /** A fresh Google access token, for Drive. */
  accessToken(): Promise<string>;
};

const Ctx = createContext<Auth>({
  enabled: false,
  ready: true,
  busy: false,
  user: null,
  signIn: async () => null,
  signOut: async () => undefined,
  accessToken: async () => {
    throw new Error("Google sign-in is off in this app");
  },
});

// The native module is missing in Expo Go and in builds made before it was added.
type GoogleModule = typeof import("@react-native-google-signin/google-signin");
let google: GoogleModule | null = null;
try {
  google = require("@react-native-google-signin/google-signin") as GoogleModule;
} catch {
  google = null;
}

/** Turns the library's error codes into something a user can act on. */
export function signInError(e: unknown): Error {
  const code = String((e as { code?: unknown })?.code ?? "");
  const codes = google?.statusCodes;
  if (codes && code === codes.PLAY_SERVICES_NOT_AVAILABLE) return new Error("Google Play services is missing or out of date on this phone.");
  if (codes && code === codes.IN_PROGRESS) return new Error("Sign-in is already open.");
  // DEVELOPER_ERROR (10): the Android OAuth client doesn't match this build.
  if (code === "10" || /DEVELOPER_ERROR/i.test(String((e as Error)?.message))) {
    return new Error("Google rejected this app. The package name or SHA-1 in Google Cloud does not match this build.");
  }
  if (code === "7" || /NETWORK_ERROR/i.test(String((e as Error)?.message))) return new Error("No internet connection.");
  return new Error((e as Error)?.message || "Google sign-in failed.");
}

const toUser = (u: { user: { id: string; name: string | null; email: string; photo: string | null } }): AuthUser => ({
  id: u.user.id,
  name: u.user.name,
  email: u.user.email,
  photo: u.user.photo,
  provider: "google",
});

export function AuthProvider({ schema, children }: { schema: AppSchema; children: ReactNode }) {
  const cfg = schema.app.auth?.google;
  const enabled = Boolean(cfg?.enabled && google);
  const wantsDrive = Boolean(schema.app.backup?.googleDrive);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(!enabled);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!enabled || !google || !cfg) return;
    google.GoogleSignin.configure({
      webClientId: cfg.webClientId,
      iosClientId: cfg.iosClientId,
      scopes: wantsDrive ? [DRIVE_SCOPE] : [],
    });
    let live = true;
    google.GoogleSignin.signInSilently()
      .then((r) => {
        if (live && r.type === "success") setUser(toUser(r.data));
      })
      .catch(() => undefined)
      .finally(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [enabled, cfg?.webClientId, cfg?.iosClientId, wantsDrive]);

  const signIn = useCallback(async () => {
    if (!google || !enabled) throw new Error("Google sign-in is not set up in this app build. Turn it on in the builder and build again.");
    setBusy(true);
    try {
      await google.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const r = await google.GoogleSignin.signIn();
      if (r.type !== "success") return null;
      const u = toUser(r.data);
      setUser(u);
      return u;
    } catch (e) {
      throw signInError(e);
    } finally {
      setBusy(false);
    }
  }, [enabled]);

  const signOut = useCallback(async () => {
    if (google && enabled) await google.GoogleSignin.signOut().catch(() => undefined);
    setUser(null);
  }, [enabled]);

  const accessToken = useCallback(async () => {
    if (!google || !enabled) throw new Error("Google sign-in is off in this app");
    if (!google.GoogleSignin.getCurrentUser()) {
      const r = await google.GoogleSignin.signInSilently().catch(() => null);
      if (!r || r.type !== "success") throw new Error("Sign in with Google first.");
      setUser(toUser(r.data));
    }
    const current = google.GoogleSignin.getCurrentUser();
    if (wantsDrive && current && !current.scopes.includes(DRIVE_SCOPE)) {
      const added = await google.GoogleSignin.addScopes({ scopes: [DRIVE_SCOPE] });
      if (!added) throw new Error("Drive access was not allowed.");
    }
    const { accessToken } = await google.GoogleSignin.getTokens();
    return accessToken;
  }, [enabled, wantsDrive]);

  const value = useMemo(() => ({ enabled, ready, busy, user, signIn, signOut, accessToken }), [enabled, ready, busy, user, signIn, signOut, accessToken]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
