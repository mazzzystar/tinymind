import PublicBlogList from "@/components/PublicBlogList";
import { DEMO_OWNER, demoPosts } from "@/lib/demo";

// Like a real profile, the root of the demo is the blog index.
export default function DemoHomePage() {
  return (
    <div className="mx-auto max-w-[660px] px-5">
      <PublicBlogList posts={demoPosts} username={DEMO_OWNER} basePath="/demo" />
    </div>
  );
}
