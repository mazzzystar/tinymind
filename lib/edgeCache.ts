/**
 * Edge cache for public pages, in front of the whole Next.js app.
 *
 * Why: every page reads Accept-Language for the UI locale, so Next renders all
 * of them dynamically and sends `private, no-store`. Each view used to cost a
 * Worker render plus GitHub API round trips (0.3-2 s from Asia). But the HTML
 * of a public page depends only on URL, locale and content — the signed-in
 * state is fetched by the browser — so it can be served from Cloudflare's
 * cache, keyed by exactly those things.
 *
 * Semantics (stale-while-revalidate):
 *   - younger than FRESH_MS        -> served from cache
 *   - younger than MAX_STALE_MS    -> served from cache, refreshed in the background
 *   - older, or not cached         -> rendered, then cached
 * Writes made through TinyMind bump a per-owner generation that is part of the
 * key, so that owner's pages miss immediately in the writer's data centre.
 * Elsewhere, and for edits made outside TinyMind (git, the CLI), a changed page
 * is served stale at most once per data centre before being refreshed.
 *
 * Requests carrying a session cookie bypass the cache entirely, so an author
 * always sees their own latest content.
 *
 * Only Workers' Cache API is used; nothing here runs under `next dev`.
 */
import { resolveLocale } from './locale';

export const FRESH_MS = 60 * 1000;
export const MAX_STALE_MS = 24 * 60 * 60 * 1000;

/** Cache API keys must be URLs on our own zone. */
const KEY_ORIGIN = 'https://tinymind.me';
const STORED_AT = 'x-tinymind-stored-at';
const ORIGINAL_CACHE_CONTROL = 'x-tinymind-cache-control';
const ORIGINAL_VARY = 'x-tinymind-vary';
export const STATUS_HEADER = 'x-tinymind-cache';

/** Top-level routes of the app itself, which share the /:username shape. */
const APP_ROUTES = new Set(['api', 'editor', 'blog', 'thoughts', 'about', 'login', 'unavailable', 'home']);
// GitHub usernames: alphanumerics and single hyphens, at most 39 characters.
const USERNAME = '[A-Za-z0-9][A-Za-z0-9-]{0,38}';
const PUBLIC_PAGE = new RegExp(`^/(${USERNAME})(?:/blog|/thoughts|/about|/blog/[^/]+)?$`);

/** Headers Next.js varies a page response on (it lists them in `Vary`). */
const VARY_HEADERS = ['rsc', 'next-router-state-tree', 'next-router-prefetch', 'next-router-segment-prefetch', 'next-url'];

/**
 * Which pages may be cached, and whose content they show. Anything else —
 * the signed-in dashboard routes, the API, the editor — is never cached:
 * those read the session on the server.
 */
export function cacheablePage(pathname: string): { owner: string | null } | null {
  if (pathname === '/') return { owner: null }; // a client-rendered shell
  const match = PUBLIC_PAGE.exec(pathname);
  if (!match || APP_ROUTES.has(match[1].toLowerCase())) return null;
  return { owner: match[1].toLowerCase() };
}

