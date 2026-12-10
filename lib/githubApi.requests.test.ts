import { beforeEach, describe, expect, it, vi } from "vitest";

// Count every GitHub call the authenticated paths make.
const calls: string[] = [];
const b64 = (text: string) => Buffer.from(text).toString("base64");
const fake = {
  users: {
    getAuthenticated: vi.fn(async () => (calls.push("users.getAuthenticated"), { data: { login: "alice" } })),
  },
  repos: {
    get: vi.fn(async () => (calls.push("repos.get"), { data: { description: "set", default_branch: "main" } })),
    update: vi.fn(async () => (calls.push("repos.update"), { data: {} })),
    getContent: vi.fn(async ({ path }: { path: string }) => {
      calls.push(`getContent ${path}`);
      if (path === "README.md") return { data: { content: b64("# TinyMind Blog\n\ncustom"), sha: "r" } };
      if (path === "content/thoughts.json") return { data: { content: b64("[]"), sha: "t" } };
      return { data: { content: "", sha: "x" } };
    }),
    createOrUpdateFileContents: vi.fn(async ({ path }: { path: string }) => (calls.push(`put ${path}`), { data: { commit: { sha: "c" } } })),
  },
  graphql: vi.fn(async () => {
    calls.push("graphql");
    return {
      repository: {
        object: {
          entries: [
            { name: "a.md", type: "blob", object: { text: "---\ntitle: A\ndate: 2026-01-01\n---\nA", isTruncated: false } },
            { name: "b.md", type: "blob", object: { text: "---\ntitle: B\ndate: 2026-02-01\n---\nB", isTruncated: false } },
            { name: "c.md", type: "blob", object: { text: "---\ntitle: C\ndate: 2026-03-01\n---\nC", isTruncated: false } },
          ],
        },
      },
    };
  }),
};
vi.mock("./octokit", () => ({ createOctokit: () => fake }));

const { createThought, getBlogPosts, getThoughts, rememberLogin } = await import("./githubApi");

beforeEach(() => {
  calls.length = 0;
});

describe("authenticated request budget", () => {
  it("asks GitHub who the token belongs to at most once", async () => {
    await getThoughts("token-1");
    await getThoughts("token-1");
    expect(calls.filter((c) => c === "users.getAuthenticated")).toHaveLength(1);
  });

  it("never asks when the session already knows the login", async () => {
    await rememberLogin("token-2", "alice");
    await getThoughts("token-2");
    expect(calls).toEqual(["getContent content/thoughts.json"]);
  });

  it("sets the repository up once, then a new thought is one read and one write", async () => {
    await rememberLogin("token-3", "alice");
    await createThought("first", undefined, "token-3");
    const firstSetup = calls.filter((c) => !c.endsWith("content/thoughts.json"));
    expect(firstSetup.length).toBeGreaterThan(0); // repo, README and structure checks

    calls.length = 0;
    await createThought("second", undefined, "token-3");
    expect(calls).toEqual(["getContent content/thoughts.json", "put content/thoughts.json"]);
  });

  it("loads the dashboard blog list in one query, newest first", async () => {
    await rememberLogin("token-4", "alice");
    const posts = await getBlogPosts("token-4");
    expect(calls).toEqual(["graphql"]);
    expect(posts.map((p) => p.title)).toEqual(["C", "B", "A"]);
  });
});
