import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { getAboutPage } from "@/lib/githubApi";
import Link from "next/link";
import GitHubSignInButton from "@/components/GitHubSignInButton";
import { FiEdit } from "react-icons/fi";
import { ARTICLE_ACTION_CLASS, ArticleView } from "@/components/shared/ArticleView";
import { PRIMARY_BUTTON } from "@/components/shared/readingStyles";
import { getTranslations } from "next-intl/server";
import { ServerMarkdownRenderer } from "@/components/shared/ServerMarkdownRenderer";

export const revalidate = 60;

export default async function AboutPage() {
  const session = await getServerSession(authOptions);
  const t = await getTranslations("HomePage");

  if (!session || !session.accessToken) {
    return <GitHubSignInButton />;
  }

  let aboutPage;
  let loadError: unknown;
  try {
    aboutPage = await getAboutPage(session.accessToken);
  } catch (error) {
    console.error("Error fetching about page:", error);
    loadError = error;
  }

  if (loadError) {
    return (
      <p className="mx-auto mt-16 max-w-[660px] px-5 text-center text-ink-soft">
        The about page is temporarily unavailable. Please try again shortly.
      </p>
    );
  }

  return (
    <ArticleView
      title={t("about")}
      actions={
        <Link href="/editor?type=about" className={ARTICLE_ACTION_CLASS}>
          <FiEdit className="h-3.5 w-3.5" aria-hidden />
          {t("edit")}
        </Link>
      }
    >
      {aboutPage ? (
        <ServerMarkdownRenderer content={aboutPage.content} />
      ) : (
        <div className="not-prose flex flex-col items-start gap-5 font-sans">
          <p className="font-serif text-[17.5px] text-ink-soft">You haven&apos;t created an about page yet.</p>
          <Link href="/editor?type=about" className={PRIMARY_BUTTON}>
            {t("createAboutPage") || "Create About Page"}
          </Link>
        </div>
      )}
    </ArticleView>
  );
}
