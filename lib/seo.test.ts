import { describe, expect, it } from "vitest";
import { blogPostingJsonLd, detectContentLang, excerpt, jsonLdString, markdownToPlainText, postUrl, profileUrl } from "./seo";

describe("canonical URLs", () => {
  it("lowercases the login and encodes the id the way the site links do", () => {
    expect(profileUrl("MazzzyStar", "/blog")).toBe("https://tinymind.me/mazzzystar/blog");
    expect(postUrl("mazzzystar", "a-failed-ai-girlfriend-product,-and-my-lessons.")).toBe(
      "https://tinymind.me/mazzzystar/blog/a-failed-ai-girlfriend-product%2C-and-my-lessons."
    );
    expect(postUrl("a", "用-2-万条")).toBe("https://tinymind.me/a/blog/%E7%94%A8-2-%E4%B8%87%E6%9D%A1");
  });
});

describe("descriptions", () => {
  it("turns Markdown into the text a snippet should show", () => {
    const md = "---\ntitle: x\n---\n## 海龟汤\n\n**你可以提问**，见 [paper](https://a.b) 和 `code`。\n\n![img](x.png)\n> quote line";
    expect(markdownToPlainText(md)).toBe("海龟汤 你可以提问，见 paper 和 code。 quote line");
  });

  it("ends at a sentence or word boundary, and cuts CJK at the limit", () => {
    expect(excerpt("Short.", 160)).toBe("Short.");
    const en = "Just days after Stanford released the paper I read it all. ".repeat(5);
    expect(excerpt(en, 130).endsWith(".")).toBe(true);
    expect(excerpt(en, 100).endsWith("…")).toBe(true);
    expect(excerpt("没有空格的中文".repeat(40), 50)).toHaveLength(51);
  });
});

describe("content language", () => {
  it.each([
    ["人生中第一次接触海龟汤游戏是我的初中英语课上 with some English", "zh"],
    ["Just days after Stanford University's AI Town paper was released", "en"],
    ["深く恐れているのは、自分が本当は美しい玉ではないかもしれないということだ。そのため、自分を磨こうともせず", "ja"],
    ["나는 그때 나의 슬픔이 절정에 달하였다고 생각한다. 그러나 오늘 내 슬픔은 그때와 같지 않다", "ko"],
  ])("%s → %s", (text, lang) => expect(detectContentLang(text)).toBe(lang));
});

describe("BlogPosting", () => {
  const base = { username: "Alice", postId: "p,1", title: "T", description: "D", date: "2024-01-01T00:00:00.000Z", image: "https://x/i.png", lang: "en" };

  it("credits the author with a profile URL", () => {
    const ld = blogPostingJsonLd(base);
    expect(ld.author).toEqual({ "@type": "Person", name: "Alice", url: "https://tinymind.me/alice", sameAs: ["https://github.com/Alice"] });
    expect(ld.mainEntityOfPage["@id"]).toBe("https://tinymind.me/alice/blog/p%2C1");
    expect(ld).not.toHaveProperty("isBasedOn");
  });

  it("points a copy at its original", () => {
    const ld = blogPostingJsonLd({ ...base, canonical: "https://mazzzystar.com/x" });
    expect(ld.mainEntityOfPage["@id"]).toBe("https://mazzzystar.com/x");
    expect(ld.isBasedOn).toBe("https://mazzzystar.com/x");
  });

  it("cannot close its script tag", () => {
    expect(jsonLdString({ a: "</script><script>alert(1)</script>" })).not.toContain("</script>");
  });
});
