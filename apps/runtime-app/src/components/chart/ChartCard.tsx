import type { ReactNode } from "react";
import { Text, View, type LayoutChangeEvent } from "react-native";
import { useTheme } from "../../theme";

type Props = { title?: string; subtitle?: string; style?: object; onLayout?: (e: LayoutChangeEvent) => void; children: ReactNode };

export function ChartCard({ title, subtitle, style, onLayout, children }: Props) {
  const t = useTheme();
  return (
    <View
      onLayout={onLayout}
      style={[{ backgroundColor: t.surface, borderRadius: t.radius, padding: 16, gap: 12, borderWidth: 1, borderColor: t.border }, style]}
    >
      {title ? (
        <View style={{ gap: 2 }}>
          <Text style={{ color: t.text, fontSize: 16, fontWeight: "600" }}>{title}</Text>
          {subtitle ? <Text style={{ color: t.muted, fontSize: 12 }}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}
