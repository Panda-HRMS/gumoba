import * as Haptics from "expo-haptics";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { useRunAction } from "../../engine/actions";
import { bind } from "../../engine/bind";
import { useForm } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";
import { useWorkflow } from "../../workflow/useWorkflow";

export function Button({ node, ctx }: NodeProps) {
  const t = useTheme();
  const run = useRunAction();
  const runFlow = useWorkflow();
  const form = useForm();
  const [busy, setBusy] = useState(false);
  const variant = node.props?.variant ?? "primary";
  const solid = variant === "primary" || variant === "danger";
  const color = variant === "danger" ? t.danger : t.primary;

  const onPress = async () => {
    if (busy) return;
    setBusy(true);
    form?.setBusy?.(true);
    Haptics.selectionAsync().catch(() => undefined);
    try {
      if (node.workflow) await runFlow(node.workflow, ctx);
      else {
        await run(node.onPress, { ...ctx, form: form?.values ?? ctx.form });
        if (node.onPress?.action === "createRecord") form?.reset();
      }
    } finally {
      setBusy(false);
      form?.setBusy?.(false);
    }
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      style={({ pressed }) => [
        {
          backgroundColor: solid ? color : "transparent",
          borderWidth: solid ? 0 : 1,
          borderColor: color,
          borderRadius: t.radius,
          paddingVertical: 12,
          paddingHorizontal: 16,
          alignItems: "center",
          opacity: pressed ? 0.8 : 1,
        },
        node.style,
      ]}
    >
      {busy && (!node.workflow || (node.workflow.loading ?? "button") === "button") ? (
        <ActivityIndicator color={solid ? "#fff" : color} />
      ) : (
        <Text style={{ color: solid ? "#fff" : color, fontWeight: "600" }}>{String(bind(node.props?.label ?? "Button", ctx))}</Text>
      )}
    </Pressable>
  );
}
