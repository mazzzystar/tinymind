import { describe, expect, it, vi } from "vitest";
import {
  bumpOwnerGeneration,
  cacheablePage,
  FRESH_MS,
  MAX_STALE_MS,
  serveWithEdgeCache,
  STATUS_HEADER,
} from "./edgeCache";

/** Stores copies like the Workers Cache API: bodies are read on put. */
class FakeCache {
  entries = new Map<string, { body: string; status: number; headers: [string, string][] }>();
  async match(key: RequestInfo | URL) {
    const entry = this.entries.get(String(key));
    return entry ? new Response(entry.body, { status: entry.status, headers: entry.headers }) : undefined;
  }
  async put(key: RequestInfo | URL, response: Response) {
    this.entries.set(String(key), {
      body: await response.text(),
      status: response.status,
      headers: [...response.headers.entries()],
    });
  }
  async delete(key: RequestInfo | URL) {
    return this.entries.delete(String(key));
  }
  pageKeys() {
    return [...this.entries.keys()].filter((k) => !k.includes("/generation/"));
  }
}

function setup(start = 1_000_000) {
  const cache = new FakeCache();
  let clock = start;
  let renders = 0;
  const background: Promise<unknown>[] = [];
  const origin = vi.fn(async (request: Request) => {
    renders++;
    const isRsc = request.headers.get("rsc") === "1";
    return new Response(`render ${renders} of ${new URL(request.url).pathname} rsc=${isRsc}`, {
      headers: {
        "content-type": isRsc ? "text/x-component" : "text/html; charset=utf-8",
        "cache-control": "private, no-cache, no-store, max-age=0, must-revalidate",
        vary: "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch",
      },
    });
  });
  const ctx = { waitUntil: (p: Promise<unknown>) => void background.push(p) };
  const serve = async (path: string, init: RequestInit = {}, version = "v1", host = "tinymind.me") => {
    const response = await serveWithEdgeCache(
      new Request(`https://${host}${path}`, init),
      ctx,
      origin,
      { version, cache: cache as unknown as Cache, now: () => clock }
    );
    const body = await response.text();
    await Promise.all(background.splice(0));
    return { response, body, status: response.headers.get(STATUS_HEADER) };
  };
  return { cache, origin, serve, tick: (ms: number) => (clock += ms) };
}

describe("cacheablePage", () => {
  it.each([
    ["/", null],
    ["/mazzzystar", "mazzzystar"],
    ["/MazzzyStar/blog", "mazzzystar"],
    ["/a-b/thoughts", "a-b"],
    ["/a/about", "a"],
    ["/a/blog/%E4%BD%A0%E5%A5%BD", "a"],
  ])("caches %s", (path, owner) => {
    expect(cacheablePage(path)).toEqual({ owner });
  });

  it.each([
    "/editor", "/blog", "/thoughts", "/about", "/login", "/unavailable", "/home",
    "/api/github", "/api/public/a", "/_next/static/x.js", "/icon.jpg", "/manifest.json",
    "/a/blog/x/y", "/a/other", "/a/", "/-bad", "/" + "a".repeat(40),
  ])("never caches %s", (path) => {
    expect(cacheablePage(path)).toBeNull();
  });
});

