/**
 * Cloudflare Worker entry point (wrangler.jsonc `main`).
 *
 * Wraps the worker OpenNext generates so public pages can be answered from
 * the edge cache (lib/edgeCache.ts). On a cache hit the Next.js server is
 * never loaded: OpenNext imports it lazily, only for requests that reach it.
 *
 * Excluded from tsconfig: it imports the generated, multi-megabyte
 * .open-next/worker.js, which only exists after `opennextjs-cloudflare build`.
 */
import openNextWorker from "./.open-next/worker.js";
import { serveWithEdgeCache } from "./lib/edgeCache";

interface Env {
  /** wrangler.jsonc `version_metadata`: changes on every deploy. */
  CF_VERSION_METADATA?: { id: string };
}

interface Context {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const openNext = openNextWorker as {
  fetch(request: Request, env: Env, ctx: Context): Promise<Response>;
};

const worker = {
  fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    return serveWithEdgeCache(request, ctx, (req) => openNext.fetch(req, env, ctx), {
      // A new deploy ships new JS chunks, so HTML cached by the previous one
      // (which references the old chunk names) must not be served.
      version: env.CF_VERSION_METADATA?.id ?? "unversioned",
    });
  },
};

export default worker;

// The Durable Object classes OpenNext's worker exports. None are bound in
// wrangler.jsonc today; re-exported so binding one later just works.
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";
