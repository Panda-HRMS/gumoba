import { Switch, Text, View } from "react-native";
import { useField } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function SwitchNode({ node }: NodeProps) {
  const t = useTheme();
  const field = useField(node.props?.name);
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, node.style]}>
      <Text style={{ color: t.text }}>{node.props?.label ?? ""}</Text>
      <Switch value={Boolean(field.value)} onValueChange={field.set} trackColor={{ true: t.primary }} />
    </View>
  );
}
