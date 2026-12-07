import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { GoogleButton, tint } from "../components/account/Account";
import { useTheme } from "../theme";
import type { AppSchema } from "../types";
import { useAuth } from "./AuthProvider";

/** When the app requires sign-in, shows a sign-in screen until the user is signed in. */
export function SignInGate({ schema, children }: { schema: AppSchema; children: ReactNode }) {
  const t = useTheme();
  const auth = useAuth();
  if (!schema.app.auth?.required || !auth.enabled || auth.user) return <>{children}</>;
  if (!auth.ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: t.background }}>
        <ActivityIndicator color={t.primary} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: t.background, padding: 28, justifyContent: "center", gap: 28 }}>
      <View style={{ alignItems: "center", gap: 16 }}>
        <View style={{ width: 88, height: 88, borderRadius: 24, backgroundColor: tint(t.primary, 0.14), alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="lock-closed-outline" size={40} color={t.primary} />
        </View>
        <Text style={{ color: t.text, fontSize: 26, fontWeight: "700", textAlign: "center" }}>{schema.app.name}</Text>
        <Text style={{ color: t.muted, fontSize: 15, textAlign: "center", lineHeight: 21 }}>Sign in with your Google account to continue.</Text>
      </View>
      <GoogleButton />
    </View>
  );
}
