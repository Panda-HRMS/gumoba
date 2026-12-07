"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Shell } from "@/components/Shell";
import { GUIDES, guideBySlug } from "@/guides/content";
import { GuideSidebar } from "@/guides/GuideSidebar";
import { Markdown } from "@/guides/Markdown";

export default function GuidePage() {
  const { slug } = useParams<{ slug: string }>();
  const guide = guideBySlug(slug);
  const idx = GUIDES.findIndex((g) => g.slug === slug);
  const prev = idx > 0 ? GUIDES[idx - 1] : undefined;
  const next = idx >= 0 ? GUIDES[idx + 1] : undefined;

  if (!guide) {
    return (
      <Shell>
        <div className="head"><h1>Guide not found</h1></div>
        <p><Link href="/guides">See all guides</Link></p>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="g-page">
        <GuideSidebar current={slug} />
        <article className="g-article">
          <p className="g-group">
            <Link href="/guides">Guides</Link> / {guide.group}
          </p>
          <h1>{guide.title}</h1>
          <p className="g-lead">{guide.summary}</p>
          <Markdown source={guide.body} />
          <div className="g-pager">
            {prev ? (
              <Link href={`/guides/${prev.slug}`} className="g-next prev">
                <span className="muted">Previous</span>
                <b>{prev.title}</b>
              </Link>
            ) : <span />}
            {next ? (
              <Link href={`/guides/${next.slug}`} className="g-next">
                <span className="muted">Next</span>
                <b>{next.title}</b>
              </Link>
            ) : null}
          </div>
        </article>
      </div>
    </Shell>
  );
}
