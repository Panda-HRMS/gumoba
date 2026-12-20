/** Bump this with every release. The panel, the server and the worker each report the version they were built with. */
export const APP_VERSION = "0.11.2";

export const CHANGELOG: { version: string; changes: string[] }[] = [
  { version: "0.11.2", changes: ["Settings shows the server's RAM and swap, and warns with a ready-to-copy command when a Gradle build could run out of memory"] },
  { version: "0.11.1", changes: ["Fixed: Android SDK install failed with \"licenses were not accepted\" because Google's newest command-line tools changed how licenses work"] },
  {
    version: "0.11.0",
    changes: [
      "Insert panel groups open and close, and all start closed; searching opens the groups that match",
      "Ready-made blocks: Google sign-in, login form, sign-up form and sign-out button",
      "Media library: upload pictures, videos and sounds to the app; the phone downloads each file once and keeps it",
      "New components: Video, Music / audio, and Web page (like an iframe)",
      "You can save an unfinished design; the panel lists what to finish before publishing",
      "Fixed: uploads over 10 MB stopped in the panel",
    ],
  },
  {
    version: "0.10.1",
    changes: [
      "Workflow editor: move around by dragging the background, scrolling or Space + drag; Ctrl + scroll zooms; Fit shows the whole flow",
      "Design canvas: drag the background or hold Space to move around; Ctrl + scroll zooms",
      "Templates when a workflow is empty: send a form, old and new value, log in, ask then delete, work out a total",
      "Your API endpoints in the workflow's block list, and New endpoint without leaving the workflow",
      "New blocks: save, change or delete data in the app, and calculate a value",
      "Blocks show what still needs fixing",
      "Close, Cancel and Save in the workflow editor, with undo and redo; Esc closes",
      "Fixed: opacity started at 0 instead of 100, which could make a component invisible",
    ],
  },
  {
    version: "0.10.0",
    changes: [
      "API endpoints panel: base URL, shared headers, named endpoints, success rule and where the message is",
      "Test an endpoint from the panel and click a value in the answer to use it as the message or data",
      "Workflows for buttons, built by dragging blocks: validate, call API, if/else, set value, success or failure pop-up, go to screen and more",
      "Field checks: a field can call your API when it is filled or scanned and show ✓ or ✗ under it",
      "Spinner in the button or a loading pop-up while a workflow runs; the form is locked so it can't be sent twice",
      "Run a workflow against your real API from the panel, step by step",
    ],
  },
  { version: "0.9.1", changes: ["Removed the built-in server tables and data API. Apps call your own API through REST data sources."] },
  {
    version: "0.9.0",
    changes: [
      "Server tables: data stored on the Gumoba server, shared by every phone",
      "Built-in CRUD REST API for server tables: GET, POST, PUT, PATCH and DELETE, with a data key",
      "Data tab: see and delete rows, copy the address, the key and curl examples",
      "Delete buttons in apps ask before deleting",
      "Sample booking app in samples/booking-app.json",
    ],
  },
  {
    version: "0.8.1",
    changes: [
      "README: step-by-step install on Linux and macOS",
      "Build worker runs on Apple Silicon and ARM64 servers (as x86-64)",
      "Apps built against a plain http server can load their design (Android blocks http by default)",
    ],
  },
  {
    version: "0.8.0",
    changes: [
      "Copy, cut and paste components with Ctrl+C, Ctrl+X and Ctrl+V, across screens and apps; Ctrl+D duplicates",
      "Icon & splash tab: your own app icon from a logo, and the splash screen shown while the app opens",
    ],
  },
  { version: "0.7.2", changes: ["New name: Gumoba (GoUmkit Mobile Builder Apps)", "Rewritten README"] },
  { version: "0.7.1", changes: ["English README and a landing page in site/"] },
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
