import type { AppSchema, Node } from "@builder/schema";
import type { IconName } from "./icons";
import { templates } from "./flow/steps";

/** Ready-made groups of components, inserted in one go and then edited like anything else. */
export type Preset = { id: string; label: string; desc: string; icon: IconName; make(schema: AppSchema): Node; note?(schema: AppSchema): string | undefined };

const input = (name: string, label: string, extra: Record<string, unknown> = {}): Node => ({ type: "input", props: { name, label, placeholder: label, ...extra } });

const flowFor = (schema: AppSchema, id: string, fields: string[]) =>
  templates("press", { lib: schema.api, fields, sources: schema.dataSources.map((d) => d.id), firstScreen: schema.screens[0].id }).find((t) => t.id === id)!.build();

export const PRESETS: Preset[] = [
  {
    id: "googleSignIn",
    label: "Google sign-in",
    desc: "Profile card with a Google sign-in button, and a sign-out button",
    icon: "user",
    make: () => ({
      type: "stack",
      style: { gap: 10 },
      children: [
        { type: "profileCard", props: { showProvider: true, signedOutTitle: "Sign in", signedOutText: "Use your Google account to keep your data safe." } },
        { type: "button", props: { label: "Sign out", variant: "outline" }, onPress: { action: "signOut" } },
      ],
    }),
    note: (s) => (s.app.auth?.google?.enabled ? undefined : "Added. Turn on Google sign-in under App info so the button works."),
  },
  {
    id: "loginForm",
    label: "Login form (your API)",
    desc: "Email and password, sent to your login endpoint; the token is kept in the app",
    icon: "lock",
    make: (s) => ({
      type: "form",
      style: { gap: 12 },
      children: [
        { type: "sectionHeader", props: { text: "Sign in", uppercase: false } },
        input("email", "Email", { keyboard: "email" }),
        input("password", "Password", { secure: true }),
        { type: "button", props: { label: "Sign in" }, workflow: { loading: "button", steps: flowFor(s, "login", ["email", "password"]) } },
      ],
    }),
    note: (s) => (s.api?.endpoints.some((e) => e.method === "POST") ? undefined : "Added. Add your login endpoint under API endpoints, then pick it in the button's workflow."),
  },
  {
    id: "signupForm",
    label: "Sign-up form (your API)",
    desc: "Name, email and password, sent to your sign-up endpoint",
    icon: "user",
    make: (s) => ({
      type: "form",
      style: { gap: 12 },
      children: [
        { type: "sectionHeader", props: { text: "Create an account", uppercase: false } },
        input("name", "Name"),
        input("email", "Email", { keyboard: "email" }),
        input("password", "Password", { secure: true }),
        { type: "button", props: { label: "Create account" }, workflow: { loading: "button", steps: flowFor(s, "send", ["name", "email", "password"]) } },
      ],
    }),
  },
  {
    id: "signOut",
    label: "Sign-out button (your API)",
    desc: "Asks first, forgets the saved token and goes to the first screen",
    icon: "logout",
    make: (s) => ({
      type: "button",
      props: { label: "Sign out", variant: "outline" },
      workflow: {
        steps: [
          { id: "confirm_so", kind: "confirm", title: "Sign out?", okLabel: "Sign out" },
          { id: "token_so", kind: "setValue", target: "app", name: "token", value: "" },
          { id: "go_so", kind: "navigate", screen: s.screens[0].id },
        ],
      },
    }),
  },
];
