import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import type { Theme } from "./types";

export type Palette = {
  primary: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  danger: string;
  radius: number;
  chart: string[];
};

const LIGHT = { background: "#F6F7FB", surface: "#FFFFFF", text: "#12141C", muted: "#6B7280", border: "#E5E7EB" };
const DARK = { background: "#0E1117", surface: "#171B24", text: "#F3F4F6", muted: "#9CA3AF", border: "#262C38" };
const CHART = ["#1F6F5C", "#D08A2E", "#3D6FB6", "#B5523B", "#7A8B3A", "#8A5A9E", "#4A9BA8", "#9C7A54"];

const Ctx = createContext<Palette>({ ...LIGHT, primary: "#1F6F5C", danger: "#EF4444", radius: 14, chart: CHART });

export function ThemeProvider({ theme, children }: { theme?: Theme; children: ReactNode }) {
  const system = useColorScheme();
  const palette = useMemo<Palette>(() => {
    const dark = theme?.mode === "dark" || (theme?.mode !== "light" && system === "dark");
    const base = dark ? DARK : LIGHT;
    return {
      primary: theme?.primary ?? "#1F6F5C",
      background: theme?.background ?? base.background,
      surface: theme?.surface ?? base.surface,
      text: theme?.text ?? base.text,
      muted: theme?.muted ?? base.muted,
      border: base.border,
      danger: "#EF4444",
      radius: theme?.radius ?? 14,
      chart: [theme?.primary ?? CHART[0], ...CHART.slice(1)],
    };
  }, [theme, system]);
  return <Ctx.Provider value={palette}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
