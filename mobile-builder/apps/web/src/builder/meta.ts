import type { DataSource, Node, NodeType } from "@builder/schema";
import { fieldsOf, guess } from "./data";
import type { IconName } from "./icons";

export type FieldKind =
  | "text" | "textarea" | "number" | "select" | "color" | "bool" | "list"
  | "source" | "field" | "where" | "columns" | "icon" | "action" | "media";

export type Option = { value: string; label: string };
export type PropField = { key: string; label: string; kind: FieldKind; options?: Option[]; placeholder?: string; accept?: "image" | "video" | "audio" };
export type Meta = { icon: IconName; desc: string; fields: PropField[]; make: (c: { source?: DataSource }) => Node };

const opt = (...pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));
const txt = (key: string, label: string, placeholder?: string): PropField => ({ key, label, kind: "text", placeholder });
const area = (key: string, label: string): PropField => ({ key, label, kind: "textarea" });
const num = (key: string, label: string): PropField => ({ key, label, kind: "number" });
const bool = (key: string, label: string): PropField => ({ key, label, kind: "bool" });
const color = (key: string, label: string): PropField => ({ key, label, kind: "color" });
const sel = (key: string, label: string, options: Option[]): PropField => ({ key, label, kind: "select", options });
const field = (key: string, label: string): PropField => ({ key, label, kind: "field" });
const icon = (key = "icon", label = "Icon"): PropField => ({ key, label, kind: "icon" });
const media = (key: string, label: string, accept: "image" | "video" | "audio"): PropField => ({ key, label, kind: "media", accept });

const SOURCE: PropField = { key: "source", label: "Data", kind: "source" };
const WHERE: PropField = { key: "where", label: "Only rows", kind: "where" };
const ACTION: PropField = { key: "onPress", label: "On tap", kind: "action" };
const AGG = opt(["sum", "Sum"], ["count", "Count rows"], ["avg", "Average"], ["max", "Highest"], ["min", "Lowest"]);
const FORMAT = opt(["", "Number"], ["currency", "Rupiah"], ["percent", "Percent"]);

export const CATEGORY_LABEL: Record<string, string> = {
  layout: "Layout",
  content: "Content",
  input: "Input",
  data: "Data",
  chart: "Charts",
  feedback: "Status",
  embed: "Media",
  media: "Device",
  account: "Account",
};

export const CONTAINERS = new Set<NodeType>(["stack", "row", "grid", "scroll", "card", "form"]);

