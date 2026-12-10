"use client";

import { memo } from "react";
import { useRouter } from "next/navigation";
import type { BlogPost } from "@/lib/contentTypes";
import { useTranslations } from "next-intl";
import { BlogIndex } from "@/components/shared/BlogIndex";
import { PRIMARY_BUTTON } from "@/components/shared/readingStyles";

function BlogListComponent({ posts }: { posts: BlogPost[] }) {
  const router = useRouter();
  const t = useTranslations("HomePage");

  if (posts.length === 0) {
    return (
      <div className="mt-16 flex flex-col items-center gap-5">
        <p className="font-serif text-[17.5px] text-ink-soft">{t("noBlogPostsYet")}</p>
        <button type="button" onClick={() => router.push("/editor?type=blog")} className={PRIMARY_BUTTON}>
          {t("createBlogPost")}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[660px] px-5 pb-16 pt-10">
      <BlogIndex posts={posts} hrefFor={(post) => `/blog/${post.id.replace(".md", "")}`} />
    </div>
  );
}

export default memo(BlogListComponent);
