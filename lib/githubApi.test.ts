import { describe, expect, it, vi } from "vitest";
import { getBlogPostsPublicFast, prepareMediaUpload } from "./githubApi";

function octokitWith(
  graphql: ReturnType<typeof vi.fn>,
  getContent: ReturnType<typeof vi.fn>
) {
  return { graphql, repos: { getContent } } as never;
}

describe("getBlogPostsPublicFast reliability", () => {
  it("turns a missing GraphQL repository into a public 404 without REST amplification", async () => {
    const error = Object.assign(new Error("missing"), {
      errors: [{ type: "NOT_FOUND", path: ["repository"] }],
    });
    const graphql = vi.fn().mockRejectedValue(error);
    const getContent = vi.fn();

    await expect(
      getBlogPostsPublicFast(octokitWith(graphql, getContent), "missing-owner-a", "tinymind-blog")
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(getContent).not.toHaveBeenCalled();
  });

  it("does not convert GraphQL and REST failures into a cached empty blog", async () => {
    const graphql = vi.fn().mockRejectedValue(Object.assign(new Error("upstream"), { status: 500 }));
    const getContent = vi.fn().mockRejectedValue(Object.assign(new Error("upstream"), { status: 500 }));

    await expect(
      getBlogPostsPublicFast(octokitWith(graphql, getContent), "failing-owner-b", "tinymind-blog")
    ).rejects.toMatchObject({ status: 500 });
  });

  it("fails the whole read when a truncated post cannot be fetched", async () => {
    const graphql = vi.fn().mockResolvedValue({
      repository: {
        object: {
          entries: [
            {
              name: "large.md",
              type: "blob",
              object: { text: "partial", isTruncated: true },
            },
          ],
        },
      },
    });
    const getContent = vi.fn().mockRejectedValue(Object.assign(new Error("upstream"), { status: 500 }));

    await expect(
      getBlogPostsPublicFast(octokitWith(graphql, getContent), "truncated-owner-c", "tinymind-blog")
    ).rejects.toMatchObject({ status: 500 });
  });
});

describe("prepareMediaUpload", () => {
  // These are all rejected before any GitHub request is made.
  it.each([
    [{ name: "movie.mkv", type: "video/x-matroska", size: 1000 }, "Only image, audio and video"],
    [{ name: "notes.pdf", type: "application/pdf", size: 1000 }, "Only image, audio and video"],
    [{ name: "clip.mp4", type: "video/mp4", size: 100 * 1024 * 1024 + 1 }, "less than 100 MB"],
    [{ name: "huge.png", type: "image/png", size: 100 * 1024 * 1024 + 1 }, "less than 100 MB"],
    [{ name: "clip.mp4", type: "video/mp4", size: 0 }, "less than 100 MB"],
  ])("rejects %j", async (file, message) => {
    await expect(prepareMediaUpload(file, "token")).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining(message),
    });
  });
});

describe("front matter canonical", () => {
  it("reads an absolute canonical and ignores anything else", async () => {
    const { parseFrontmatter } = await import("./githubApi");
    const fm = (line: string) => `---\ntitle: "T"\ndate: 2024-09-23\n${line}\n---\nbody`;
    expect(parseFrontmatter(fm("canonical: https://mazzzystar.com/ai-girlfriend-product"), "x", "d").canonical).toBe("https://mazzzystar.com/ai-girlfriend-product");
    expect(parseFrontmatter(fm('canonical: "https://mazzzystar.com/a"'), "x", "d").canonical).toBe("https://mazzzystar.com/a");
    expect(parseFrontmatter(fm("canonical: /relative"), "x", "d").canonical).toBeUndefined();
    expect(parseFrontmatter(fm("canonical: javascript:alert(1)"), "x", "d").canonical).toBeUndefined();
    expect(parseFrontmatter(fm(""), "x", "d").canonical).toBeUndefined();
  });
});