function hasSession(request: Request): boolean {
  // next-auth.session-token, __Secure-next-auth.session-token, and their
  // chunked .0/.1 forms.
  return (request.headers.get('cookie') ?? '').includes('next-auth.session-token');
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function generationKey(owner: string): string {
  return `${KEY_ORIGIN}/__edge-cache/generation/${encodeURIComponent(owner)}`;
}

/**
 * The owner's current generation. A missing one (never set, or evicted) is
 * replaced by a new one rather than treated as "0": falling back to a fixed
 * value could resurrect pages cached before a write.
 */
async function currentGeneration(cache: Cache, owner: string, now: number): Promise<string> {
  const stored = await cache.match(generationKey(owner));
  if (stored) return stored.text();
  return setGeneration(cache, owner, now);
}

async function setGeneration(cache: Cache, owner: string, now: number): Promise<string> {
  const generation = now.toString(36);
  await cache.put(
    generationKey(owner),
    new Response(generation, {
      headers: { 'cache-control': `public, max-age=${Math.ceil((2 * MAX_STALE_MS) / 1000)}` },
    })
  );
  return generation;
}

/**
 * Make every cached page of `owner` miss in this data centre. Called after
 * any write through TinyMind (see invalidateOwner in lib/cache.ts).
 */
export async function bumpOwnerGeneration(owner: string, cache?: Cache): Promise<void> {
  const target = cache ?? defaultCache();
  if (!target) return; // not running on Workers
  await setGeneration(target, owner.toLowerCase(), Date.now());
}

function defaultCache(): Cache | null {
  const storage = (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches;
  return storage?.default ?? null;
}

export async function cacheKey(request: Request, version: string, generation: string): Promise<string> {
  const url = new URL(request.url);
  const locale = resolveLocale(request.headers.get('accept-language'));
  const variant = await sha256Hex(
    VARY_HEADERS.map((name) => `${name}:${request.headers.get(name) ?? ''}`).join('\n')
  );
  return [
    `${KEY_ORIGIN}/__edge-cache`,
    encodeURIComponent(version),
    // Per host: www.tinymind.me must reach the middleware that redirects it
    // to the apex, not be answered with the apex's cached page.
    encodeURIComponent(url.host),
    locale,
    generation,
    variant.slice(0, 32),
  ].join('/') + url.pathname + url.search;
}

function isStorable(response: Response): boolean {
  if (response.status !== 200 || response.headers.has('set-cookie')) return false;
  const type = response.headers.get('content-type') ?? '';
  return type.startsWith('text/html') || type.startsWith('text/x-component');
}

/** The copy that goes into the cache: no cookies, with our bookkeeping headers. */
function forStorage(response: Response, now: number): Response {
  const headers = new Headers(response.headers);
  headers.delete('set-cookie');
  headers.set(STORED_AT, String(now));
  headers.set(ORIGINAL_CACHE_CONTROL, response.headers.get('cache-control') ?? '');
  headers.set(ORIGINAL_VARY, response.headers.get('vary') ?? '');
  headers.delete('vary');
  headers.set('cache-control', `public, max-age=${Math.ceil(MAX_STALE_MS / 1000)}`);
  return new Response(response.body, { status: response.status, headers });
}

/** Turn a cached copy back into what the app originally sent the browser. */
function fromStorage(cached: Response, status: string, ageMs: number): Response {
  const headers = new Headers(cached.headers);
  const cacheControl = headers.get(ORIGINAL_CACHE_CONTROL);
  const vary = headers.get(ORIGINAL_VARY);
  if (cacheControl) headers.set('cache-control', cacheControl);
  else headers.delete('cache-control');
  if (vary) headers.set('vary', vary);
  for (const name of [STORED_AT, ORIGINAL_CACHE_CONTROL, ORIGINAL_VARY, 'cf-cache-status', 'expires']) {
    headers.delete(name);
  }
  headers.set(STATUS_HEADER, status);
  headers.set('age', String(Math.floor(ageMs / 1000)));
  return new Response(cached.body, { status: cached.status, headers });
}

function withStatus(response: Response, status: string): Response {
  const headers = new Headers(response.headers);
  headers.set(STATUS_HEADER, status);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export interface EdgeCacheOptions {
  version: string;
  cache?: Cache;
  now?: () => number;
}

type Origin = (request: Request) => Promise<Response>;

// One background refresh per key per isolate, however many stale hits arrive.
const refreshing = new Map<string, Promise<void>>();

async function renderAndStore(key: string, request: Request, origin: Origin, cache: Cache, now: () => number) {
  // A detached request: the visitor's own request is finished, and its abort
  // signal may fire, by the time a background refresh runs.
  const response = await origin(new Request(request.url, { method: 'GET', headers: request.headers }));
  if (isStorable(response)) {
    await cache.put(key, forStorage(response, now()));
  } else {
    await response.body?.cancel();
  }
}

export async function serveWithEdgeCache(
  request: Request,
  ctx: { waitUntil(promise: Promise<unknown>): void },
  origin: Origin,
  options: EdgeCacheOptions
): Promise<Response> {
  const cache = options.cache ?? defaultCache();
  const now = options.now ?? Date.now;
  const page = cacheablePage(new URL(request.url).pathname);
  if (!cache || !page || request.method !== 'GET' || hasSession(request) || request.headers.has('authorization')) {
    return origin(request);
  }

  let key: string;
  try {
    const generation = page.owner ? await currentGeneration(cache, page.owner, now()) : 'site';
    key = await cacheKey(request, options.version, generation);
  } catch (error) {
    console.error('Edge cache unavailable, rendering directly:', error);
    return origin(request);
  }

  const cached = await cache.match(key).catch(() => undefined);
  if (cached) {
    const age = now() - Number(cached.headers.get(STORED_AT));
    if (age >= 0 && age < FRESH_MS) {
      return fromStorage(cached, 'HIT', age);
    }
    if (age >= 0 && age < MAX_STALE_MS) {
      if (!refreshing.has(key)) {
        const refresh = renderAndStore(key, request, origin, cache, now)
          .catch((error) => console.error('Edge cache refresh failed:', error))
          .finally(() => refreshing.delete(key));
        refreshing.set(key, refresh);
        ctx.waitUntil(refresh);
      }
      return fromStorage(cached, 'STALE', age);
    }
    await cached.body?.cancel();
  }

  const response = await origin(request);
  if (!isStorable(response)) return response;
  const [forVisitor, forCache] = [response, response.clone()];
  ctx.waitUntil(
    cache.put(key, forStorage(forCache, now())).catch((error) => console.error('Edge cache store failed:', error))
  );
  return withStatus(forVisitor, 'MISS');
}
