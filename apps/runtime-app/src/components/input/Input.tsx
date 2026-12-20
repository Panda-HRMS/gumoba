import { Text, TextInput, View } from "react-native";
import { useField, useForm } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";
import { useFieldCheck } from "../../workflow/useFieldCheck";
import { borderFor, StatusIcon, StatusLine } from "./FieldStatus";

export function Input({ node, ctx }: NodeProps) {
  const t = useTheme();
  const p = node.props ?? {};
  const field = useField(p.name);
  const form = useForm();
  const check = useFieldCheck(node, ctx);
  const numeric = p.keyboard === "number";
  const locked = Boolean(form?.busy);
  return (
    <View style={[{ gap: 6, opacity: locked ? 0.6 : 1 }, node.style]}>
      {p.label ? <Text style={{ color: t.muted, fontSize: 13 }}>{p.label}</Text> : null}
      <View
        style={{
          flexDirection: "row",
          alignItems: p.multiline ? "flex-start" : "center",
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: borderFor(check.state, t.border, t.danger),
          borderRadius: t.radius,
          paddingRight: check.state ? 12 : 0,
        }}
      >
        <TextInput
          value={field.value == null ? "" : String(field.value)}
          editable={!locked}
          onChangeText={(v) => {
            check.changed();
            field.set(numeric ? (v === "" ? undefined : Number(v.replace(",", "."))) : v);
          }}
          onEndEditing={(e) => check.check(e.nativeEvent.text)}
          onSubmitEditing={(e) => check.check(e.nativeEvent.text)}
          placeholder={p.placeholder}
          placeholderTextColor={t.muted}
          keyboardType={numeric ? "decimal-pad" : p.keyboard === "email" ? "email-address" : "default"}
          returnKeyType={check.hasCheck ? "search" : undefined}
          secureTextEntry={Boolean(p.secure)}
          multiline={Boolean(p.multiline)}
          style={{
            flex: 1,
            color: t.text,
            paddingHorizontal: 12,
            paddingVertical: 10,
            minHeight: p.multiline ? 90 : 46,
            textAlignVertical: p.multiline ? "top" : "center",
          }}
        />
        <StatusIcon state={check.state} />
      </View>
      <StatusLine state={check.state} />
    </View>
  );
}
