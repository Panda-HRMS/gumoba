import { CATALOG } from "./catalog";

const PROPS: Record<string, string> = {
  stack: "gap, padding, align (flex-start|center|flex-end|stretch), justify (flex-start|center|flex-end|space-between). Children top to bottom.",
  row: "gap, align, justify, wrap (bool). Children side by side.",
  grid: "columns (phone), tabletColumns, gap. A child can set props.span to cover several columns.",
  scroll: "horizontal (bool), gap.",
  spacer: "size (height in px).",
  divider: "no props.",
  text: "text, variant (title|subtitle|body|caption), color. Text may use $item.field inside a list.",
  image: "uri (https URL), ratio (width/height), fit (cover|contain).",
  icon: "name (Ionicons name, e.g. home-outline), size, color, tile (bool: draws it on a soft rounded square).",
  badge: "text, color.",
  sectionHeader: "text, uppercase (default true). A small label above a group of menu rows.",
  settingRow: "icon, color (icon tile color), title, subtitle, status + statusColor (a warning line), badge + badgeColor (a pill on the right), chevron (default true when it has onPress), card (default true). Use onPress for what it opens.",
  profileCard: "showProvider, avatarSize, signedOutTitle, signedOutText. Shows the signed-in Google user, or a sign-in button. Needs app.auth.google.",
  backupCard: "title. Back up now and Restore buttons for Google Drive. Needs app.backup.googleDrive.",
  button: "label, variant (primary|outline|danger). Set onPress to an action.",
  input: "name (form field it saves to), label, placeholder, keyboard (number|email), multiline, secure.",
  switch: "name, label.",
  select: "name, label, options (array of strings).",
  list: "source (data source id), item (one node, the template for each row; use $item.<field>), limit, emptyText, where ({field: value}).",
  card: "children; optional onPress.",
  table: "source, columns (array of {field, label?}).",
  form: "children (inputs and a button whose onPress is createRecord with values like {title: \"$form.title\"}).",
  statCard: "source, title, aggregate (sum|count|avg|max|min), field, format (currency|percent), where, color, icon, caption.",
  donutChart: "source, title, subtitle, labelField, valueField, aggregate, format, centerLabel, where.",
  areaChart: "source, title, xField (date), yField, cumulative (bool), lastDays, signField + negativeWhen (turn rows negative), where.",
  barChart: "source, title, labelField, dateBucket (day|month), valueField, aggregate, seriesField, seriesColors ({value: color}), where.",
  loading: "no props.",
  emptyState: "text, icon.",
  imagePicker: "name, label.",
  scanQr: "name, label; optional onPress.",
  voiceInput: "name, placeholder, lang (e.g. id-ID).",
};

export const DESIGN_GUIDE = `# Gumoba design format (schemaVersion 2)

A design is JSON:
{
  "schemaVersion": 2,
  "app": { "name": "...", "initialScreen": "<screen id>", "theme": { "primary": "#1F6F5C", "mode": "auto|light|dark", "radius": 12 },
           "navigation": { "type": "tabs", "tabs": ["<screen id>", ...] } },
  "dataSources": [ { "id": "expenses", "provider": "sqlite", "fields": [ { "name": "title", "type": "text|number|boolean|date|image" } ], "seed": [ { "title": "Coffee" } ] },
                   { "id": "posts", "provider": "rest", "url": "https://...", "responsePath": "data.items" } ],
  "screens": [ { "id": "home", "title": "Home", "icon": "home-outline", "root": <node> } ]
}

REST data source options ("api", all optional):
{ "id": "products", "provider": "rest", "url": "https://api.example.com/products", "responsePath": "data",
  "api": { "headers": { "Authorization": "Bearer PUBLIC_TOKEN" }, "query": { "limit": "50" }, "idField": "id",
           "timeoutSeconds": 20, "retries": 2,
           "list":   { "method": "GET", "path": "", "responsePath": "data" },
           "create": { "method": "POST", "path": "", "bodyWrap": "data" },
           "update": { "method": "PATCH", "path": "/{id}" },
           "remove": { "method": "DELETE", "path": "/{id}" } } }
Defaults: list GET url, create POST url, update PUT url/{id}, remove DELETE url/{id}. "path" is added to url or is a full https URL; {id} becomes the record id.
Headers ship inside the app, so only use keys meant for public clients.

Google sign-in and Drive backup (optional, in "app"):
  "auth": { "google": { "enabled": true, "webClientId": "123-abc.apps.googleusercontent.com" }, "required": false },
  "backup": { "googleDrive": true, "daily": true }
Backup copies the phone's own (sqlite) data sources to the hidden app folder of the user's Drive.
A raised round button in the middle of the tab bar: "navigation": { "type": "tabs", "tabs": [...], "centerButton": { "icon": "add", "onPress": { "action": "navigate", "screen": "add" } } }

Ids for screens, data sources and fields: letters, digits and underscores, starting with a letter.
Seed values may use "$daysAgo:N" or "$daysAhead:N" for dates.
provider "server" stores the table on the Gumoba server (shared by every phone, same fields and seed as sqlite).

A node: { "type": "<type>", "props": {...}, "style": {...}, "children": [nodes], "item": node, "source": "<data source id>", "onPress": <action> }
Only container types may have children: ${Object.entries(CATALOG).filter(([, e]) => "container" in e && e.container).map(([t]) => t).join(", ")}.
Types that need "source": ${Object.entries(CATALOG).filter(([, e]) => "needsSource" in e && e.needsSource).map(([t]) => t).join(", ")}.

style uses React Native names: width (number or "50%"), height, minHeight, flex, alignSelf, paddingHorizontal, paddingVertical,
marginTop, marginBottom, backgroundColor, borderRadius, borderWidth, borderColor, opacity.

Actions (onPress):
- { "action": "navigate", "screen": "<screen id>", "params": {} }
- { "action": "goBack" }
- { "action": "createRecord", "source": "<id>", "values": { "field": "$form.field" }, "goBackAfter": true }
- { "action": "updateRecord", "source": "<id>", "id": "$item.id", "values": {} }
- { "action": "deleteRecord", "source": "<id>", "id": "$item.id" }
- { "action": "request", "source": "<rest source id>", "method": "GET|POST|PUT|PATCH|DELETE", "path": "/orders/{item.id}/pay", "values": { "note": "$form.note" }, "successMessage": "Paid", "goBackAfter": false, "refresh": true }
  (path may use {item.x}, {form.x}, {params.x}; after a change the lists reload unless refresh is false)
- { "action": "signIn", "provider": "google" }, { "action": "signOut" }, { "action": "backupNow" }, { "action": "restoreBackup" }
- { "action": "showToast", "message": "..." }
- { "action": "openUrl", "url": "https://..." }
- { "action": "notify", "title": "...", "body": "..." }

Components and their props:
${Object.entries(CATALOG)
  .map(([t, e]) => `- ${t} (${e.label}): ${PROPS[t] ?? ""}`)
  .join("\n")}

Limits: at most 100 screens, 2000 components and 24 levels of nesting.
Always call validate_design before save_design, and fix every issue it reports.
`;
