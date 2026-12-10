/**
 * Dates as people say them, in the reader's language, via Intl — so no new
 * strings in the 20 message files. Absolute, never "3 hours ago": public
 * pages are served from the edge cache, and a relative time would be stale.
 *
 *   this year   zh "12月4日 10:43"     en "Dec 4, 10:43"
 *   earlier     zh "2024年9月18日"     en "Sep 18, 2024"
 */
export function formatThoughtDate(iso: string, locale: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const thisYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(
    locale,
    thisYear
      ? { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }
      : { year: "numeric", month: "short", day: "numeric" }
  ).format(date);
}

/** zh "2024年9月21日", en "September 21, 2024". */
export function formatPostDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(date);
}

/** Machine-readable value for <time dateTime>. */
export function isoDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
