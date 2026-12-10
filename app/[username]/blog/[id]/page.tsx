import { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicBlogPostContent } from "@/components/PublicBlogPostContent";
import { getPublicBlogPosts, isPublicProfileNotFound } from "@/lib/publicData";
import { decodeRouteSegment, stripFrontmatter } from "@/lib/content";
import { mediaKindFromUrl } from "@/lib/media";
import type { BlogPost } from "@/lib/contentTypes";
import {
  SITE_URL,
  blogPostingJsonLd,
  detectContentLang,
  excerpt,
  jsonLdString,
  markdownToPlainText,
  postUrl,
} from "@/lib/seo";

async function findPost(username: string, id: string): Promise<BlogPost | undefined> {
  const posts = await getPublicBlogPosts(username);
  return posts.find((p) => p.id === decodeRouteSegment(id));
}

/** Everything crawlers read about a post, derived once for both metadata and page. */
function describe(username: string, post: BlogPost) {
  const body = stripFrontmatter(post.content);
  // ![](...) also embeds audio and video, which cannot be an og:image.
  const firstImage = Array.from(body.matchAll(/!\[.*?\]\((.*?)\)/g), (match) => match[1]).find(
    (src) => mediaKindFromUrl(src) === "image"
  );
  const image = firstImage ?? "/icon.jpg";
  const plain = markdownToPlainText(body);
  return {
    body,
    description: excerpt(plain, 160),
    image: image.startsWith("/") ? `${SITE_URL}${image}` : image,
    lang: detectContentLang(`${post.title} ${plain}`),
    canonical: post.canonical ?? postUrl(username, post.id),
  };
}

export default async function PublicBlogPost({
  params,
}: {
  params: Promise<{ username: string; id: string }>;
}) {
  const { username, id } = await params;
  let post: BlogPost | undefined;
  try {
    post = await findPost(username, id);
  } catch (error) {
    if (isPublicProfileNotFound(error)) notFound();
    throw error;
  }
  if (!post) notFound();

  const meta = describe(username, post);
  const jsonLd = blogPostingJsonLd({
    username,
    postId: post.id,
    title: post.title,
    description: meta.description,
    date: post.date,
    image: meta.image,
    lang: meta.lang,
    canonical: post.canonical,
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <PublicBlogPostContent title={post.title} date={post.date} content={meta.body} lang={meta.lang} />
    </>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string; id: string }>;
}): Promise<Metadata> {
  const { username, id } = await params;

  try {
    const post = await findPost(username, id);
    if (!post) {
      return { title: "Blog Post Not Found", robots: { index: false, follow: false } };
    }

    const { description, image, canonical } = describe(username, post);
    return {
      title: post.title,
      description,
      openGraph: {
        title: post.title,
        description,
        type: "article",
        url: canonical,
        publishedTime: post.date,
        authors: [username],
        images: [{ url: image, width: 1200, height: 630, alt: post.title }],
      },
      // No twitter:creator: a GitHub login is not an X handle.
      twitter: { card: "summary_large_image", title: post.title, description, images: [image] },
      // A post copied from the author's own site points search engines there.
      alternates: { canonical },
    };
  } catch (error) {
    if (isPublicProfileNotFound(error)) {
      return { title: "Blog Post Not Found", robots: { index: false, follow: false } };
    }
    console.error("Error generating metadata:", error);
    return { title: "Blog Post Temporarily Unavailable", robots: { index: false, follow: false } };
  }
}
