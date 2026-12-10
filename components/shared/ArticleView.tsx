import React from "react";
import { PROSE_ARTICLE } from "@/components/shared/readingStyles";

/**
 * A page of writing (blog post, about page): title, a quiet metadata line,
 * then the text, directly on the paper in a 660px reading column.
 */
export function ArticleView({
  title,
  meta,
  actions,
  lang,
  children,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  /** Language of the writing (the page's <html lang> follows the visitor's UI language). */
  lang?: string;
  children: React.ReactNode;
}) {
  return (
    <article lang={lang} className="mx-auto max-w-[660px] px-5 pb-16 pt-10 sm:pt-14">
      <header className="mb-9">
        <h1 className="text-balance font-serif text-[30px] font-normal leading-[1.22] tracking-[-0.01em] text-ink sm:text-[38px]">
          {title}
        </h1>
        {(meta || actions) && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="font-sans text-[13px] tabular-nums text-ink-faint">{meta}</div>
            {actions && <div className="flex items-center gap-1">{actions}</div>}
          </div>
        )}
      </header>
      <div className={PROSE_ARTICLE}>{children}</div>
    </article>
  );
}

/** Small text-style action next to an article's metadata (Edit, Delete). */
export const ARTICLE_ACTION_CLASS =
  "inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-sans text-[13px] text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink";
