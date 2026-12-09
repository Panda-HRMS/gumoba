import { useNavigation } from "@react-navigation/native";
import * as Notifications from "expo-notifications";
import * as WebBrowser from "expo-web-browser";
import { Alert, Platform, ToastAndroid } from "react-native";
import { useAuth } from "../account/AuthProvider";
import { useBackup } from "../account/BackupProvider";
import { useApiRequest, useMutations } from "../data/DataProvider";
import type { Action, NodeCtx } from "../types";
import { bind, bindAll, fillTemplate } from "./bind";
import { TABS_ROUTE, useAppSchema } from "./schemaContext";

export function toast(message: string) {
  if (Platform.OS === "android") ToastAndroid.show(message, ToastAndroid.SHORT);
  else Alert.alert(message);
}

export function useRunAction() {
  const nav = useNavigation<any>();
  const mutate = useMutations();
  const callApi = useApiRequest();
  const auth = useAuth();
  const backup = useBackup();
  const schema = useAppSchema();
  const tabs = schema.app.navigation?.type === "tabs" ? new Set(schema.app.navigation.tabs) : null;

  return async (a: Action | undefined, ctx: NodeCtx) => {
    if (!a) return;
    try {
      switch (a.action) {
        case "navigate": {
          const params = bindAll(a.params, ctx);
          return tabs?.has(a.screen) ? nav.navigate(TABS_ROUTE, { screen: a.screen, params }) : nav.navigate(a.screen, params);
        }
        case "goBack":
          return nav.goBack();
        case "createRecord":
          await mutate("create", a.source, { values: bindAll(a.values, ctx) });
          return a.goBackAfter ? nav.goBack() : undefined;
        case "updateRecord":
          return mutate("update", a.source, { id: String(bind(a.id, ctx)), values: bindAll(a.values, ctx) });
        case "deleteRecord": {
          // Asks first unless the design turns it off with confirm: false.
          if (a.confirm !== false) {
            const yes = await new Promise<boolean>((done) =>
              Alert.alert("Delete this?", "It can't be undone.", [
                { text: "Cancel", style: "cancel", onPress: () => done(false) },
                { text: "Delete", style: "destructive", onPress: () => done(true) },
              ], { cancelable: true, onDismiss: () => done(false) }),
            );
            if (!yes) return;
          }
          return mutate("remove", a.source, { id: String(bind(a.id, ctx)) });
        }
        case "request": {
          await callApi(a.source, a.method, a.path ? fillTemplate(a.path, ctx) : undefined, bindAll(a.values, ctx), a.refresh ?? true);
          if (a.successMessage) toast(String(bind(a.successMessage, ctx)));
          return a.goBackAfter ? nav.goBack() : undefined;
        }
        case "signIn": {
          const u = await auth.signIn();
          if (u) toast(`Signed in as ${u.email}`);
          return;
        }
        case "signOut":
          return Alert.alert("Sign out?", "Backups stay in your Google Drive.", [
            { text: "Cancel", style: "cancel" },
            { text: "Sign out", style: "destructive", onPress: () => void auth.signOut() },
          ]);
        case "backupNow":
          await backup.backupNow();
          return toast("Backed up to Google Drive");
        case "restoreBackup":
          return Alert.alert("Restore from Google Drive?", "The data on this phone will be replaced with the copy in Drive.", [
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
        case "showToast":
          return toast(String(bind(a.message, ctx)));
        case "openUrl":
          return void (await WebBrowser.openBrowserAsync(String(bind(a.url, ctx))));
        case "notify": {
          const perm = await Notifications.requestPermissionsAsync();
          if (!perm.granted) return toast("Notification permission denied");
          await Notifications.scheduleNotificationAsync({
            content: { title: String(bind(a.title, ctx)), body: String(bind(a.body, ctx)) },
            trigger: null,
          });
        }
      }
    } catch (e) {
      toast((e as Error).message);
    }
  };
}
