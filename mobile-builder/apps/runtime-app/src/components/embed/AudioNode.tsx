import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import { mediaUrl } from "../../data/media";
import { bind } from "../../engine/bind";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

const clock = (s: number) => {
  const v = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

/** A song or sound with play/pause, a progress bar you can tap to jump, and the time. */
export function AudioNode({ node, ctx }: NodeProps) {
  const t = useTheme();
  const p = node.props ?? {};
  const uri = mediaUrl(bind(p.uri, ctx));
  const cover = mediaUrl(bind(p.cover, ctx));
  const player = useAudioPlayer(uri ? { uri } : null);
  const status = useAudioPlayerStatus(player);
  const focused = useIsFocused();
  const started = useRef(false);
  const [barW, setBarW] = useState(1);

  useEffect(() => {
    // Plays even when the phone is on silent, like music apps do.
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  }, []);
  useEffect(() => {
    player.loop = Boolean(p.loop);
  }, [player, p.loop]);
  useEffect(() => {
    if (p.autoplay && status.isLoaded && !started.current && focused) {
      started.current = true;
      player.play();
    }
  }, [p.autoplay, status.isLoaded, focused, player]);
  useEffect(() => {
    if (!focused) player.pause();
  }, [focused, player]);
  useEffect(() => {
    // At the end, go back to the start so the button plays it again.
    if (status.didJustFinish && !p.loop) player.seekTo(0);
  }, [status.didJustFinish, p.loop, player]);

  const progress = status.duration ? Math.min(1, status.currentTime / status.duration) : 0;
  const toggle = () => (status.playing ? player.pause() : player.play());
  const seek = (x: number) => {
    if (status.duration) player.seekTo((x / barW) * status.duration);
  };

  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, backgroundColor: t.surface, borderRadius: t.radius, borderWidth: 1, borderColor: t.border }, node.style]}>
      {cover ? (
        <Image source={{ uri: cover }} cachePolicy="memory-disk" style={{ width: 52, height: 52, borderRadius: 10 }} />
      ) : (
        <View style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: t.primary + "24", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="musical-notes" size={24} color={t.primary} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text numberOfLines={1} style={{ color: t.text, fontWeight: "600", fontSize: 15 }}>{String(bind(p.title, ctx) ?? "Untitled")}</Text>
        {p.artist ? <Text numberOfLines={1} style={{ color: t.muted, fontSize: 13 }}>{String(bind(p.artist, ctx))}</Text> : null}
        <Pressable
          onLayout={(e: LayoutChangeEvent) => setBarW(e.nativeEvent.layout.width || 1)}
          onPress={(e) => seek(e.nativeEvent.locationX)}
          hitSlop={8}
          accessibilityRole="adjustable"
          accessibilityLabel="Position"
          accessibilityValue={{ min: 0, max: Math.round(status.duration || 0), now: Math.round(status.currentTime || 0) }}
          style={{ height: 14, justifyContent: "center", marginTop: 4 }}
        >
          <View style={{ height: 4, borderRadius: 2, backgroundColor: t.border }}>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: t.primary, width: `${progress * 100}%` }} />
          </View>
        </Pressable>
        <Text style={{ color: t.muted, fontSize: 11 }}>
          {clock(status.currentTime)} / {status.duration ? clock(status.duration) : "–:––"}
        </Text>
      </View>
      <Pressable
        onPress={toggle}
        disabled={!uri || !status.isLoaded}
        accessibilityRole="button"
        accessibilityLabel={status.playing ? "Pause" : "Play"}
        style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: t.primary, alignItems: "center", justifyContent: "center", opacity: uri ? 1 : 0.5 }}
      >
        {uri && !status.isLoaded ? <ActivityIndicator color="#fff" /> : <Ionicons name={status.playing ? "pause" : "play"} size={22} color="#fff" style={{ marginLeft: status.playing ? 0 : 2 }} />}
      </Pressable>
    </View>
  );
}
