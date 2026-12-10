import React from "react";
import Link from "next/link";
import type { BlogPost } from "@/lib/contentTypes";

function ymd(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().split("T")[0];
}

/**
 * Posts grouped by year, title and date joined by a dotted leader — the same
 * index as mazzzystar.com. Used by the public profile and the dashboard.
 */
export function BlogIndex({ posts, hrefFor }: { posts: BlogPost[]; hrefFor: (post: BlogPost) => string }) {
  const sorted = [...posts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const byYear = new Map<number, BlogPost[]>();
  for (const post of sorted) {
    const year = new Date(post.date).getFullYear();
    byYear.set(year, [...(byYear.get(year) ?? []), post]);
  }

  return (
    <div className="space-y-14">
      {Array.from(byYear, ([year, yearPosts]) => (
        <section key={year}>
          <h2 className="mb-5 font-serif text-[22px] tabular-nums text-ink-faint">{year}</h2>
          <ul className="space-y-3.5">
            {yearPosts.map((post) => (
              <li key={post.id} className="flex items-baseline gap-3">
                <Link
                  href={hrefFor(post)}
                  className="font-serif text-[17.5px] leading-snug text-ink decoration-rule-strong underline-offset-[3px] hover:underline"
                >
                  {post.title}
                </Link>
                <span aria-hidden className="min-w-6 flex-1 translate-y-[-4px] border-b border-dotted border-rule-strong" />
                <time className="whitespace-nowrap font-sans text-[13px] tabular-nums text-ink-faint" dateTime={post.date}>
                  {ymd(post.date)}
                </time>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
