import { Text, TextInput, View } from "react-native";
import { useField } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function Input({ node }: NodeProps) {
  const t = useTheme();
  const p = node.props ?? {};
  const field = useField(p.name);
  const numeric = p.keyboard === "number";
  return (
    <View style={[{ gap: 6 }, node.style]}>
      {p.label ? <Text style={{ color: t.muted, fontSize: 13 }}>{p.label}</Text> : null}
      <TextInput
        value={field.value == null ? "" : String(field.value)}
        onChangeText={(v) => field.set(numeric ? (v === "" ? undefined : Number(v.replace(",", "."))) : v)}
        placeholder={p.placeholder}
        placeholderTextColor={t.muted}
        keyboardType={numeric ? "decimal-pad" : p.keyboard === "email" ? "email-address" : "default"}
        secureTextEntry={Boolean(p.secure)}
        multiline={Boolean(p.multiline)}
        style={{
          backgroundColor: t.surface,
          color: t.text,
          borderWidth: 1,
          borderColor: t.border,
          borderRadius: t.radius,
          paddingHorizontal: 12,
          paddingVertical: 10,
          minHeight: p.multiline ? 90 : undefined,
          textAlignVertical: p.multiline ? "top" : "center",
        }}
      />
    </View>
  );
}
