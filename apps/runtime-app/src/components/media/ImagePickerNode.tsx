import { Ionicons } from "@expo/vector-icons";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Image, Pressable, Text } from "react-native";
import { toast } from "../../engine/actions";
import { useField } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function ImagePickerNode({ node }: NodeProps) {
  const t = useTheme();
  const p = node.props ?? {};
  const field = useField(p.name);

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
    if (res.canceled || !res.assets[0]) return;
    try {
      const ctx = ImageManipulator.manipulate(res.assets[0].uri);
      ctx.resize({ width: Number(p.maxWidth ?? 1280) });
      const img = await ctx.renderAsync();
      const saved = await img.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
      field.set(saved.uri);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const uri = field.value ? String(field.value) : undefined;
  return (
    <Pressable
      onPress={pick}
      style={[
        { borderWidth: 1, borderStyle: "dashed", borderColor: t.border, borderRadius: t.radius, padding: 16, alignItems: "center", gap: 8 },
        node.style,
      ]}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: t.radius }} />
      ) : (
        <Ionicons name="image-outline" size={28} color={t.muted} />
      )}
      <Text style={{ color: t.muted }}>{p.label ?? (uri ? "Change photo" : "Choose photo")}</Text>
    </Pressable>
  );
}
