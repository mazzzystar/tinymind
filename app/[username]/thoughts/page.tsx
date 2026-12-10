import { Metadata } from "next";
import { profileUrl } from "@/lib/seo";
import PublicThoughtsList from "@/components/PublicThoughtsList";
import { getPublicThoughts, isPublicProfileNotFound } from "@/lib/publicData";
import { notFound } from "next/navigation";

// Add this to disable static page generation
export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const canonicalUrl = profileUrl(username, "/thoughts");
  // A page with nothing on it should not be indexed; its links still count.
  const empty = await getPublicThoughts(username).then((thoughts) => thoughts.length === 0, () => false);

  return {
    title: `${username}'s Thoughts - TinyMind`,
    description: `Explore quick thoughts and ideas by ${username} on TinyMind. Short-form content synced with GitHub.`,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${username}'s Thoughts`,
      description: `Explore quick thoughts and ideas by ${username} on TinyMind.`,
      url: canonicalUrl,
      siteName: "TinyMind",
      type: "website",
    },
    twitter: {
      card: "summary",
      title: `${username}'s Thoughts`,
      description: `Explore quick thoughts and ideas by ${username} on TinyMind.`,
    },
    robots: empty ? { index: false, follow: true } : {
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

export default async function PublicThoughtsPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  let thoughts;
  try {
    thoughts = await getPublicThoughts(username);
  } catch (error) {
    if (isPublicProfileNotFound(error)) notFound();
    console.error("Error fetching public thoughts:", error);
    throw error;
  }

  return (
    <div className="mx-auto max-w-[620px] px-5 pb-16 pt-10">
      <PublicThoughtsList thoughts={thoughts} />
    </div>
  );
}
