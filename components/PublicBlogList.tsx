"use client";

import { memo } from "react";
import type { BlogPost } from "@/lib/contentTypes";
import { BlogIndex } from "@/components/shared/BlogIndex";

function PublicBlogListComponent({
  posts,
  username,
  basePath = `/${username}`,
}: {
  posts: BlogPost[];
  username: string;
  /** Where this profile lives: `/${username}`, or `/demo`. */
  basePath?: string;
}) {
  if (posts.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="font-serif text-[17.5px] text-ink-soft">No blog posts yet.</p>
        <p className="mt-2 text-sm text-ink-faint">{username} hasn&apos;t published any blog posts.</p>
      </div>
    );
  }

  return (
    <div className="pb-16 pt-10">
      <BlogIndex posts={posts} hrefFor={(post) => `${basePath}/blog/${encodeURIComponent(post.id)}`} />
    </div>
  );
}

export default memo(PublicBlogListComponent);
