import { Ionicons } from "@expo/vector-icons";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { toast } from "../../engine/actions";
import { useField } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function VoiceInput({ node }: NodeProps) {
  const t = useTheme();
  const field = useField(node.props?.name);
  const [listening, setListening] = useState(false);
  const [text, setText] = useState("");

  useSpeechRecognitionEvent("start", () => setListening(true));
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("result", (e) => {
    const transcript = e.results[0]?.transcript ?? "";
    setText(transcript);
    if (e.isFinal) field.set(transcript);
  });
  useSpeechRecognitionEvent("error", (e) => toast(e.message));

  const toggle = async () => {
    if (listening) return ExpoSpeechRecognitionModule.stop();
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) return toast("Microphone permission denied");
    ExpoSpeechRecognitionModule.start({ lang: node.props?.lang ?? "id-ID", interimResults: true });
  };

  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 12 }, node.style]}>
      <Pressable onPress={toggle} style={{ backgroundColor: listening ? t.danger : t.primary, borderRadius: 999, padding: 12 }}>
        <Ionicons name={listening ? "stop" : "mic"} size={20} color="#fff" />
      </Pressable>
      <Text style={{ color: text ? t.text : t.muted, flex: 1 }}>{text || (node.props?.placeholder ?? "Tap to speak")}</Text>
    </View>
  );
}
