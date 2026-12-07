"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/builder/icons";
import { APP_VERSION } from "@builder/models";
import { api, token } from "@/lib/api";

let serverVersion: Promise<string | null> | null = null;
const getServerVersion = () => (serverVersion ??= api<{ version?: string }>("/system").then((r) => r.version ?? null, () => null));

const LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Overview", icon: "dashboard" },
  { href: "/projects", label: "Apps", icon: "folder" },
  { href: "/settings", label: "Settings", icon: "gear" },
  { href: "/system", label: "System", icon: "server" },
  { href: "/guides", label: "Guides", icon: "book" },
];

const FOLD_KEY = "builder.nav.folded";

export function Shell({ children, full }: { children: ReactNode; full?: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const [ok, setOk] = useState(false);
  const [folded, setFolded] = useState(false);
  const [server, setServer] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (!token.get()) router.replace("/login");
    else setOk(true);
    try {
      setFolded(localStorage.getItem(FOLD_KEY) === "1");
    } catch {}
    if (token.get()) getServerVersion().then(setServer);
  }, [router]);

  const toggle = () => {
    setFolded((f) => {
      try {
        localStorage.setItem(FOLD_KEY, f ? "0" : "1");
      } catch {}
      return !f;
    });
  };

  if (!ok) return null;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <div className="shell">
      <nav className={`nav${folded ? " folded" : ""}`} aria-label="Main">
        <div className="nav-top">
          {!folded ? (
            <span className="brand">
              <span className="brand-mark" aria-hidden />
              Mobile Builder
            </span>
          ) : null}
          <button className="quiet icon" onClick={toggle} title={folded ? "Expand sidebar" : "Collapse sidebar"} aria-label={folded ? "Expand sidebar" : "Collapse sidebar"}>
            <Icon name="sidebar" size={17} />
          </button>
        </div>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={active(l.href) ? "active" : ""} title={folded ? l.label : undefined}>
            <Icon name={l.icon} size={17} />
            <span className="label">{l.label}</span>
          </Link>
        ))}
        <div className="spacer" />
        <Link
          href="/system"
          className={`nav-version${server !== undefined && server !== APP_VERSION ? " mismatch" : ""}`}
          title={
            server !== undefined && server !== APP_VERSION
              ? `Panel ${APP_VERSION}, server ${server ?? "unknown"}. The update is incomplete. See System.`
              : `Version ${APP_VERSION}`
          }
        >
          <span className="label">{server !== undefined && server !== APP_VERSION ? `v${APP_VERSION}, server ${server ?? "old"}` : `v${APP_VERSION}`}</span>
          {folded ? <span>{APP_VERSION.split(".").slice(0, 2).join(".")}</span> : null}
        </Link>
        <button
          className="nav-btn"
          title={folded ? "Sign out" : undefined}
          onClick={() => {
            token.clear();
            router.replace("/login");
          }}
        >
          <Icon name="logout" size={17} />
          <span className="label">Sign out</span>
        </button>
      </nav>
      <main className={full ? "full" : undefined}>{full ? children : <div className="page">{children}</div>}</main>
    </div>
  );
}
