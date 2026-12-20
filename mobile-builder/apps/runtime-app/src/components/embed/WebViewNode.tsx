import { useState } from "react";
import { ActivityIndicator, Linking, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { bind } from "../../engine/bind";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

/** A web page inside the screen. Links to other sites open in the phone's browser. */
export function WebViewNode({ node, ctx }: NodeProps) {
  const t = useTheme();
  const url = String(bind(node.props?.url, ctx) ?? "");
  const height = Number(node.props?.height ?? 400);
  const [failed, setFailed] = useState(false);
  const ok = /^https?:\/\//.test(url);
  const origin = ok ? url.split("/").slice(0, 3).join("/") : "";

  return (
    <View style={[{ width: "100%", height, borderRadius: t.radius, overflow: "hidden", borderWidth: 1, borderColor: t.border, backgroundColor: t.surface }, node.style]}>
      {!ok || failed ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16 }}>
          <Text style={{ color: t.muted, textAlign: "center" }}>{ok ? "This page can't be opened. Check the internet connection." : "No page address"}</Text>
        </View>
      ) : (
        <WebView
          source={{ uri: url }}
          originWhitelist={["https://*", "http://*"]}
          startInLoadingState
          renderLoading={() => (
            <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
              <ActivityIndicator color={t.primary} />
            </View>
          )}
          onError={() => setFailed(true)}
          onShouldStartLoadWithRequest={(req) => {
            // Stay inside the page's own site; anything else goes to the browser.
            if (req.url.startsWith(origin) || req.url === "about:blank") return true;
            Linking.openURL(req.url).catch(() => undefined);
            return false;
          }}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction
          setSupportMultipleWindows={false}
          nestedScrollEnabled
          style={{ flex: 1, backgroundColor: t.surface }}
        />
      )}
    </View>
  );
}
