import { getLocale } from "next-intl/server";
import { ServerMarkdownRenderer } from "@/components/shared/ServerMarkdownRenderer";
import { ArticleView } from "@/components/shared/ArticleView";
import { formatPostDate } from "@/lib/dates";

export async function PublicBlogPostContent({
  title,
  date,
  content,
  lang,
}: {
  title: string;
  date: string;
  content: string;
  /** Language of the writing, which can differ from the interface's. */
  lang?: string;
}) {
  const locale = await getLocale();
  return (
    <ArticleView title={title} lang={lang} meta={<time dateTime={date}>{formatPostDate(date, locale)}</time>}>
      <ServerMarkdownRenderer content={content} />
    </ArticleView>
  );
}
