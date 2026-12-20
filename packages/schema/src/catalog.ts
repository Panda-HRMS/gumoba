export type Category = "layout" | "content" | "input" | "data" | "chart" | "feedback" | "embed" | "media" | "account";

export type CatalogEntry = {
  category: Category;
  label: string;
  container?: boolean;
  needsSource?: boolean;
  permissions?: readonly string[];
};

export const CATALOG = {
  stack: { category: "layout", label: "Vertical stack", container: true },
  row: { category: "layout", label: "Horizontal row", container: true },
  grid: { category: "layout", label: "Columns", container: true },
  scroll: { category: "layout", label: "Scroll area", container: true },
  spacer: { category: "layout", label: "Spacer" },
  divider: { category: "layout", label: "Divider" },

  text: { category: "content", label: "Text" },
  image: { category: "content", label: "Image" },
  icon: { category: "content", label: "Icon" },
  badge: { category: "content", label: "Badge" },
  sectionHeader: { category: "content", label: "Section title" },
  settingRow: { category: "content", label: "Menu row" },

  button: { category: "input", label: "Button" },
  input: { category: "input", label: "Text field" },
  switch: { category: "input", label: "Toggle" },
  select: { category: "input", label: "Choice chips" },

  list: { category: "data", label: "List", needsSource: true },
  card: { category: "data", label: "Card", container: true },
  table: { category: "data", label: "Table", needsSource: true },
  form: { category: "data", label: "Form", container: true },

  statCard: { category: "chart", label: "Stat", needsSource: true },
  donutChart: { category: "chart", label: "Donut chart", needsSource: true },
  areaChart: { category: "chart", label: "Area chart", needsSource: true },
  barChart: { category: "chart", label: "Bar chart", needsSource: true },

  loading: { category: "feedback", label: "Loading" },
  emptyState: { category: "feedback", label: "Empty state" },

  video: { category: "embed", label: "Video" },
  audio: { category: "embed", label: "Music / audio" },
  webview: { category: "embed", label: "Web page (iframe)" },

  imagePicker: { category: "media", label: "Photo picker" },
  scanQr: { category: "media", label: "QR scanner", permissions: ["CAMERA"] },
  voiceInput: { category: "media", label: "Voice input", permissions: ["RECORD_AUDIO"] },

  profileCard: { category: "account", label: "Profile card" },
  backupCard: { category: "account", label: "Drive backup" },
} as const satisfies Record<string, CatalogEntry>;

export type NodeType = keyof typeof CATALOG;
export const NODE_TYPES = Object.keys(CATALOG) as [NodeType, ...NodeType[]];

export function entryOf(type: NodeType): CatalogEntry {
  return CATALOG[type];
}

export const ALL_PERMISSIONS = [
  "CAMERA",
  "RECORD_AUDIO",
  "ACCESS_FINE_LOCATION",
  "ACCESS_COARSE_LOCATION",
  "READ_MEDIA_IMAGES",
  "READ_MEDIA_VIDEO",
  "READ_MEDIA_AUDIO",
  "READ_MEDIA_VISUAL_USER_SELECTED",
  "READ_EXTERNAL_STORAGE",
  "WRITE_EXTERNAL_STORAGE",
  "POST_NOTIFICATIONS",
  "USE_BIOMETRIC",
  "USE_FINGERPRINT",
  "SYSTEM_ALERT_WINDOW",
] as const;
