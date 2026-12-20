import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Text, View } from "react-native";
import { useTheme } from "../../theme";
import type { FieldState } from "../../workflow/WorkflowProvider";

const OK = "#1F9A4D";

/** The ✓, ✗ or spinner inside a field. */
export function StatusIcon({ state }: { state?: FieldState }) {
  const t = useTheme();
  if (!state) return null;
  if (state.status === "checking") return <ActivityIndicator size="small" color={t.primary} />;
  if (state.status === "ok") return <Ionicons name="checkmark" size={20} color={OK} accessibilityLabel="Found" />;
  return <Ionicons name="close" size={20} color={t.danger} accessibilityLabel="Problem" />;
}

/** The line under a field: the check's message, or why the value was rejected. */
export function StatusLine({ state }: { state?: FieldState }) {
  const t = useTheme();
  if (!state?.message || state.status === "checking") return null;
  const ok = state.status === "ok";
  return (
    <View style={{ backgroundColor: ok ? "#1F9A4D14" : "transparent", borderRadius: 8, paddingHorizontal: ok ? 10 : 0, paddingVertical: ok ? 7 : 0 }}>
      <Text style={{ color: ok ? OK : t.danger, fontSize: 13 }}>{state.message}</Text>
    </View>
  );
}

export const borderFor = (state: FieldState | undefined, fallback: string, danger: string) =>
  state?.status === "ok" ? OK : state?.status === "fail" || state?.status === "error" ? danger : fallback;
