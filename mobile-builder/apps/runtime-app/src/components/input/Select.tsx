import { Pressable, Text, View } from "react-native";
import { useField } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function Select({ node }: NodeProps) {
  const t = useTheme();
  const p = node.props ?? {};
  const field = useField(p.name);
  const options: string[] = Array.isArray(p.options) ? p.options.map(String) : [];
  return (
    <View style={[{ gap: 6 }, node.style]}>
      {p.label ? <Text style={{ color: t.muted, fontSize: 13 }}>{p.label}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => {
          const active = field.value === o;
          return (
            <Pressable
              key={o}
              onPress={() => field.set(o)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: active ? t.primary : t.border,
                backgroundColor: active ? t.primary : t.surface,
              }}
            >
              <Text style={{ color: active ? "#fff" : t.text, fontSize: 13 }}>{o}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
