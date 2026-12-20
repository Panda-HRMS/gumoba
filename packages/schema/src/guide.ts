import { CATALOG } from "./catalog";

const PROPS: Record<string, string> = {
  stack: "gap, padding, align (flex-start|center|flex-end|stretch), justify (flex-start|center|flex-end|space-between). Children top to bottom.",
  row: "gap, align, justify, wrap (bool). Children side by side.",
  grid: "columns (phone), tabletColumns, gap. A child can set props.span to cover several columns.",
  scroll: "horizontal (bool), gap.",
  spacer: "size (height in px).",
  divider: "no props.",
  text: "text, variant (title|subtitle|body|caption), color. Text may use $item.field inside a list.",
  image: "uri (https URL or media:<id> from the media library), ratio (width/height), fit (cover|contain).",
  icon: "name (Ionicons name, e.g. home-outline), size, color, tile (bool: draws it on a soft rounded square).",
  badge: "text, color.",
  sectionHeader: "text, uppercase (default true). A small label above a group of menu rows.",
  settingRow: "icon, color (icon tile color), title, subtitle, status + statusColor (a warning line), badge + badgeColor (a pill on the right), chevron (default true when it has onPress), card (default true). Use onPress for what it opens.",
  profileCard: "showProvider, avatarSize, signedOutTitle, signedOutText. Shows the signed-in Google user, or a sign-in button. Needs app.auth.google.",
  backupCard: "title. Back up now and Restore buttons for Google Drive. Needs app.backup.googleDrive.",
  button: "label, variant (primary|outline|danger). Set onPress to an action, or workflow to a list of steps.",
  input: "name (form field it saves to), label, placeholder, keyboard (number|email), multiline, secure. Optional onCheck workflow: runs when the field is left or submitted and shows ✓ or ✗ under it.",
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
  scanQr: "name, label; optional onPress, or an onCheck workflow run on the scanned value.",
  video: "uri (https:// link or media:<id> from the media library), ratio (default 1.78), autoplay, loop, muted, controls (default true), poster.",
  audio: "uri (https:// link or media:<id>), title, artist, cover (image link or media:<id>), autoplay, loop. Shows a play/pause bar with progress.",
  webview: "url (https://), height (px, default 400). Shows a web page inside the screen, like an iframe.",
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

The app's own API and workflows (for apps that call a separate backend):
"api": { "baseUrl": "https://api.shop.com", "headers": { "Authorization": "Bearer {{app.token}}" },
         "success": { "field": "status", "equals": true }, "messagePath": "message", "errorPath": "error.message",
         "endpoints": [ { "id": "checkItem", "method": "GET", "path": "/items/{code}" },
                        { "id": "updateItem", "method": "PUT", "path": "/items/{id}", "body": { "source": "app" } } ] }
A call succeeds when HTTP is 2xx and, if "success" is set, the body field equals the value. Endpoints may override success, messagePath, errorPath, dataPath.
A workflow: { "loading": "button|modal|none", "loadingText": "...", "steps": [ step, ... ] }. Every step has a unique "id" and a "kind":
- { "kind": "validate", "rules": [ { "field": "newCode", "label": "New code", "required": true, "minLength": 3, "notEqualsField": "oldCode", "pattern": "^A", "message": "..." } ] }
- { "kind": "callApi", "endpoint": "updateItem", "params": { "id": "{{old.data.id}}" }, "body": { "code": "{{form.newCode}}" }, "query": {}, "saveAs": "result", "onFail": "stop|continue" }
- { "kind": "if", "condition": { "value": "{{result}}", "op": "success|failed|equals|notEquals|contains|empty|notEmpty|greater|less", "compare": "..." }, "then": [steps], "else": [steps] }
- { "kind": "setValue", "target": "form|var|app", "name": "token", "value": "{{login.data.token}}" }   (app values are kept on the phone)
- { "kind": "message", "style": "success|error|info|toast", "title": "Saved", "text": "{{result.message ?? Done}}" }
- { "kind": "confirm", "title": "Are you sure?", "text": "...", "okLabel": "Yes" }   (Cancel stops the workflow)
- { "kind": "navigate", "screen": "<id>", "params": {} }, { "kind": "goBack" }, { "kind": "clearForm" }, { "kind": "refresh", "source": "<id>" }
- { "kind": "wait", "seconds": 1 }, { "kind": "forEach", "list": "{{result.data}}", "as": "row", "steps": [...] }, { "kind": "stop", "text": "optional failure message" }
- { "kind": "action", "run": <any onPress action> }
Values use {{...}}: form.x, item.x, params.x, user.email, app.token, now, today, or a saved result: name.data.x, name.message, name.error, name.ok, name.status.
"{{a ?? text}}" falls back to text. A field's onCheck result saved with saveAs (e.g. "old") can be used by buttons on the same screen.

Pictures, videos and sounds uploaded in the builder are referenced as "media:<id>" in uri/cover props; installed apps download and keep them on the phone.

Components and their props:
${Object.entries(CATALOG)
  .map(([t, e]) => `- ${t} (${e.label}): ${PROPS[t] ?? ""}`)
  .join("\n")}

Limits: at most 100 screens, 2000 components and 24 levels of nesting.
Always call validate_design before save_design, and fix every issue it reports.
`;
