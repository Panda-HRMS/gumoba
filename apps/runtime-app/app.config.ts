import type { ExpoConfig } from "expo/config";
import tenant from "./builder.config.json";

type Google = { enabled?: boolean; webClientId?: string; iosClientId?: string };
const google = (tenant.schema as { app?: { auth?: { google?: Google } } }).app?.auth?.google;
// The plugin only adds the iOS URL scheme; Android needs no native config beyond the SHA-1 in Google Cloud.
const googlePlugin: [string, { iosUrlScheme: string }][] =
  google?.enabled && google.iosClientId
    ? [["@react-native-google-signin/google-signin", { iosUrlScheme: `com.googleusercontent.apps.${google.iosClientId.replace(".apps.googleusercontent.com", "")}` }]]
    : [];

const config: ExpoConfig = {
  name: tenant.name,
  slug: tenant.slug,
  version: "1.0.0",
  orientation: tenant.orientation as "default" | "portrait" | "landscape",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: { supportsTablet: tenant.supportsTablet, bundleIdentifier: tenant.androidPackage.replace(/_/g, "-") },
  android: {
    package: tenant.androidPackage,
    adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#ffffff" },
    blockedPermissions: tenant.blockedPermissions,
  },
  plugins: [
    ["expo-splash-screen", { image: "./assets/splash.png", backgroundColor: "#ffffff", imageWidth: 200 }],
    ["expo-build-properties", tenant.buildProperties],
    "expo-sqlite",
    ["expo-camera", { cameraPermission: "The camera is used to scan codes." }],
    ...googlePlugin,
    ["expo-speech-recognition", { microphonePermission: "The microphone is used for voice input.", speechRecognitionPermission: "Used to turn speech into text." }],
  ],
  extra: {
    slug: tenant.slug,
    apiUrl: tenant.apiUrl,
    ...(tenant.easProjectId ? { eas: { projectId: tenant.easProjectId } } : {}),
  },
};

export default config;
