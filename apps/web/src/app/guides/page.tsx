"use client";

import Link from "next/link";
import { Shell } from "@/components/Shell";
import { GUIDES } from "@/guides/content";
import { GROUPS, GuideSidebar } from "@/guides/GuideSidebar";

export default function GuidesPage() {
  return (
    <Shell>
      <div className="g-page">
      <GuideSidebar />
      <div>
      <div className="head">
        <div>
          <h1>Guides</h1>
          <p className="muted">Step-by-step help for every part of the builder. New here? Start with <Link href="/guides/start">Your first app</Link>.</p>
        </div>
      </div>
      <div className="g-index">
        {GROUPS.map((group) => (
          <section key={group}>
            <h2>{group}</h2>
            <div className="g-list">
              {GUIDES.filter((g) => g.group === group).map((g) => (
                <Link key={g.slug} href={`/guides/${g.slug}`} className="g-item">
                  <b>{g.title}</b>
                  <span>{g.summary}</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      </div>
      </div>
    </Shell>
  );
}
