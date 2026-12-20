const PATHS = {
  stack: "M4 5h16v5H4zM4 14h16v5H4z",
  row: "M4 5h7v14H4zM13 5h7v14h-7z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  scroll: "M4 6h16M4 12h16M4 18h9M19 14v7M17 19l2 2 2-2",
  spacer: "M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4",
  divider: "M4 12h16",
  text: "M5 6h14M12 6v13M9 19h6",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01",
  icon: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  badge: "M3 12V4h8l9 9-8 8zM7.5 7.5h.01",
  button: "M4 8h16v8H4zM9 12h6",
  input: "M4 7h16v10H4zM7 10v4",
  switch: "M7 8h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8zM16 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
  select: "M4 7h16v10H4zM14 11l2 2 2-2",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  card: "M4 5h16v14H4zM4 10h16",
  table: "M4 5h16v14H4zM4 10h16M4 15h16M10 5v14",
  form: "M6 3h9l4 4v14H6zM9 11h6M9 15h6",
  stat: "M4 17l5-5 4 4 7-8M14 8h6v6",
  donut: "M12 3a9 9 0 1 0 9 9h-9zM14 2.5V10h7.5A9 9 0 0 0 14 2.5",
  area: "M3 20h18M3 16l5-6 4 3 6-7 3 3v11H3z",
  bar: "M5 20v-9M10 20V5M15 20v-8M20 20V8",
  loading: "M12 3a9 9 0 1 0 9 9",
  empty: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5",
  imagePicker: "M4 5h11M4 5v14h16v-8M4 16l5-5 4 4M18 3v6M15 6h6",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2",
  mic: "M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  copy: "M8 8h12v12H8zM4 16V4h12",
  parent: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 6 6v5",
  undo: "M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3",
  redo: "M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3",
  plus: "M12 5v14M5 12h14",
  phone: "M7 3h10v18H7zM11 18h2",
  tablet: "M4 4h16v16H4zM11 17h2",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  back: "M15 6l-6 6 6 6",
  home: "M4 11l8-7 8 7v9H4zM10 20v-6h4v6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
  wallet: "M3 7h18v12H3zM3 7l3-3h12M16 13h2",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  bell: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  check: "M5 12l5 5 9-10",
  dashboard: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z",
  folder: "M3 6h6l2 2h10v11H3z",
  server: "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01",
  book: "M4 4.5A1.5 1.5 0 0 1 5.5 3H20v16H5.5A1.5 1.5 0 0 0 4 20.5zM4 20.5A1.5 1.5 0 0 0 5.5 22H20M8 7h8M8 11h6",
  sidebar: "M4 4h16v16H4zM9 4v16",
  logout: "M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10",
  insert: "M4 4h16v16H4zM12 8v8M8 12h8",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  pages: "M6 3h9l4 4v14H6zM14 3v5h5",
  database: "M12 4c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  close: "M6 6l12 12M18 6L6 18",
  chevron: "M9 6l6 6-6 6",
  alignStart: "M5 4v16M9 8h10M9 16h6",
  alignCenter: "M12 4v16M6 8h12M8 16h8",
  alignEnd: "M19 4v16M5 8h10M9 16h6",
  alignStretch: "M4 4v16M20 4v16M8 9h8M8 15h8",
  justifyStart: "M4 4v16M8 8h4v8H8zM14 8h4v8h-4z",
  justifyCenter: "M6 8h4v8H6zM14 8h4v8h-4zM12 4v16",
  justifyEnd: "M20 4v16M6 8h4v8H6zM12 8h4v8h-4z",
  justifyBetween: "M4 4v16M20 4v16M7 8h3v8H7zM14 8h3v8h-3z",
  vertical: "M12 4v16M8 16l4 4 4-4",
  horizontal: "M4 12h16M16 8l4 4-4 4",
  zoom: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4M8 11h6M11 8v6",
  api: "M4 12h3l2-6 4 12 2-6h5",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  video: "M3 6h12v12H3zM15 10l6-3v10l-6-3",
  music: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
  upload: "M12 16V4M7 9l5-5 5 5M4 16v4h16v-4",
  sparkle: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  flow: "M5 4h14v5H5zM5 15h6v5H5zM13 15h6v5h-6zM12 9v3M8 15v-3h8v3",
  play: "M7 5l12 7-12 7z",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  alert: "M12 8v5M12 16h.01M10.3 4l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

export function ionIcon(name = ""): IconName {
  if (/pie/.test(name)) return "donut";
  if (/stats|analytics|trending/.test(name)) return "stat";
  if (/list|receipt|document/.test(name)) return "list";
  if (/home/.test(name)) return "home";
  if (/person|people/.test(name)) return "user";
  if (/settings/.test(name)) return "gear";
  if (/cart|wallet|cash/.test(name)) return "wallet";
  if (/arrow-down/.test(name)) return "down";
  if (/arrow-up/.test(name)) return "up";
  if (/calendar/.test(name)) return "calendar";
  if (/notif/.test(name)) return "bell";
  if (/image/.test(name)) return "image";
  if (/search/.test(name)) return "search";
  if (/add/.test(name)) return "plus";
  return "icon";
}

export const IONICONS = [
  "home-outline", "pie-chart-outline", "list-outline", "stats-chart", "analytics-outline", "wallet-outline", "cash-outline",
  "cart-outline", "person-outline", "settings-outline", "receipt-outline", "document-text-outline", "calendar-outline",
  "notifications-outline", "star-outline", "heart-outline", "search-outline", "add-circle-outline", "image-outline",
  "arrow-down-circle", "arrow-up-circle",
];

/** A real Ionicons glyph (the set the app uses), drawn from /public/ionicons with the current color. */
export function Ion({ name, size = 20, color }: { name?: string; size?: number; color?: string }) {
  const safe = /^[a-z0-9-]+$/.test(name ?? "") ? name : "ellipse-outline";
  const url = `url(/ionicons/${safe}.svg)`;
  return (
    <span
      aria-hidden
      style={{
        display: "inline-block",
        flex: "none",
        width: size,
        height: size,
        backgroundColor: color ?? "currentColor",
        WebkitMask: `${url} center / contain no-repeat`,
        mask: `${url} center / contain no-repeat`,
      }}
    />
  );
}
