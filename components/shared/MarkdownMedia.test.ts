import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import { markdownComponents } from "./markdownComponents";
import { ServerMarkdownRenderer } from "./ServerMarkdownRenderer";

const raw = "https://raw.githubusercontent.com/me/tinymind-blog/abc123/assets";
const markdown = [
  "Before",
  "",
  `![trip.mov](${raw}/videos/2026-12-10/1.mov)`,
  "",
  `![memo.m4a](${raw}/audio/2026-12-10/2.m4a)`,
  "",
  `![photo.png](${raw}/images/2026-12-10/3.png)`,
].join("\n");

// The client renderer (thought lists, editor preview) and the server
// renderer (public blog and about pages) must agree.
const renderers = {
  client: () =>
    renderToStaticMarkup(createElement(ReactMarkdown, { components: markdownComponents }, markdown)),
  server: () => renderToStaticMarkup(createElement(ServerMarkdownRenderer, { content: markdown })),
};

describe.each(Object.entries(renderers))("%s markdown renderer", (_name, render) => {
  const html = render();

  it("turns a video URL into a player that shows its first frame", () => {
    expect(html).toContain(`<video controls="" playsinline="" preload="metadata" src="${raw}/videos/2026-12-10/1.mov#t=0.1"`);
    expect(html).toContain('aria-label="trip.mov"');
  });

  it("turns an audio URL into a player", () => {
    expect(html).toContain(`<audio controls="" preload="metadata" src="${raw}/audio/2026-12-10/2.m4a"`);
  });

  it("still renders images as lazy images", () => {
    expect(html).toContain(`<img src="${raw}/images/2026-12-10/3.png" alt="photo.png" loading="lazy" decoding="async" class="rounded-md ring-1 ring-ink/10"/>`);
  });

  it("does not leak the markdown AST node into the DOM", () => {
    expect(html).not.toContain("node=");
    expect(html).not.toContain("[object Object]");
  });
});
