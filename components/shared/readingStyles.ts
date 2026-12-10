/**
 * The few type styles every page shares. Kept as class strings so the client
 * and server Markdown renderers, lists and the editor preview cannot drift.
 */

/** Long-form Markdown: blog posts and about pages. */
export const PROSE_ARTICLE =
  "prose prose-paper max-w-none font-serif text-[18.5px] leading-[1.85] prose-headings:font-serif prose-headings:font-bold prose-h1:text-[28px] prose-h2:text-[24px] prose-h3:text-[20px] prose-img:my-6";

/** A thought: the same voice, a notch smaller and tighter. */
export const PROSE_THOUGHT =
  "prose prose-paper max-w-none font-serif text-[17.5px] leading-[1.78] prose-p:my-[0.7em] prose-headings:font-serif prose-img:my-4";

/** Links inside Markdown: ink with a quiet underline that darkens on hover. */
export const LINK_CLASS =
  "text-ink font-normal underline decoration-rule-strong decoration-1 underline-offset-[3px] transition-colors hover:decoration-ink [overflow-wrap:anywhere]";

/** Block quotes inside Markdown. */
export const QUOTE_CLASS = "border-l-2 border-rule-strong pl-4 text-ink-soft";

/** Dates, counts and other metadata. */
export const META_CLASS = "font-sans text-[12.5px] text-ink-faint tabular-nums";

/** The one primary button: an ink pill. */
export const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-2 font-sans text-sm font-medium text-paper transition-colors hover:bg-ink/85 disabled:opacity-50";
