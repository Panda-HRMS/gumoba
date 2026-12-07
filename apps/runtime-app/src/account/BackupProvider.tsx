import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore } from "../data/DataProvider";
import type { AppSchema } from "../types";
import { useAuth } from "./AuthProvider";
import { downloadBackup, uploadBackup, type BackupData } from "./drive";

type Backup = {
  enabled: boolean;
  busy: "backup" | "restore" | null;
  lastBackup: string | null;
  error: string | null;
  backupNow(): Promise<void>;
  /** Replaces the phone's data with the copy in Drive. Returns false when there is no backup yet. */
  restore(): Promise<boolean>;
};

const Ctx = createContext<Backup>({
  enabled: false,
  busy: null,
  lastBackup: null,
  error: null,
  backupNow: async () => {
    throw new Error("Drive backup is off in this app");
  },
  restore: async () => false,
});

const DAY = 24 * 60 * 60 * 1000;

export function BackupProvider({ schema, slug, children }: { schema: AppSchema; slug: string; children: ReactNode }) {
  const auth = useAuth();
  const store = useStore();
  const enabled = Boolean(schema.app.backup?.googleDrive && auth.enabled);
  const key = `backup.last.${slug.replace(/[^A-Za-z0-9._-]/g, "_")}`;
  const [busy, setBusy] = useState<Backup["busy"]>(null);
  const [lastBackup, setLast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const autoDone = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    SecureStore.getItemAsync(key)
      .then(setLast)
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, [enabled, key]);

  const local = useMemo(() => schema.dataSources.filter((d) => d.provider === "sqlite"), [schema]);

  const backupNow = useCallback(async () => {
    if (!enabled) throw new Error("Drive backup is off in this app");
    setBusy("backup");
    setError(null);
    try {
      const sources: BackupData["sources"] = {};
      for (const d of local) {
        const a = await store.adapter(d.id);
        sources[d.id] = (await a.exportRows?.()) ?? [];
      }
      const token = await auth.accessToken();
      const file = await uploadBackup(token, slug, { format: "mobile-builder-backup", version: 1, app: slug, createdAt: new Date().toISOString(), sources });
      const at = file.modifiedTime ?? new Date().toISOString();
      setLast(at);
      await SecureStore.setItemAsync(key, at).catch(() => undefined);
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      setBusy(null);
    }
  }, [enabled, local, store, auth, slug, key]);

  const restore = useCallback(async () => {
    if (!enabled) throw new Error("Drive backup is off in this app");
    setBusy("restore");
    setError(null);
    try {
      const token = await auth.accessToken();
      const found = await downloadBackup(token, slug);
      if (!found) return false;
      for (const d of local) {
        const rows = found.data.sources[d.id];
        if (!rows) continue;
        const a = await store.adapter(d.id);
        await a.importRows?.(rows);
      }
      store.bump();
      setLast(found.file.modifiedTime);
      return true;
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      setBusy(null);
    }
  }, [enabled, local, store, auth, slug]);

  // Daily backup, quietly, once the user is signed in.
  useEffect(() => {
    if (!enabled || !loaded || !schema.app.backup?.daily || !auth.user || autoDone.current || busy) return;
    if (lastBackup && Date.now() - Date.parse(lastBackup) < DAY) return;
    autoDone.current = true;
    backupNow().catch(() => undefined);
  }, [enabled, loaded, schema.app.backup?.daily, auth.user, lastBackup, busy, backupNow]);

  const value = useMemo(() => ({ enabled, busy, lastBackup, error, backupNow, restore }), [enabled, busy, lastBackup, error, backupNow, restore]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useBackup = () => useContext(Ctx);