describe("serveWithEdgeCache", () => {
  it("renders once, then serves the cached page with the app's own headers", async () => {
    const { serve, origin } = setup();
    const first = await serve("/alice/blog");
    expect(first.status).toBe("MISS");
    const second = await serve("/alice/blog");
    expect(second.status).toBe("HIT");
    expect(second.body).toBe(first.body);
    expect(origin).toHaveBeenCalledTimes(1);
    expect(second.response.headers.get("cache-control")).toBe("private, no-cache, no-store, max-age=0, must-revalidate");
    expect(second.response.headers.get("vary")).toContain("next-router-state-tree");
    expect(second.response.headers.get("x-tinymind-stored-at")).toBeNull();
  });

  it("keeps locales, RSC payloads and deploys apart", async () => {
    const { serve, origin } = setup();
    await serve("/alice", { headers: { "accept-language": "en-US,en" } });
    await serve("/alice", { headers: { "accept-language": "zh-CN,zh" } });
    await serve("/alice", { headers: { "accept-language": "en-GB", rsc: "1", "next-router-state-tree": "x" } });
    await serve("/alice", { headers: { "accept-language": "en" } }, "v2");
    expect(origin).toHaveBeenCalledTimes(4);
    // Same locale (en-US and en-GB both resolve to en), same variant, same deploy: a hit.
    expect((await serve("/alice", { headers: { "accept-language": "en-GB" } })).status).toBe("HIT");
    expect((await serve("/alice", { headers: { "accept-language": "zh-TW" } })).status).toBe("MISS");
  });

  it("serves stale content instantly and refreshes it in the background", async () => {
    const { serve, origin, tick } = setup();
    await serve("/alice/thoughts");
    tick(FRESH_MS + 1);
    const stale = await serve("/alice/thoughts");
    expect(stale.status).toBe("STALE");
    expect(stale.body).toContain("render 1");
    expect(origin).toHaveBeenCalledTimes(2); // the background refresh
    const refreshed = await serve("/alice/thoughts");
    expect(refreshed.status).toBe("HIT");
    expect(refreshed.body).toContain("render 2");
  });

  it("re-renders synchronously once content is too old to serve", async () => {
    const { serve, tick } = setup();
    await serve("/alice");
    tick(MAX_STALE_MS + 1);
    const result = await serve("/alice");
    expect(result.status).toBe("MISS");
    expect(result.body).toContain("render 2");
  });

  it("drops an owner's pages after a write, leaving other owners cached", async () => {
    const { serve, cache, tick } = setup();
    await serve("/alice/thoughts");
    await serve("/bob/thoughts");
    tick(1);
    await bumpOwnerGeneration("Alice", cache as unknown as Cache);
    expect((await serve("/alice/thoughts")).status).toBe("MISS");
    expect((await serve("/bob/thoughts")).status).toBe("HIT");
  });

  it("does not resurrect old pages when a generation is evicted", async () => {
    const { serve, cache, tick } = setup();
    await serve("/alice"); // cached under the first generation
    tick(1);
    await bumpOwnerGeneration("alice", cache as unknown as Cache);
    await serve("/alice"); // cached under the second
    for (const key of cache.entries.keys()) if (key.includes("/generation/")) cache.entries.delete(key);
    tick(1);
    expect((await serve("/alice")).status).toBe("MISS");
  });

  it.each([
    ["a session cookie", { headers: { cookie: "theme=x; __Secure-next-auth.session-token=abc" } }],
    ["a chunked session cookie", { headers: { cookie: "next-auth.session-token.0=abc" } }],
    ["an Authorization header", { headers: { authorization: "Bearer x" } }],
    ["a POST", { method: "POST", body: "x" }],
  ])("bypasses the cache for %s", async (_label, init) => {
    const { serve, origin, cache } = setup();
    await serve("/alice", init);
    await serve("/alice", init);
    expect(origin).toHaveBeenCalledTimes(2);
    expect(cache.pageKeys()).toHaveLength(0);
  });

  it("never stores errors, redirects, cookies or non-page responses", async () => {
    for (const response of [
      new Response("nope", { status: 404, headers: { "content-type": "text/html" } }),
      new Response("err", { status: 500, headers: { "content-type": "text/html" } }),
      new Response(null, { status: 307, headers: { location: "/x" } }),
      new Response("ok", { headers: { "content-type": "text/html", "set-cookie": "a=b" } }),
      new Response("{}", { headers: { "content-type": "application/json" } }),
    ]) {
      const { serve, origin, cache } = setup();
      origin.mockResolvedValue(response);
      await serve("/alice");
      expect(cache.pageKeys()).toHaveLength(0);
    }
  });

  it("never answers another host from the apex's entry (www must still redirect)", async () => {
    const { serve, origin } = setup();
    await serve("/alice"); // cached for tinymind.me
    origin.mockResolvedValueOnce(new Response(null, { status: 308, headers: { location: "https://tinymind.me/alice" } }));
    const www = await serve("/alice", {}, "v1", "www.tinymind.me");
    expect(www.response.status).toBe(308);
    expect((await serve("/alice")).status).toBe("HIT");
  });

  it("serves the home page shell from cache without touching generations", async () => {
    const { serve, cache } = setup();
    await serve("/");
    expect((await serve("/")).status).toBe("HIT");
    expect([...cache.entries.keys()].some((k) => k.includes("/generation/"))).toBe(false);
  });

  it("falls straight through to the app when no cache is available", async () => {
    const origin = vi.fn(async () => new Response("ok", { headers: { "content-type": "text/html" } }));
    const response = await serveWithEdgeCache(new Request("https://tinymind.me/alice"), { waitUntil() {} }, origin, {
      version: "v1",
    });
    expect(await response.text()).toBe("ok");
    expect(response.headers.get(STATUS_HEADER)).toBeNull();
  });
});
