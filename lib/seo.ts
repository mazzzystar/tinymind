/**
 * What search engines and LLM crawlers read on public pages. Nothing here
 * changes what a visitor sees.
 */

export const SITE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://tinymind.me";

/**
 * The one URL a public page is known by. GitHub logins are case-insensitive,
 * so /MazzzyStar and /mazzzystar are the same page: canonicals use lowercase.
 * Post ids are encoded exactly as the site's own links and sitemap encode them
 * (a comma becomes %2C), so the canonical matches the URL being crawled.
 */
export function profileUrl(username: string, path = ""): string {
  return `${SITE_URL}/${username.toLowerCase()}${path}`;
}

export function postUrl(username: string, postId: string): string {
  return profileUrl(username, `/blog/${encodeURIComponent(postId)}`);
}

/** Markdown to the plain text a search snippet should show. */
export function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/^---[\s\S]*?---\s*/, "") // front matter
    .replace(/```[\s\S]*?```/g, " ") // fenced code
    .replace(/`([^`]*)`/g, "$1") // inline code
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images, audio, video
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links keep their text
    .replace(/<[^>]+>/g, " ") // inline HTML
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "") // headings, quotes, list markers
    .replace(/(\*\*|__|\*|_|~~)(\S[\s\S]*?\S|\S)\1/g, "$2") // emphasis
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Up to `max` characters, ending at a sentence or word boundary where there
 * is one close enough; CJK text has no spaces, so it is cut at `max`.
 */
export function excerpt(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentenceEnd = Math.max(...["。", "！", "？", ". ", "! ", "? "].map((mark) => cut.lastIndexOf(mark)));
  if (sentenceEnd > max * 0.6) return cut.slice(0, sentenceEnd + 1).trim();
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.7 ? cut.slice(0, space) : cut).trim()}…`;
}

/** BCP 47 language of a piece of writing, from the scripts it uses. */
export function detectContentLang(text: string): string {
  const sample = text.slice(0, 4000);
  const count = (pattern: RegExp) => (sample.match(pattern) || []).length;
  const kana = count(/[぀-ヿ]/g);
  const hangul = count(/[가-힯]/g);
  const han = count(/[一-鿿]/g);
  const latin = count(/[A-Za-z]/g);
  if (kana > 20 && kana >= hangul) return "ja";
  if (hangul > 20) return "ko";
  // A Chinese character carries roughly what an English word does.
  if (han * 4 > latin) return "zh";
  return "en";
}

export function blogPostingJsonLd(input: {
  username: string;
  postId: string;
  title: string;
  description: string;
  date: string;
  image: string;
  lang: string;
  canonical?: string;
}) {
  const ownUrl = postUrl(input.username, input.postId);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    mainEntityOfPage: { "@type": "WebPage", "@id": input.canonical ?? ownUrl },
    url: ownUrl,
    headline: input.title,
    description: input.description,
    datePublished: input.date,
    inLanguage: input.lang,
    image: input.image,
    author: {
      "@type": "Person",
      name: input.username,
      url: profileUrl(input.username),
      sameAs: [`https://github.com/${input.username}`],
    },
    // A copy of an article first published elsewhere says so.
    ...(input.canonical ? { isBasedOn: input.canonical } : {}),
  };
}

/** For a <script type="application/ld+json">: no "</script>" can escape. */
export function jsonLdString(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
