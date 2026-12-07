import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../../account/AuthProvider";
import { useBackup } from "../../account/BackupProvider";
import { toast, useRunAction } from "../../engine/actions";
import { bind } from "../../engine/bind";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

type IconName = keyof typeof Ionicons.glyphMap;

/** "#1F6F5C" + 15% → "#1F6F5C26". Falls back to the color itself for names like "red". */
export function tint(color: string, alpha = 0.14) {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color + Math.round(alpha * 255).toString(16).padStart(2, "0");
  return color;
}

export function SectionHeader({ node, ctx }: NodeProps) {
  const t = useTheme();
  const text = String(bind(node.props?.text, ctx) ?? "Section");
  const upper = node.props?.uppercase !== false;
  return (
    <Text
      accessibilityRole="header"
      style={[
        { color: t.muted, fontSize: 13, fontWeight: "700", letterSpacing: upper ? 1.2 : 0, marginTop: 18, marginBottom: 2, paddingHorizontal: 4 },
        node.style,
      ]}
    >
      {upper ? text.toUpperCase() : text}
    </Text>
  );
}

export function SettingRow({ node, ctx }: NodeProps) {
  const t = useTheme();
  const run = useRunAction();
  const p = node.props ?? {};
  const color = String(p.color ?? t.primary);
  const title = bind(p.title, ctx);
  const subtitle = bind(p.subtitle, ctx);
  const status = bind(p.status, ctx);
  const chevron = p.chevron ?? Boolean(node.onPress);
  const boxed = p.card !== false;

  const body = (
    <>
      {p.icon ? (
        <View style={[styles.tile, { backgroundColor: tint(color), borderRadius: Math.min(t.radius, 16) }]}>
          <Ionicons name={String(p.icon) as IconName} size={26} color={color} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: t.text, fontSize: 17, fontWeight: "600" }} numberOfLines={2}>{String(title ?? "Menu item")}</Text>
        {subtitle ? <Text style={{ color: t.muted, fontSize: 14, lineHeight: 19 }}>{String(subtitle)}</Text> : null}
        {status ? <Text style={{ color: String(p.statusColor ?? t.danger), fontSize: 14 }}>{String(status)}</Text> : null}
      </View>
      {p.badge ? (
        <View style={{ backgroundColor: String(p.badgeColor ?? "#F59E0B"), borderRadius: 99, paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{String(bind(p.badge, ctx))}</Text>
        </View>
      ) : chevron ? (
        <Ionicons name="chevron-forward" size={22} color={t.muted} />
      ) : null}
    </>
  );

  const style = [
    styles.row,
    boxed ? { backgroundColor: t.surface, borderRadius: t.radius, borderWidth: 1, borderColor: t.border, padding: 16 } : { paddingVertical: 12 },
    node.style,
  ];
  if (!node.onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={() => run(node.onPress, ctx)} style={({ pressed }) => [style, { opacity: pressed ? 0.8 : 1 }]}>
      {body}
    </Pressable>
  );
}

function Avatar({ photo, name, size }: { photo: string | null; name: string | null; size: number }) {
  const t = useTheme();
  if (photo) return <Image source={{ uri: photo }} style={{ width: size, height: size, borderRadius: size / 2 }} accessibilityIgnoresInvertColors />;
  const initials = (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint(t.primary, 0.16), alignItems: "center", justifyContent: "center" }}>
      {initials ? <Text style={{ color: t.primary, fontSize: size * 0.36, fontWeight: "700" }}>{initials}</Text> : <Ionicons name="person" size={size * 0.5} color={t.primary} />}
    </View>
  );
}

