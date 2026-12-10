import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicBlogPostContent } from "@/components/PublicBlogPostContent";
import { decodeRouteSegment } from "@/lib/content";
import { demoPosts, getDemoPost } from "@/lib/demo";

export function generateStaticParams() {
  return demoPosts.map((post) => ({ id: post.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const post = getDemoPost(decodeRouteSegment(id));
  return post ? { title: `${post.title} — TinyMind demo` } : { title: "Not Found" };
}

export default async function DemoBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = getDemoPost(decodeRouteSegment(id));
  if (!post) notFound();
  return <PublicBlogPostContent title={post.title} date={post.date} content={post.content} />;
}
