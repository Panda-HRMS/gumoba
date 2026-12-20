import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRunAction } from "../../engine/actions";
import { useField } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";
import { useFieldCheck } from "../../workflow/useFieldCheck";
import { StatusLine } from "../input/FieldStatus";

export function ScanQr({ node, ctx }: NodeProps) {
  const t = useTheme();
  const run = useRunAction();
  const field = useField(node.props?.name);
  const check = useFieldCheck(node, ctx);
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
    if (node.onCheck) void check.check(data);
    else run(node.onPress, { ...ctx, params: { ...ctx.params, scanned: data } });
  };

  if (!open) {
    const busy = check.state?.status === "checking";
    return (
      <View style={[{ gap: 6 }, node.style]}>
        <Pressable onPress={start} disabled={busy} style={{ backgroundColor: t.primary, borderRadius: t.radius, padding: 12, alignItems: "center", opacity: busy ? 0.7 : 1 }}>
          <Text style={{ color: "#fff", fontWeight: "600" }}>{busy ? "Checking…" : field.value && check.hasCheck ? `${field.value}  ·  scan again` : node.props?.label ?? "Scan QR code"}</Text>
        </Pressable>
        <StatusLine state={check.state?.status === "ok" || check.state?.status === "fail" ? check.state : undefined} />
      </View>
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
