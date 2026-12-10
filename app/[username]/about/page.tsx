import { Metadata } from "next";
import { ArticleView } from "@/components/shared/ArticleView";
import { getPublicAboutPage, isPublicProfileNotFound } from "@/lib/publicData";
import { notFound } from "next/navigation";
import { ServerMarkdownRenderer } from "@/components/shared/ServerMarkdownRenderer";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://tinymind.me";
  const canonicalUrl = `${baseUrl}/${username}/about`;

  return {
    title: `About ${username} - TinyMind`,
    description: `Learn more about ${username}. Personal information and background shared on TinyMind.`,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `About ${username}`,
      description: `Learn more about ${username} on TinyMind.`,
      url: canonicalUrl,
      siteName: "TinyMind",
      type: "profile",
    },
    twitter: {
      card: "summary",
      title: `About ${username}`,
      description: `Learn more about ${username} on TinyMind.`,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export default async function PublicAboutPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  let aboutPage;
  try {
    aboutPage = await getPublicAboutPage(username);
  } catch (error) {
    if (isPublicProfileNotFound(error)) notFound();
    console.error("Error fetching public about page:", error);
    throw error;
  }

  return (
    <ArticleView title={`About ${username}`}>
      {aboutPage ? (
        <ServerMarkdownRenderer content={aboutPage.content} />
      ) : (
        <p className="text-ink-soft">{username} hasn&apos;t written an about page yet.</p>
      )}
    </ArticleView>
  );
}
