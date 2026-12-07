import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRunAction } from "../../engine/actions";
import { useField } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function ScanQr({ node, ctx }: NodeProps) {
  const t = useTheme();
  const run = useRunAction();
  const field = useField(node.props?.name);
  const [perm, request] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const locked = useRef(false);

  const start = async () => {
    const granted = perm?.granted || (await request()).granted;
    if (granted) {
      locked.current = false;
      setOpen(true);
    }
  };

  const onScan = ({ data }: { data: string }) => {
    if (locked.current) return;
    locked.current = true;
    setOpen(false);
    field.set(data);
    run(node.onPress, { ...ctx, params: { ...ctx.params, scanned: data } });
  };

  if (!open) {
    return (
      <Pressable onPress={start} style={[{ backgroundColor: t.primary, borderRadius: t.radius, padding: 12, alignItems: "center" }, node.style]}>
        <Text style={{ color: "#fff", fontWeight: "600" }}>{node.props?.label ?? "Scan QR code"}</Text>
      </Pressable>
    );
  }

  return (
    <View style={[{ height: 280, borderRadius: t.radius, overflow: "hidden" }, node.style]}>
      <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr", "ean13", "code128"] }} onBarcodeScanned={onScan} />
      <Pressable onPress={() => setOpen(false)} style={{ position: "absolute", top: 8, right: 8, backgroundColor: "#0008", borderRadius: 999, padding: 8 }}>
        <Text style={{ color: "#fff" }}>Close</Text>
      </Pressable>
    </View>
  );
}
