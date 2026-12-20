import { useEvent } from "expo";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useIsFocused } from "@react-navigation/native";
import { useEffect } from "react";
import { Text, View } from "react-native";
import { mediaUrl } from "../../data/media";
import { bind } from "../../engine/bind";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function VideoNode({ node, ctx }: NodeProps) {
  const t = useTheme();
  const p = node.props ?? {};
  const uri = mediaUrl(bind(p.uri, ctx));
  const poster = mediaUrl(bind(p.poster, ctx));
  const focused = useIsFocused();
  // The player keeps the downloaded video while the screen is open; useCaching keeps it between visits.
  const player = useVideoPlayer(uri ? { uri, useCaching: true } : null, (pl) => {
    pl.loop = Boolean(p.loop);
    pl.muted = Boolean(p.muted);
    if (p.autoplay) pl.play();
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });

  // Leaving the screen pauses the video.
  useEffect(() => {
    if (!focused) player.pause();
  }, [focused, player]);

  const box = [{ width: "100%" as const, aspectRatio: Number(p.ratio ?? 16 / 9), borderRadius: t.radius, overflow: "hidden" as const, backgroundColor: "#000" }, node.style];
  if (!uri) return <View style={box} />;
  return (
    <View style={box}>
      <VideoView player={player} nativeControls={p.controls !== false} contentFit="contain" fullscreenOptions={{ enable: true }} allowsPictureInPicture={false} style={{ width: "100%", height: "100%" }} />
      {poster && !isPlaying && status !== "readyToPlay" ? (
        <Image source={{ uri: poster }} cachePolicy="memory-disk" contentFit="cover" style={{ position: "absolute", inset: 0 }} pointerEvents="none" />
      ) : null}
      {status === "error" ? (
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", padding: 16 }}>
          <Text style={{ color: "#fff", textAlign: "center" }}>This video can't be played. Check the internet connection.</Text>
        </View>
      ) : null}
    </View>
  );
}
