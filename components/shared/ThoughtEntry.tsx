"use client";

import React, { useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FiChevronDown, FiChevronUp } from "react-icons/fi";
import type { Thought } from "@/lib/contentTypes";
import { formatThoughtDate, isoDate } from "@/lib/dates";
import { MarkdownRenderer } from "@/components/shared/MarkdownRenderer";
import { META_CLASS, PROSE_THOUGHT } from "@/components/shared/readingStyles";

const LONG_THOUGHT_LINES = 20;
const COLLAPSED_LINES = 15;

const noSubscription = () => () => {};

/**
 * A thought's time, in the reader's own time zone. The server runs in UTC
 * (and the page may come from the edge cache), so it renders a blank that
 * keeps the line's height; React swaps in the local time right after
 * hydration. useSyncExternalStore is the hydration-safe way to read a value
 * that differs between server and browser.
 */
function LocalTime({ iso, locale }: { iso: string; locale: string }) {
  const text = useSyncExternalStore(
    noSubscription,
    () => formatThoughtDate(iso, locale),
    () => null
  );
  return (
    <time className={META_CLASS} dateTime={isoDate(iso)}>
      {text ?? " "}
    </time>
  );
}

/**
 * One thought, written straight onto the paper: date, then the text, with a
 * hairline between entries (no card, no shadow). Shared by the public profile
 * and the signed-in dashboard so the two can never look different.
 */
export function ThoughtEntry({ thought, actions }: { thought: Thought; actions?: React.ReactNode }) {
  const t = useTranslations("HomePage");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);

  const lines = thought.content.split("\n");
  const isLong = lines.length > LONG_THOUGHT_LINES;
  const content = isLong && !expanded ? `${lines.slice(0, COLLAPSED_LINES).join("\n")}\n...` : thought.content;

  return (
    <article className="border-t border-rule py-7 first:border-t-0 first:pt-0">
      <div className="mb-2 flex min-h-6 items-center justify-between gap-4">
        <LocalTime iso={thought.timestamp} locale={locale} />
        {actions}
      </div>
      <div className={PROSE_THOUGHT}>
        <MarkdownRenderer content={content} />
      </div>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-3 inline-flex items-center gap-1 font-sans text-[13px] text-ink-soft transition-colors hover:text-ink"
        >
          {expanded ? <FiChevronUp aria-hidden /> : <FiChevronDown aria-hidden />}
          {expanded ? t("showLess") : t("showMore")}
        </button>
      )}
    </article>
  );
}
