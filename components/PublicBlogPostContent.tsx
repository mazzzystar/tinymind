import { getLocale } from "next-intl/server";
import { ServerMarkdownRenderer } from "@/components/shared/ServerMarkdownRenderer";
import { ArticleView } from "@/components/shared/ArticleView";
import { formatPostDate } from "@/lib/dates";

export async function PublicBlogPostContent({
  title,
  date,
  content,
}: {
  title: string;
  date: string;
  content: string;
}) {
  const locale = await getLocale();
  return (
    <ArticleView title={title} meta={<time dateTime={date}>{formatPostDate(date, locale)}</time>}>
      <ServerMarkdownRenderer content={content} />
    </ArticleView>
  );
}