export const META: Record<NodeType, Meta> = {
  stack: { icon: "stack", desc: "Items top to bottom", fields: [], make: () => ({ type: "stack", props: { gap: 12 }, children: [] }) },
  row: { icon: "row", desc: "Items side by side", fields: [], make: () => ({ type: "row", props: { gap: 8 }, children: [] }) },
  grid: { icon: "grid", desc: "2 to 4 columns", fields: [], make: () => ({ type: "grid", props: { columns: 2, gap: 12 }, children: [] }) },
  scroll: { icon: "scroll", desc: "Swipe sideways", fields: [], make: () => ({ type: "scroll", props: { horizontal: true, gap: 12 }, children: [] }) },
  spacer: { icon: "spacer", desc: "Empty space", fields: [num("size", "Height")], make: () => ({ type: "spacer", props: { size: 16 } }) },
  divider: { icon: "divider", desc: "Thin line", fields: [], make: () => ({ type: "divider" }) },

  text: {
    icon: "text",
    desc: "Heading or paragraph",
    fields: [area("text", "Text"), sel("variant", "Style", opt(["title", "Title"], ["subtitle", "Subtitle"], ["body", "Body"], ["caption", "Caption"])), color("color", "Color")],
    make: () => ({ type: "text", props: { text: "New text", variant: "body" } }),
  },
  image: {
    icon: "image",
    desc: "Picture you upload, or from a link",
    fields: [media("uri", "Picture", "image"), num("ratio", "Ratio (w/h)"), sel("fit", "Fit", opt(["cover", "Fill and crop"], ["contain", "Show whole image"]))],
    make: () => ({ type: "image", props: { ratio: 1.78 } }),
  },
  icon: { icon: "icon", desc: "Ionicons symbol", fields: [icon("name", "Icon"), num("size", "Size"), color("color", "Color"), bool("tile", "On a soft square")], make: () => ({ type: "icon", props: { name: "star-outline", size: 24 } }) },
  sectionHeader: {
    icon: "text",
    desc: "Small label above a group",
    fields: [txt("text", "Text"), { key: "uppercase", label: "Capital letters", kind: "bool" }],
    make: () => ({ type: "sectionHeader", props: { text: "Section", uppercase: true } }),
  },
  settingRow: {
    icon: "list",
    desc: "Icon, title, note and arrow",
    fields: [
      icon(), color("color", "Icon color"), txt("title", "Title"), area("subtitle", "Note"), txt("status", "Warning text"), color("statusColor", "Warning color"),
      txt("badge", "Pill on the right"), color("badgeColor", "Pill color"), bool("card", "In a card"), ACTION,
    ],
    make: () => ({ type: "settingRow", props: { icon: "settings-outline", title: "Settings", subtitle: "Short description", card: true }, onPress: { action: "showToast", message: "Opened" } }),
  },
  badge: { icon: "badge", desc: "Short label", fields: [txt("text", "Text"), color("color", "Color")], make: () => ({ type: "badge", props: { text: "New" } }) },

  button: {
    icon: "button",
    desc: "Runs an action",
    fields: [txt("label", "Label"), sel("variant", "Style", opt(["primary", "Filled"], ["outline", "Outline"], ["danger", "Destructive"])), ACTION],
    make: () => ({ type: "button", props: { label: "Button", variant: "primary" } }),
  },
  input: {
    icon: "input",
    desc: "Text or number",
    fields: [
      txt("name", "Saves as"),
      txt("label", "Label"),
      txt("placeholder", "Placeholder"),
      sel("keyboard", "Keyboard", opt(["", "Text"], ["number", "Numbers"], ["email", "Email"])),
      bool("multiline", "Several lines"),
      bool("secure", "Hide what is typed"),
    ],
    make: () => ({ type: "input", props: { name: "name", label: "Name" } }),
  },
  switch: { icon: "switch", desc: "On or off", fields: [txt("name", "Saves as"), txt("label", "Label")], make: () => ({ type: "switch", props: { name: "enabled", label: "Enabled" } }) },
  select: {
    icon: "select",
    desc: "Pick one option",
    fields: [txt("name", "Saves as"), txt("label", "Label"), { key: "options", label: "Options", kind: "list", placeholder: "Comma separated" }],
    make: () => ({ type: "select", props: { name: "choice", label: "Choice", options: ["A", "B"] } }),
  },

  list: {
    icon: "list",
    desc: "One card per row",
    fields: [SOURCE, num("limit", "Show at most"), txt("emptyText", "When empty"), WHERE],
    make: ({ source }) => {
      const g = guess(source);
      const children: Node[] = [{ type: "text", props: { text: `$item.${g.title}`, variant: "subtitle" } }];
      if (g.value) children.push({ type: "text", props: { text: `$item.${g.value}` } });
      return { type: "list", source: source?.id, props: { gap: 8 }, item: { type: "card", children } };
    },
  },
  card: { icon: "card", desc: "Box around items", fields: [ACTION], make: () => ({ type: "card", children: [] }) },
  table: {
    icon: "table",
    desc: "Rows and columns",
    fields: [SOURCE, { key: "columns", label: "Columns", kind: "columns", placeholder: "Comma separated fields" }],
    make: ({ source }) => ({ type: "table", source: source?.id, props: { columns: fieldsOf(source).slice(0, 3).map((f) => ({ field: f.name })) } }),
  },
  form: {
    icon: "form",
    desc: "Fields plus save",
    fields: [],
    make: ({ source }) => {
      const fields = fieldsOf(source);
      if (!source || !fields.length) {
        return {
          type: "form",
          props: { gap: 12 },
          children: [
            { type: "input", props: { name: "name", label: "Name" } },
            { type: "button", props: { label: "Send" }, onPress: { action: "showToast", message: "Sent" } },
          ],
        };
      }
      return {
        type: "form",
        props: { gap: 12 },
        children: [
          ...fields.map<Node>((f) => ({
            type: "input",
            props: { name: f.name, label: f.name, ...(f.type === "number" ? { keyboard: "number" } : {}), ...(f.type === "date" ? { placeholder: "YYYY-MM-DD" } : {}) },
          })),
          {
            type: "button",
            props: { label: "Save" },
            onPress: { action: "createRecord", source: source.id, values: Object.fromEntries(fields.map((f) => [f.name, `$form.${f.name}`])) },
          },
        ],
      };
    },
  },

  statCard: {
    icon: "stat",
    desc: "One key number",
    fields: [SOURCE, txt("title", "Label"), sel("aggregate", "Calculate", AGG), field("field", "Number field"), sel("format", "Show as", FORMAT), WHERE, color("color", "Accent"), icon(), txt("caption", "Note")],
    make: ({ source }) => {
      const g = guess(source);
      return { type: "statCard", source: source?.id, props: g.value ? { title: "Total", field: g.value, aggregate: "sum" } : { title: "Rows", aggregate: "count" } };
    },
  },
  donutChart: {
    icon: "donut",
    desc: "Share of a whole",
    fields: [SOURCE, txt("title", "Title"), txt("subtitle", "Subtitle"), field("labelField", "Group by"), field("valueField", "Value"), sel("aggregate", "Calculate", AGG), sel("format", "Show as", FORMAT), txt("centerLabel", "Center label"), WHERE],
    make: ({ source }) => {
      const g = guess(source);
      return { type: "donutChart", source: source?.id, props: { title: "Breakdown", labelField: g.category, ...(g.value ? { valueField: g.value } : { aggregate: "count" }) } };
    },
  },
  areaChart: {
    icon: "area",
    desc: "Trend over time",
    fields: [
      SOURCE, txt("title", "Title"), txt("subtitle", "Subtitle"), field("xField", "Date field"), field("yField", "Value"),
      bool("cumulative", "Running total"), num("lastDays", "Last N days"),
      field("signField", "Sign from"), txt("negativeWhen", "Negative when"), WHERE,
    ],
    make: ({ source }) => {
      const g = guess(source);
      return { type: "areaChart", source: source?.id, props: { title: "Trend", xField: g.date, ...(g.value ? { yField: g.value } : { aggregate: "count" }) } };
    },
  },
  barChart: {
    icon: "bar",
    desc: "Compare groups",
    fields: [
      SOURCE, txt("title", "Title"), txt("subtitle", "Subtitle"), field("labelField", "Group by"),
      sel("dateBucket", "Dates by", opt(["", "Exact value"], ["day", "Day"], ["month", "Month"])),
      field("valueField", "Value"), sel("aggregate", "Calculate", AGG), field("seriesField", "Split by"), WHERE,
    ],
    make: ({ source }) => {
      const g = guess(source);
      return { type: "barChart", source: source?.id, props: { title: "By group", labelField: g.category, ...(g.value ? { valueField: g.value } : { aggregate: "count" }) } };
    },
  },

  loading: { icon: "loading", desc: "Spinner", fields: [], make: () => ({ type: "loading" }) },
  emptyState: { icon: "empty", desc: "Nothing here yet", fields: [txt("text", "Message"), icon()], make: () => ({ type: "emptyState", props: { text: "Nothing here yet" } }) },

  imagePicker: { icon: "imagePicker", desc: "Photo from gallery", fields: [txt("name", "Saves as"), txt("label", "Label")], make: () => ({ type: "imagePicker", props: { name: "photo" } }) },
  scanQr: { icon: "qr", desc: "Camera scanner", fields: [txt("name", "Saves as"), txt("label", "Label"), ACTION], make: () => ({ type: "scanQr", props: { name: "code", label: "Scan QR code" } }) },
  profileCard: {
    icon: "user",
    desc: "Signed-in Google user",
    fields: [bool("showProvider", "Show “Google” label"), num("avatarSize", "Photo size"), txt("signedOutTitle", "Title when signed out"), txt("signedOutText", "Text when signed out"), ACTION],
    make: () => ({ type: "profileCard", props: { showProvider: true } }),
  },
  backupCard: {
    icon: "database",
    desc: "Back up and restore with Drive",
    fields: [txt("title", "Title")],
    make: () => ({ type: "backupCard", props: { title: "Google Drive backup" } }),
  },
  video: {
    icon: "video",
    desc: "Video you upload, or from a link",
    fields: [media("uri", "Video", "video"), media("poster", "Cover picture", "image"), num("ratio", "Ratio (w/h)"), bool("controls", "Show play controls"), bool("autoplay", "Play by itself"), bool("loop", "Repeat"), bool("muted", "Start muted")],
    make: () => ({ type: "video", props: { ratio: 1.78, controls: true } }),
  },
  audio: {
    icon: "music",
    desc: "Song or sound with a play button",
    fields: [media("uri", "Sound", "audio"), txt("title", "Title"), txt("artist", "Artist or note"), media("cover", "Cover picture", "image"), bool("autoplay", "Play when the screen opens"), bool("loop", "Repeat")],
    make: () => ({ type: "audio", props: { title: "Song title", artist: "Artist" } }),
  },
  webview: {
    icon: "globe",
    desc: "A web page inside the screen, like an iframe",
    fields: [txt("url", "Page address", "https://"), num("height", "Height (px)")],
    make: () => ({ type: "webview", props: { url: "https://example.com", height: 400 } }),
  },
  voiceInput: {
    icon: "mic",
    desc: "Speech to text",
    fields: [txt("name", "Saves as"), txt("placeholder", "Placeholder"), txt("lang", "Language", "en-US")],
    make: () => ({ type: "voiceInput", props: { name: "note" } }),
  },
};
