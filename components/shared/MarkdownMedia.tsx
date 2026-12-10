import React from "react";
import { transformGithubImageUrl } from "@/lib/urlUtils";
import { mediaKindFromUrl } from "@/lib/media";

type MarkdownMediaProps = React.ImgHTMLAttributes<HTMLImageElement> & {
  // react-markdown passes the mdast/hast node along; it is not a DOM attribute.
  node?: unknown;
};

/**
 * iOS Safari shows a blank box for preload="metadata" videos until they play.
 * A start time in the media fragment makes it decode and show the first frame.
 */
function withFirstFrame(url: string): string {
  return url.includes("#") ? url : `${url}#t=0.1`;
}

/**
 * Renders Markdown image syntax. Uploads are written as ![name](url) whatever
 * their type, so a URL ending in a video or audio extension becomes a player.
 * Works in both server and client components (no hooks).
 */
export function MarkdownMedia(props: MarkdownMediaProps) {
  // `node` is pulled out only so it is not spread onto <img> as an attribute.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { node, src, alt, ...rest } = props;
  const url = transformGithubImageUrl(typeof src === "string" ? src : undefined);
  const kind = mediaKindFromUrl(url);

  if (url && kind === "video") {
    return (
      <video
        controls
        playsInline
        preload="metadata"
        src={withFirstFrame(url)}
        aria-label={alt || undefined}
        className="max-w-full max-h-[70vh] rounded-md ring-1 ring-ink/10"
      >
        <a href={url}>{alt || url}</a>
      </video>
    );
  }

  if (url && kind === "audio") {
    return (
      <audio
        controls
        preload="metadata"
        src={url}
        aria-label={alt || undefined}
        className="w-full max-w-md"
      >
        <a href={url}>{alt || url}</a>
      </audio>
    );
  }

  // Markdown authors control dimensions, so next/image cannot infer a stable
  // aspect ratio here. Native lazy loading avoids blocking LCP.
  return (
    <img
      {...rest}
      src={url}
      alt={alt || "image"}
      loading="lazy"
      decoding="async"
      className="rounded-md ring-1 ring-ink/10"
    />
  );
}
