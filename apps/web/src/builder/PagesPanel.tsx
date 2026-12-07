"use client";

import type { AppSchema, Screen } from "@builder/schema";
import { Icon } from "./icons";
import { IconInput } from "./IconInput";

type Props = { schema: AppSchema; screenIdx: number; onChange(s: AppSchema): void; onScreen(i: number): void };

export function newScreen(schema: AppSchema): Screen {
  let i = schema.screens.length + 1;
  while (schema.screens.some((s) => s.id === `screen${i}`)) i++;
  return { id: `screen${i}`, title: `Screen ${i}`, root: { type: "stack", props: { gap: 12 }, children: [] } };
}

export function PagesPanel({ schema, screenIdx, onChange, onScreen }: Props) {
  const app = schema.app;
  const theme = app.theme ?? {};
  const screen = schema.screens[screenIdx];
  const tabs = app.navigation?.type === "tabs" ? app.navigation.tabs ?? [] : [];

  const setApp = (patch: Partial<AppSchema["app"]>) => onChange({ ...schema, app: { ...app, ...patch } });
  const setTheme = (patch: Record<string, unknown>) => {
    const next = { ...theme, ...patch } as Record<string, unknown>;
    for (const k of Object.keys(next)) if (next[k] === "" || next[k] === undefined) delete next[k];
    setApp({ theme: Object.keys(next).length ? next : undefined });
  };
  const center = app.navigation?.centerButton;
  const setTabs = (ids: string[]) => setApp({ navigation: ids.length ? { type: "tabs", tabs: ids, ...(center ? { centerButton: center } : {}) } : undefined });
  const setCenter = (c: NonNullable<AppSchema["app"]["navigation"]>["centerButton"]) =>
    setApp({ navigation: { type: "tabs", tabs, ...(c ? { centerButton: c } : {}) } });
  const google = app.auth?.google;
  const setAuth = (patch: Partial<NonNullable<AppSchema["app"]["auth"]>>) => {
    const next = { ...app.auth, ...patch };
    if (!next.google) delete next.google;
    if (!next.required) delete next.required;
    setApp({ auth: Object.keys(next).length ? next : undefined });
  };
  const setBackup = (patch: Partial<NonNullable<AppSchema["app"]["backup"]>>) => {
    const next = { ...app.backup, ...patch };
    for (const k of Object.keys(next) as (keyof typeof next)[]) if (!next[k]) delete next[k];
    setApp({ backup: Object.keys(next).length ? next : undefined });
  };
  const addSettingsScreen = () => {
    let id = "settings";
    for (let i = 2; schema.screens.some((s) => s.id === id); i++) id = `settings${i}`;
    const children: AppSchema["screens"][number]["root"][] = [];
    if (google?.enabled) children.push({ type: "profileCard", props: { showProvider: true } });
    if (app.backup?.googleDrive) children.push({ type: "sectionHeader", props: { text: "Backup" } }, { type: "backupCard", props: { title: "Google Drive backup" } });
    children.push(
      { type: "sectionHeader", props: { text: "General" } },
      { type: "settingRow", props: { icon: "notifications-outline", color: "#7C3AED", title: "Notifications", subtitle: "Reminders and alerts" }, onPress: { action: "showToast", message: "Coming soon" } },
      { type: "settingRow", props: { icon: "help-circle-outline", color: "#0EA5E9", title: "Help", subtitle: "Questions and contact" }, onPress: { action: "openUrl", url: "https://" } },
    );
    if (google?.enabled) {
      children.push(
        { type: "sectionHeader", props: { text: "Account" } },
        { type: "settingRow", props: { icon: "log-out-outline", color: "#EF4444", title: "Sign out", chevron: false }, onPress: { action: "signOut" } },
      );
    }
    const screen = { id, title: "Settings", icon: "settings-outline", root: { type: "stack" as const, props: { gap: 12 }, children } };
    const nextTabs = tabs.length && tabs.length < 5 ? [...tabs, id] : tabs;
    onChange({
      ...schema,
      screens: [...schema.screens, screen],
      app: { ...app, ...(nextTabs !== tabs ? { navigation: { type: "tabs" as const, tabs: nextTabs, ...(center ? { centerButton: center } : {}) } } : {}) },
    });
    onScreen(schema.screens.length);
  };
  const setScreen = (patch: Partial<Screen>) => onChange({ ...schema, screens: schema.screens.map((s, i) => (i === screenIdx ? { ...s, ...patch } : s)) });

  const remove = () => {
    if (schema.screens.length < 2 || !confirm(`Delete the screen "${screen.title}"?`)) return;
    const screens = schema.screens.filter((_, i) => i !== screenIdx);
    const left = tabs.filter((t) => t !== screen.id);
    onChange({
      ...schema,
      screens,
      app: { ...app, initialScreen: app.initialScreen === screen.id ? screens[0].id : app.initialScreen, navigation: left.length ? { type: "tabs", tabs: left } : undefined },
    });
    onScreen(0);
  };

  return (
    <>
      <div className="grid" style={{ gap: 8 }}>
        <div className="group-title">Screens</div>
        <div className="layers">
          {schema.screens.map((s, i) => {
            const inTabs = tabs.includes(s.id);
            return (
              <div key={s.id} className={`layer${i === screenIdx ? " sel" : ""}`} style={{ paddingLeft: 6 }} onClick={() => onScreen(i)}>
                <Icon name="pages" size={14} />
                <span>{s.title}</span>
                <span className="hint">{s.id === app.initialScreen ? "opens first" : inTabs ? "in tab bar" : ""}</span>
              </div>
            );
          })}
        </div>
        <button
          className="ghost"
          onClick={() => {
            onChange({ ...schema, screens: [...schema.screens, newScreen(schema)] });
            onScreen(schema.screens.length);
          }}
        >
          <Icon name="plus" size={14} /> Add screen
        </button>
        <button className="quiet" style={{ justifySelf: "start" }} onClick={addSettingsScreen}>
          <Icon name="plus" size={14} /> Add a settings screen
        </button>
      </div>

      <div className="grid" style={{ gap: 8 }}>
        <div className="group-title">This screen</div>
        <label>Title<input value={screen.title} onChange={(e) => setScreen({ title: e.target.value })} /></label>
        <label>
          Tab icon
          <IconInput value={screen.icon} label="Tab icon" onChange={(v) => setScreen({ icon: v })} />
        </label>
        <label className="checkline">
          <input type="checkbox" checked={tabs.includes(screen.id)} disabled={!tabs.includes(screen.id) && tabs.length >= 5}
            onChange={(e) => setTabs(e.target.checked ? [...tabs, screen.id] : tabs.filter((t) => t !== screen.id))} />
          Show in the bottom tab bar
        </label>
        <label className="checkline">
          <input type="radio" checked={app.initialScreen === screen.id} onChange={() => setApp({ initialScreen: screen.id })} />
          Opens first
        </label>
        <button className="danger" disabled={schema.screens.length < 2} onClick={remove}><Icon name="trash" size={14} /> Delete screen</button>
      </div>

      {tabs.length ? (
        <div className="grid" style={{ gap: 8 }}>
          <div className="group-title">Tab bar</div>
          <label className="checkline">
            <input
              type="checkbox"
              checked={Boolean(center)}
              onChange={(e) =>
                setCenter(e.target.checked ? { icon: "add", label: undefined, onPress: { action: "navigate", screen: schema.screens.find((s) => !tabs.includes(s.id))?.id ?? schema.screens[0].id } } : undefined)
              }
            />
            Round button in the middle
          </label>
          {center ? (
            <>
              <label>Icon<IconInput value={center.icon} label="Center button icon" onChange={(v) => setCenter({ ...center, icon: v ?? "add" })} /></label>
              <label>
                Opens
                <select
                  value={center.onPress.action === "navigate" ? center.onPress.screen : ""}
                  onChange={(e) => setCenter({ ...center, onPress: { action: "navigate", screen: e.target.value } })}
                >
                  {schema.screens.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
              </label>
              <p className="small muted">Pick a screen that is not in the tab bar, such as an “Add” form. It opens on top.</p>
            </>
          ) : null}
        </div>
      ) : null}

      <div className="grid" style={{ gap: 8 }}>
        <div className="group-title">Sign-in and backup</div>
        <label className="checkline">
          <input
            type="checkbox"
            checked={Boolean(google?.enabled)}
            onChange={(e) => setAuth({ google: e.target.checked ? { enabled: true, webClientId: google?.webClientId ?? "" , ...(google?.iosClientId ? { iosClientId: google.iosClientId } : {}) } : undefined, ...(e.target.checked ? {} : { required: undefined }) })}
          />
          Sign in with Google
        </label>
        {google?.enabled ? (
          <>
            <label>
              Web client ID
              <input value={google.webClientId} placeholder="1234-abc.apps.googleusercontent.com" onChange={(e) => setAuth({ google: { ...google, webClientId: e.target.value.trim() } })} />
            </label>
            <label className="checkline">
              <input type="checkbox" checked={Boolean(app.auth?.required)} onChange={(e) => setAuth({ required: e.target.checked || undefined })} />
              Ask to sign in before the app opens
            </label>
            <label className="checkline">
              <input type="checkbox" checked={Boolean(app.backup?.googleDrive)} onChange={(e) => setBackup({ googleDrive: e.target.checked || undefined, ...(e.target.checked ? {} : { daily: undefined }) })} />
              Back up to the user’s Google Drive
            </label>
            {app.backup?.googleDrive ? (
              <label className="checkline">
                <input type="checkbox" checked={Boolean(app.backup?.daily)} onChange={(e) => setBackup({ daily: e.target.checked || undefined })} />
                Back up by itself once a day
              </label>
            ) : null}
            <p className="small muted">
              Needs a Google Cloud project and a new build. <a href="/guides/google" target="_blank" style={{ textDecoration: "underline" }}>Step-by-step setup</a>
            </p>
          </>
        ) : (
          <p className="small muted">Adds Google sign-in, a profile card, and backup of the phone’s data to Google Drive.</p>
        )}
      </div>

      <div className="grid" style={{ gap: 8 }}>
        <div className="group-title">App</div>
        <label>Name<input value={app.name} onChange={(e) => setApp({ name: e.target.value })} /></label>
        <label>
          Main color
          <span className="pair-3">
            <input type="color" value={theme.primary ?? "#1f6f5c"} onChange={(e) => setTheme({ primary: e.target.value.toUpperCase() })} />
            <input value={theme.primary ?? ""} placeholder="#1F6F5C" onChange={(e) => setTheme({ primary: e.target.value })} />
          </span>
        </label>
        <label>
          Appearance
          <select value={theme.mode ?? "auto"} onChange={(e) => setTheme({ mode: e.target.value })}>
            <option value="auto">Follow the phone</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <label>
          Corner radius
          <input type="number" min={0} max={40} value={theme.radius ?? 14} onChange={(e) => setTheme({ radius: e.target.value === "" ? undefined : Number(e.target.value) })} />
        </label>
      </div>
    </>
  );
}
