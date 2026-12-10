/**
 * Where the demo lives and whose writing it shows. Kept apart from lib/demo.ts
 * so client components (the header) can use these without bundling the demo
 * content itself.
 */
export const DEMO_BASE = "/demo";
export const DEMO_OWNER = "mazzzystar";

export function isDemoPath(pathname: string): boolean {
  return pathname === DEMO_BASE || pathname.startsWith(`${DEMO_BASE}/`);
}
