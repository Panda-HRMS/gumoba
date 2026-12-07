/** Bump this with every release. The panel, the server and the worker each report the version they were built with. */
export const APP_VERSION = "0.7.0";

export const CHANGELOG: { version: string; changes: string[] }[] = [
  {
    version: "0.7.0",
    changes: [
      "Google sign-in, a profile card, and backup and restore with the user's Google Drive",
      "Menu row and section title components for settings-style screens, and a ready-made settings screen",
      "Round center button in the bottom tab bar",
      "Every Ionicons icon in the builder, shown as it looks in the app",
      "Builds show the SHA-1 of their signing key, for Google sign-in",
    ],
  },
  { version: "0.6.1", changes: ["Guides sidebar with collapsible groups, the sections of the open guide, search, and previous/next links"] },
  {
    version: "0.6.0",
    changes: [
      "REST API sources: GET, POST, PUT, PATCH and DELETE, with handling for 2xx, 3xx, 4xx and 5xx answers",
      "Data panel: headers, ID field, PUT or PATCH, custom paths, and a Test button that shows the real status code",
      "New button actions: Update this row and Call the API",
      "Version number shown in the sidebar and on the System page",
    ],
  },
  { version: "0.5.1", changes: ["APK downloads can resume after the connection drops, and no longer stop after 30 seconds of silence"] },
  {
    version: "0.5.0",
    changes: ["Guides menu with step-by-step tutorials", "MCP server for Claude, Cursor and VS Code, with tokens in Settings", "JSON tab moved to App info, Design JSON"],
  },
  { version: "0.4.0", changes: ["Live build logs", "Install the Android SDK from Settings", "Download progress and file names based on the app name"] },
  { version: "0.3.0", changes: ["Visual drag-and-drop builder with layout, size and spacing controls"] },
  { version: "0.2.0", changes: ["Expo SDK 58 and React Native 0.88"] },
];
