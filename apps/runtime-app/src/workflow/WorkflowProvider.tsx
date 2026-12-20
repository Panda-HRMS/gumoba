import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { useTheme } from "../theme";
import type { Row } from "../types";
import type { MessageStyle } from "./engine";

type Dialog = { kind: "message"; style: MessageStyle; title?: string; text: string; done(): void } | { kind: "confirm"; title: string; text?: string; okLabel?: string; done(yes: boolean): void };

type AppFlow = {
  values: Row;
  setValue(name: string, value: unknown): Promise<void>;
  message(style: Exclude<MessageStyle, "toast">, title: string | undefined, text: string): Promise<void>;
  confirm(title: string, text?: string, okLabel?: string): Promise<boolean>;
  loading(text: string | null): void;
};

const AppCtx = createContext<AppFlow | null>(null);

/** App-wide: saved values (like a login token), the success and failure pop-ups, and the loading pop-up. */
export function AppWorkflowProvider({ slug, children }: { slug: string; children: ReactNode }) {
  const t = useTheme();
  const key = `gumoba.values.${slug}`;
  const [values, setValues] = useState<Row>({});
  const valuesRef = useRef<Row>({});
  const [dialogs, setDialogs] = useState<Dialog[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (raw) {
          valuesRef.current = JSON.parse(raw);
          setValues(valuesRef.current);
        }
      })
      .catch(() => undefined);
  }, [key]);

  const api = useMemo<AppFlow>(
    () => ({
      values,
      async setValue(name, value) {
        valuesRef.current = { ...valuesRef.current, [name]: value };
        if (value === undefined || value === null || value === "") delete valuesRef.current[name];
        setValues(valuesRef.current);
        await AsyncStorage.setItem(key, JSON.stringify(valuesRef.current)).catch(() => undefined);
      },
      message: (style, title, text) => new Promise<void>((done) => setDialogs((d) => [...d, { kind: "message", style, title, text, done }])),
      confirm: (title, text, okLabel) => new Promise<boolean>((done) => setDialogs((d) => [...d, { kind: "confirm", title, text, okLabel, done }])),
      loading: setBusy,
    }),
    [values, key],
  );

  const top = dialogs[0];
  const close = (yes: boolean) => {
    setDialogs((d) => d.slice(1));
    if (top?.kind === "confirm") top.done(yes);
    else top?.done();
  };
  const tone = top?.kind === "message" ? top.style : "info";
  const color = tone === "success" ? "#1F9A4D" : tone === "error" ? t.danger : t.primary;
  const icon = tone === "success" ? "checkmark" : tone === "error" ? "close" : top?.kind === "confirm" ? "help" : "information";

  return (
    <AppCtx.Provider value={api}>
      {children}
      <Modal transparent visible={Boolean(busy) && !top} animationType="fade" statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: "#0007", alignItems: "center", justifyContent: "center" }}>
          <View style={{ backgroundColor: t.surface, borderRadius: 16, paddingVertical: 22, paddingHorizontal: 28, alignItems: "center", gap: 12, minWidth: 180 }}>
            <ActivityIndicator size="large" color={t.primary} />
            <Text style={{ color: t.text, fontSize: 15 }}>{busy}</Text>
          </View>
        </View>
      </Modal>
      <Modal transparent visible={Boolean(top)} animationType="fade" statusBarTranslucent onRequestClose={() => close(false)}>
        <View style={{ flex: 1, backgroundColor: "#0008", alignItems: "center", justifyContent: "center", padding: 28 }}>
          <View style={{ backgroundColor: t.surface, borderRadius: 20, padding: 24, alignItems: "center", gap: 10, width: "100%", maxWidth: 380 }}>
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={icon as any} size={30} color={color} />
            </View>
            {top?.title ? <Text style={{ color: t.text, fontSize: 18, fontWeight: "700", textAlign: "center" }}>{top.title}</Text> : null}
            {top?.text ? <Text style={{ color: t.muted, fontSize: 15, textAlign: "center", lineHeight: 21 }}>{top.text}</Text> : null}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 8, alignSelf: "stretch" }}>
              {top?.kind === "confirm" ? (
                <Pressable onPress={() => close(false)} style={{ flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: t.border, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: t.text, fontWeight: "600", fontSize: 15 }}>Cancel</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => close(true)} style={{ flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>{top?.kind === "confirm" ? top.okLabel || "OK" : "OK"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </AppCtx.Provider>
  );
}

export const useAppFlow = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error("AppWorkflowProvider missing");
  return c;
};

export type FieldState = { status: "checking" | "ok" | "fail"; message?: string } | { status: "error"; message: string };

type ScreenFlow = {
  /** Results saved by workflows on this screen, like "lama" from a field check. */
  vars: Row;
  fields: Record<string, FieldState>;
  setField(name: string, s: FieldState | undefined): void;
  setErrors(errors: Record<string, string>): void;
};

const ScreenCtx = createContext<ScreenFlow | null>(null);

export function ScreenWorkflowProvider({ children }: { children: ReactNode }) {
  const vars = useRef<Row>({}).current;
  const [fields, setFields] = useState<Record<string, FieldState>>({});
  const setField = useCallback((name: string, s: FieldState | undefined) => {
    setFields((f) => {
      const next = { ...f };
      if (s) next[name] = s;
      else delete next[name];
      return next;
    });
  }, []);
  const setErrors = useCallback((errors: Record<string, string>) => {
    setFields((f) => ({ ...f, ...Object.fromEntries(Object.entries(errors).map(([k, m]) => [k, { status: "error" as const, message: m }])) }));
  }, []);
  const api = useMemo(() => ({ vars, fields, setField, setErrors }), [vars, fields, setField, setErrors]);
  return <ScreenCtx.Provider value={api}>{children}</ScreenCtx.Provider>;
}

const NO_SCREEN: ScreenFlow = { vars: {}, fields: {}, setField: () => undefined, setErrors: () => undefined };
export const useScreenFlow = () => useContext(ScreenCtx) ?? NO_SCREEN;
