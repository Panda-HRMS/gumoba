import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useEffect, useState } from "react";
import tenant from "../../builder.config.json";
import type { AppSchema } from "../types";

type Remote = { version: number; schema: AppSchema };

const extra = (Constants.expoConfig?.extra ?? {}) as { slug?: string; apiUrl?: string };
const KEY = `schema:${extra.slug ?? tenant.slug}`;

export function useSchema() {
  const [schema, setSchema] = useState<AppSchema>(tenant.schema as unknown as AppSchema);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const cached = await AsyncStorage.getItem(KEY).catch(() => null);
      if (cached && live) setSchema((JSON.parse(cached) as Remote).schema);
      if (live) setReady(true);

      if (!extra.apiUrl || !extra.slug) return;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      try {
        const res = await fetch(`${extra.apiUrl}/api/public/apps/${extra.slug}`, { signal: ctrl.signal });
        if (!res.ok) return;
        const remote = (await res.json()) as Remote;
        const prev = cached ? (JSON.parse(cached) as Remote).version : 0;
        if (remote.version > prev) {
          await AsyncStorage.setItem(KEY, JSON.stringify(remote));
          if (live) setSchema(remote.schema);
        }
      } catch {
      } finally {
        clearTimeout(timer);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  return { schema, ready, slug: extra.slug ?? tenant.slug };
}
