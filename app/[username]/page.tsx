import PublicBlogList from "@/components/PublicBlogList";
import { getPublicBlogPosts, isPublicProfileNotFound } from "@/lib/publicData";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  // A page with nothing on it should not be indexed; its links still count.
  const empty = await getPublicBlogPosts(username).then((posts) => posts.length === 0, () => false);
  return empty ? { robots: { index: false, follow: true } } : {};
}

// Increase cache duration and add error boundary
export const revalidate = 300; // 5 minutes

export default async function PublicHomePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  let blogPosts;
  try {
    blogPosts = await getPublicBlogPosts(username);
  } catch (error: unknown) {
    if (isPublicProfileNotFound(error)) notFound();
    console.error("Error fetching public data:", error);
    throw error;
  }

  return (
    <div className="mx-auto max-w-[660px] px-5">
      <div>
        <PublicBlogList posts={blogPosts} username={username} />
      </div>
    </div>
  );
}
