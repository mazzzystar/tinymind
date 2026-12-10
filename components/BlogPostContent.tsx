"use client";

import React, { memo } from "react";
import { useLocale } from "next-intl";
import { MarkdownRenderer } from "@/components/shared/MarkdownRenderer";
import { ArticleView } from "@/components/shared/ArticleView";
import { formatPostDate } from "@/lib/dates";

interface BlogPostContentProps {
  title: string;
  date: string;
  content: string;
  headerContent?: React.ReactNode;
}

function BlogPostContentComponent({ title, date, content, headerContent }: BlogPostContentProps) {
  const locale = useLocale();
  return (
    <ArticleView
      title={title}
      meta={<time dateTime={date}>{formatPostDate(date, locale)}</time>}
      actions={headerContent}
    >
      <MarkdownRenderer content={content} />
    </ArticleView>
  );
}

export const BlogPostContent = memo(BlogPostContentComponent);
