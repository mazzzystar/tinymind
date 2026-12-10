import demo from "@/content/demo/demo.json";
import type { AboutPage, BlogPost, Thought } from "./contentTypes";

export { DEMO_BASE, DEMO_OWNER } from "./demoProfile";

/**
 * The curated profile at /demo, for people deciding whether to try TinyMind.
 * It renders with exactly the components a real profile uses, from content
 * bundled at build time (content/demo/demo.json) rather than a GitHub repo,
 * so it is always tidy and never depends on anyone's live data.
 */
export const demoThoughts: Thought[] = demo.thoughts;
export const demoPosts: BlogPost[] = demo.posts;
export const demoAbout: AboutPage = { content: demo.about };

export function getDemoPost(id: string): BlogPost | undefined {
  return demoPosts.find((post) => post.id === id);
}