export function ProfileCard({ node, ctx }: NodeProps) {
  const t = useTheme();
  const auth = useAuth();
  const run = useRunAction();
  const p = node.props ?? {};
  const card = [{ backgroundColor: t.surface, borderRadius: t.radius, borderWidth: 1, borderColor: t.border, padding: 18 }, node.style];

  if (!auth.ready) {
    return (
      <View style={[card, { alignItems: "center", paddingVertical: 32 }]}>
        <ActivityIndicator color={t.primary} />
      </View>
    );
  }

  if (!auth.user) {
    return (
      <View style={[card, { gap: 14 }]}>
        <View style={styles.row}>
          <Avatar photo={null} name={null} size={64} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: t.text, fontSize: 19, fontWeight: "700" }}>{String(bind(p.signedOutTitle, ctx) ?? "Not signed in")}</Text>
            <Text style={{ color: t.muted, fontSize: 14 }}>{String(bind(p.signedOutText, ctx) ?? "Sign in to keep your data safe in Google Drive.")}</Text>
          </View>
        </View>
        <GoogleButton />
      </View>
    );
  }

  const u = auth.user;
  const inner = (
    <View style={styles.row}>
      <Avatar photo={u.photo} name={u.name} size={Number(p.avatarSize ?? 76)} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ color: t.text, fontSize: 21, fontWeight: "700" }} numberOfLines={1}>{u.name ?? u.email}</Text>
        <Text style={{ color: t.muted, fontSize: 15 }} numberOfLines={1}>{u.email}</Text>
        {p.showProvider !== false ? (
          <View style={{ alignSelf: "flex-start", backgroundColor: tint(t.primary, 0.12), borderRadius: 99, paddingHorizontal: 12, paddingVertical: 4, marginTop: 4 }}>
            <Text style={{ color: t.primary, fontWeight: "600", fontSize: 13 }}>Google</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
  if (!node.onPress) return <View style={card}>{inner}</View>;
  return (
    <Pressable onPress={() => run(node.onPress, ctx)} style={({ pressed }) => [card, { opacity: pressed ? 0.85 : 1 }]}>
      {inner}
    </Pressable>
  );
}

export function GoogleButton({ label = "Sign in with Google" }: { label?: string }) {
  const t = useTheme();
  const auth = useAuth();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={auth.busy}
      onPress={() => auth.signIn().catch((e: Error) => toast(e.message))}
      style={({ pressed }) => [
        styles.row,
        { justifyContent: "center", gap: 10, borderWidth: 1, borderColor: t.border, borderRadius: 99, paddingVertical: 12, backgroundColor: t.surface, opacity: pressed || auth.busy ? 0.7 : 1 },
      ]}
    >
      {auth.busy ? <ActivityIndicator color={t.text} /> : <Ionicons name="logo-google" size={20} color={t.text} />}
      <Text style={{ color: t.text, fontWeight: "600", fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

const when = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  return d.toLocaleDateString();
};

export function BackupCard({ node }: NodeProps) {
  const t = useTheme();
  const auth = useAuth();
  const backup = useBackup();
  const p = node.props ?? {};
  const signedIn = Boolean(auth.user);
  const last = when(backup.lastBackup);

  const doBackup = () =>
    backup
      .backupNow()
      .then(() => toast("Backed up to Google Drive"))
      .catch((e: Error) => toast(e.message));
  const doRestore = () =>
    Alert.alert("Restore from Google Drive?", "The data on this phone will be replaced with the copy in Drive.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Restore",
        style: "destructive",
        onPress: () =>
          backup
            .restore()
            .then((ok) => toast(ok ? "Restored from Google Drive" : "There is no backup in Drive yet"))
            .catch((e: Error) => toast(e.message)),
      },
    ]);

  return (
    <View style={[{ backgroundColor: t.surface, borderRadius: t.radius, borderWidth: 1, borderColor: t.border, padding: 16, gap: 14 }, node.style]}>
      <View style={styles.row}>
        <View style={[styles.tile, { backgroundColor: tint("#1A73E8"), borderRadius: Math.min(t.radius, 16) }]}>
          <Ionicons name="cloud-upload-outline" size={26} color="#1A73E8" />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: "600" }}>{String(p.title ?? "Google Drive backup")}</Text>
          <Text style={{ color: t.muted, fontSize: 14 }}>
            {!signedIn ? "Sign in with Google to back up." : last ? `Last backup ${last}` : "Not backed up yet."}
          </Text>
          {backup.error ? <Text style={{ color: t.danger, fontSize: 13 }}>{backup.error}</Text> : null}
        </View>
      </View>
      {!signedIn ? (
        <GoogleButton />
      ) : (
        <View style={[styles.row, { gap: 10 }]}>
          <Pressable
            accessibilityRole="button"
            disabled={Boolean(backup.busy)}
            onPress={doBackup}
            style={({ pressed }) => [styles.btn, { backgroundColor: t.primary, opacity: pressed || backup.busy ? 0.75 : 1 }]}
          >
            {backup.busy === "backup" ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Back up now</Text>}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={Boolean(backup.busy)}
            onPress={doRestore}
            style={({ pressed }) => [styles.btn, { borderWidth: 1, borderColor: t.border, opacity: pressed || backup.busy ? 0.75 : 1 }]}
          >
            {backup.busy === "restore" ? <ActivityIndicator color={t.text} /> : <Text style={[styles.btnText, { color: t.text }]}>Restore</Text>}
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  tile: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  btn: { flex: 1, height: 46, borderRadius: 99, alignItems: "center", justifyContent: "center" },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
