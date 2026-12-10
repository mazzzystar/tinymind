/**
 * What the editor can upload, and how an uploaded URL should be rendered.
 * Shared by the browser (to reject files before uploading), the API route (to
 * enforce the same rules) and the Markdown renderers.
 */

export type MediaKind = "image" | "video" | "audio";

const MB = 1024 * 1024;

/**
 * GitHub's own ceiling: the contents API takes files up to 100 MB, and git
 * rejects anything larger. Uploads this size go from the browser straight to
 * GitHub (see prepareMediaUpload in lib/githubApi.ts).
 */
export const MAX_UPLOAD_BYTES: Record<MediaKind, number> = {
  image: 100 * MB,
  video: 100 * MB,
  audio: 100 * MB,
};

/**
 * Images up to this size still go through our server, as they always have
 * (the Chrome extension relies on that endpoint). Larger ones take the direct
 * path: the server caps request bodies here.
 */
export const SERVER_IMAGE_MAX_BYTES = 10 * MB;

const IMAGE_TYPES: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/avif": ".avif",
  "image/svg+xml": ".svg",
  "image/bmp": ".bmp",
  "image/heic": ".heic",
};

const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm",
  "video/ogg": ".ogv",
  "video/x-m4v": ".m4v",
};

const AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/m4a": ".m4a",
  "audio/aac": ".aac",
  "audio/x-aac": ".aac",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/wave": ".wav",
  "audio/vnd.wave": ".wav",
  "audio/ogg": ".ogg",
  "audio/opus": ".opus",
  // .weba rather than .webm, so the renderer can tell it from a video.
  "audio/webm": ".weba",
  "audio/flac": ".flac",
  "audio/x-flac": ".flac",
};

const IMAGE_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".svg", ".bmp", ".heic",
]);
const VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".webm", ".ogv", ".m4v"]);
const AUDIO_EXTENSIONS = new Set([
  ".mp3", ".m4a", ".aac", ".wav", ".ogg", ".oga", ".opus", ".weba", ".flac",
]);

/** For the file picker. Extensions cover files the OS reports no type for. */
export const AUDIO_VIDEO_ACCEPT = [
  "audio/*",
  "video/*",
  ...VIDEO_EXTENSIONS,
  ...AUDIO_EXTENSIONS,
].join(",");

/** Where the browser should PUT a file it uploads itself, from prepareMediaUpload. */
export interface MediaUploadTarget {
  owner: string;
  repo: string;
  path: string;
  message: string;
}

/** Repository folder per kind, e.g. assets/videos/2026-12-10/<id>.mp4 */
export const MEDIA_DIRECTORIES: Record<MediaKind, string> = {
  image: "images",
  video: "videos",
  audio: "audio",
};

function extensionOf(name: string): string {
  const match = /\.([a-z0-9]{1,8})$/i.exec(name);
  return match ? `.${match[1].toLowerCase()}` : "";
}

/**
 * Decide what an upload is and which extension to store it under.
 *
 * The MIME type wins; the file name is only a fallback for files the browser
 * reports no (or a generic) type for, which happens with .opus, .flac and
 * some .m4a files. The extension always comes from an allowlist because it
 * ends up in a repository path. Returns null for anything a browser cannot
 * play, such as .mkv or .avi.
 */
export function classifyUpload(
  type: string,
  name: string
): { kind: MediaKind; extension: string } | null {
  const mime = type.split(";")[0].trim().toLowerCase();

  if (VIDEO_TYPES[mime]) return { kind: "video", extension: VIDEO_TYPES[mime] };
  if (AUDIO_TYPES[mime]) return { kind: "audio", extension: AUDIO_TYPES[mime] };

  const fromName = extensionOf(name);
  if (mime.startsWith("image/")) {
    // Same behaviour image uploads have always had.
    const extension =
      IMAGE_TYPES[mime] ?? (/^\.[a-z0-9]{1,8}$/.test(fromName) ? fromName : ".png");
    return { kind: "image", extension };
  }

  if (mime === "" || mime === "application/octet-stream") {
    if (VIDEO_EXTENSIONS.has(fromName)) return { kind: "video", extension: fromName };
    if (AUDIO_EXTENSIONS.has(fromName)) return { kind: "audio", extension: fromName };
    if (IMAGE_EXTENSIONS.has(fromName)) return { kind: "image", extension: fromName };
  }

  return null;
}

/**
 * How to render a Markdown image whose source is `src`: uploads are written
 * as ![name](url), so the URL's extension decides between <img>, <video> and
 * <audio>. Ambiguous containers follow their usual use: .webm is video,
 * .ogg is audio.
 */
export function mediaKindFromUrl(src: string | undefined): MediaKind {
  if (!src) return "image";
  const extension = extensionOf(src.split(/[?#]/)[0]);
  if (VIDEO_EXTENSIONS.has(extension)) return "video";
  if (AUDIO_EXTENSIONS.has(extension)) return "audio";
  return "image";
}

export function formatMegabytes(bytes: number): string {
  return `${Math.round(bytes / MB)} MB`;
}
