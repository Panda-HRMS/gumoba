"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/builder/icons";
import { GUIDES, type Guide } from "./content";
import { headingsOf } from "./Markdown";

export const GROUPS: Guide["group"][] = ["Basics", "Building", "AI", "Server"];
const OPEN_KEY = "builder.guides.open";

/** Bootstrap-docs style navigation: collapsible groups, and the open guide lists its own sections. */
export function GuideSidebar({ current }: { current?: string }) {
  const currentGroup = GUIDES.find((g) => g.slug === current)?.group;
  const [open, setOpen] = useState<Set<string>>(() => new Set(currentGroup ? [currentGroup] : GROUPS));
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "null") as string[] | null;
      if (saved) setOpen(new Set([...saved, ...(currentGroup ? [currentGroup] : [])]));
    } catch {}
  }, [currentGroup]);

  const toggle = (g: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(g)) next.delete(g);
      else next.add(g);
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
      } catch {}
      return next;
    });

  // Highlight the section being read.
  const sections = useMemo(() => (current ? headingsOf(GUIDES.find((g) => g.slug === current)?.body ?? "") : []), [current]);
  useEffect(() => {
    if (!sections.length) return;
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => Boolean(e));
    const onScroll = () => {
      let id = els[0]?.id ?? null;
      for (const el of els) if (el.getBoundingClientRect().top < 120) id = el.id;
      setActiveId(id);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [sections]);

  const q = query.trim().toLowerCase();
  const matches = (g: Guide) => !q || `${g.title} ${g.summary} ${g.body}`.toLowerCase().includes(q);

  return (
    <aside className="g-side" aria-label="Guides">
      <input
        className="g-search"
        type="search"
        placeholder="Search guides…"
        aria-label="Search guides"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <nav className="g-tree">
        {GROUPS.map((group) => {
          const items = GUIDES.filter((g) => g.group === group && matches(g));
          if (!items.length) return null;
          const isOpen = Boolean(q) || open.has(group);
          return (
            <div key={group} className="g-group-block">
              <button className={`g-group-btn${isOpen ? " open" : ""}`} aria-expanded={isOpen} onClick={() => toggle(group)}>
                <Icon name="chevron" size={14} />
                {group}
              </button>
              {isOpen ? (
                <ul>
                  {items.map((g) => {
                    const here = g.slug === current;
                    return (
                      <li key={g.slug}>
                        <Link href={`/guides/${g.slug}`} className={here ? "active" : ""} aria-current={here ? "page" : undefined}>
                          {g.title}
                        </Link>
                        {here && sections.length ? (
                          <ul className="g-sections">
                            {sections.map((s) => (
                              <li key={s.id}>
                                <a href={`#${s.id}`} className={activeId === s.id ? "on" : ""}>{s.text}</a>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}
        {q && !GUIDES.some(matches) ? <p className="small muted" style={{ padding: "4px 10px" }}>Nothing matches “{query}”.</p> : null}
      </nav>
    </aside>
  );
}
