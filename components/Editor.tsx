"use client";

import React from "react";
import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Info, Loader2 } from "lucide-react";
import { CgFilm, CgImage } from "react-icons/cg";
import { useTranslations } from "next-intl";
import type { Thought } from "@/lib/contentTypes";
import { useSession } from "next-auth/react";
import { useToast } from "@/components/ui/use-toast";
import { useDropzone } from "react-dropzone";
import { Tooltip } from "react-tooltip";
import { stripFrontmatter } from "@/lib/content";
import { PRIMARY_BUTTON, PROSE_ARTICLE, PROSE_THOUGHT } from "@/components/shared/readingStyles";
import {
  AUDIO_VIDEO_ACCEPT,
  classifyUpload,
  formatMegabytes,
  MAX_UPLOAD_BYTES,
  SERVER_IMAGE_MAX_BYTES,
  type MediaUploadTarget,
} from "@/lib/media";

const MarkdownRenderer = dynamic(
  () =>
    import("@/components/shared/MarkdownRenderer").then(
      (mod) => mod.MarkdownRenderer
    ),
  {
    loading: () => <div className="text-sm text-ink-faint">Loading preview...</div>,
  }
);

function readAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      resolve(dataUrl.slice(dataUrl.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.readAsDataURL(blob);
  });
}

// A multiple of 3 bytes, so each slice encodes to base64 with no padding and
// the slices concatenate into the base64 of the whole file.
const BASE64_SLICE_BYTES = 3 * 1024 * 1024;

/**
 * The GitHub contents API wants {"message", "content": <base64>} as JSON.
 * Built as a Blob from 3 MB slices: one string for a 100 MB file would be
 * 133 MB, copied again by JSON.stringify — enough to crash a phone's tab.
 */
async function contentsRequestBody(file: File, message: string): Promise<Blob> {
  const parts: BlobPart[] = [`{"message":${JSON.stringify(message)},"content":"`];
  for (let offset = 0; offset < file.size; offset += BASE64_SLICE_BYTES) {
    parts.push(await readAsBase64(file.slice(offset, offset + BASE64_SLICE_BYTES)));
  }
  parts.push('"}');
  return new Blob(parts, { type: "application/json" });
}

// A slow connection may take many minutes for 100 MB, so there is no overall
// timeout. What gives up is a connection that has stopped moving.
const UPLOAD_STALL_MS = 60 * 1000;
const COMMIT_WAIT_MS = 2 * 60 * 1000;

/**
 * XMLHttpRequest rather than fetch: only XHR reports upload progress.
 * Progress stops at 99% until the server answers, since a fully sent file
 * still has to be committed.
 */
function sendWithProgress(
  method: "POST" | "PUT",
  url: string,
  headers: Record<string, string>,
  body: Blob | FormData,
  onProgress: (fraction: number) => void
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const host = new URL(url, location.href).host;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const giveUpAfter = (ms: number, reason: string) => {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        xhr.abort();
        reject(new Error(`Upload to ${host} ${reason}`));
      }, ms);
    };

    xhr.open(method, url);
    for (const [name, value] of Object.entries(headers)) {
      xhr.setRequestHeader(name, value);
    }
    xhr.upload.onprogress = (event) => {
      giveUpAfter(UPLOAD_STALL_MS, "stalled");
      if (event.lengthComputable) onProgress(Math.min(event.loaded / event.total, 0.99));
    };
    xhr.upload.onload = () => giveUpAfter(COMMIT_WAIT_MS, "got no response");
    xhr.onload = () => {
      clearTimeout(watchdog);
      resolve({ status: xhr.status, body: xhr.responseText });
    };
    xhr.onerror = () => {
      clearTimeout(watchdog);
      reject(new Error(`Network error while uploading to ${host}`));
    };
    giveUpAfter(UPLOAD_STALL_MS, "never started");
    xhr.send(body);
  });
}

/**
 * Audio, video and large images skip our server: it hands back a path in the
 * user's repo and the browser commits the file there with the user's own
 * GitHub token. See prepareMediaUpload in lib/githubApi.ts for why.
 */
async function uploadDirectToGitHub(
  file: File,
  accessToken: string,
  onProgress: (fraction: number) => void
): Promise<string> {
  const prepared = await fetch("/api/github", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "prepareMediaUpload",
      name: file.name,
      type: file.type,
      size: file.size,
    }),
  });
  if (!prepared.ok) {
    throw new Error(`Upload was not accepted (${prepared.status})`);
  }
  const target = (await prepared.json()) as MediaUploadTarget;

  const encodedPath = target.path.split("/").map(encodeURIComponent).join("/");
  const response = await sendWithProgress(
    "PUT",
    `https://api.github.com/repos/${target.owner}/${target.repo}/contents/${encodedPath}`,
    {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    await contentsRequestBody(file, target.message),
    onProgress
  );
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`GitHub rejected the upload (${response.status}): ${response.body.slice(0, 200)}`);
  }

  const sha = (JSON.parse(response.body) as { commit?: { sha?: string } }).commit?.sha;
  if (!sha) {
    throw new Error("GitHub did not return a commit for the upload");
  }
  // Pinned to the commit for the same reason as images: branch URLs on
  // raw.githubusercontent.com are CDN-cached and 404 for a few minutes.
  return `https://raw.githubusercontent.com/${target.owner}/${target.repo}/${sha}/${target.path}`;
}

/** File names become alt text; brackets or line breaks would break the Markdown. */
function altText(name: string, fallback: string): string {
  return name.replace(/[[\]\r\n]+/g, " ").trim() || fallback;
}

/** Images up to SERVER_IMAGE_MAX_BYTES, through our server as before. */
async function uploadImageViaServer(
  file: File,
  onProgress: (fraction: number) => void
): Promise<string> {
  const formData = new FormData();
  formData.append("action", "uploadImage");
  formData.append("file", file);

  const response = await sendWithProgress("POST", "/api/github", {}, formData, onProgress);
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Failed to upload image (${response.status})`);
  }

  const data = JSON.parse(response.body) as { url?: string };
  if (!data.url) {
    throw new Error("Image upload did not return a URL");
  }
  return data.url;
}

export default function Editor({
  defaultType = "thought",
}: {
  defaultType?: "thought" | "blog" | "about";
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [content, setContent] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState(
    (searchParams.get("type") as "thought" | "blog" | "about") || defaultType
  );
  const [isPreview, setIsPreview] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  // 0..1 while a file is being sent; null before the first progress event.
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isContentLoading, setIsContentLoading] = useState(false);
  const t = useTranslations("HomePage");
  const { data: session } = useSession();
  const [editingThoughtId, setEditingThoughtId] = useState<string | null>(null);
  const { toast } = useToast();
  // A ref, not state: it only matters at the moment an upload is inserted.
  const cursorRef = useRef<number | null>(null);

  const fetchThought = useCallback(
    async (id: string) => {
      if (!session?.accessToken) return;
      try {
        const response = await fetch("/api/github?action=getThoughts");
        if (!response.ok) {
          throw new Error("Failed to fetch thoughts");
        }
        const thoughts = (await response.json()) as Thought[];
        const thought = thoughts.find((t) => t.id === id);
        if (thought) {
          setContent(thought.content);
          setEditingThoughtId(id);
        }
      } catch (error) {
        console.error("Error fetching thought:", error);
      }
    },
    [session?.accessToken]
  );

  const fetchBlogPost = useCallback(
    async (id: string) => {
      if (!session?.accessToken) return;
      try {
        const response = await fetch(
          `/api/github?action=getBlogPost&id=${encodeURIComponent(id)}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch blog post");
        }
        const blogPost = await response.json();
        setTitle(blogPost.title);
        setContent(stripFrontmatter(blogPost.content));
        setEditingThoughtId(id);
      } catch (error) {
        console.error("Error fetching blog post:", error);
      }
    },
    [session?.accessToken]
  );

  const fetchAboutPage = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      setIsContentLoading(true);
      const response = await fetch(`/api/github?action=getAboutPage`);
      if (!response.ok) {
        throw new Error("Failed to fetch about page");
      }
      const aboutPage = await response.json();
      if (aboutPage) {
        setContent(aboutPage.content);
      }
    } catch (error) {
      console.error("Error fetching about page:", error);
    } finally {
      setIsContentLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("type", type);
    router.push(`/editor?${params.toString()}`);

    const id = searchParams.get("id");

    if (id) {
      if (type === "blog") {
        fetchBlogPost(id);
      } else if (type === "thought") {
        fetchThought(id);
      }
    } else if (type === "about") {
      fetchAboutPage();
    }
  }, [type, router, searchParams, fetchThought, fetchBlogPost, fetchAboutPage]);

  const handleTypeChange = (value: "blog" | "thought" | "about") => {
    setType(value);
    setTitle("");
    setContent("");
    if (value === "blog") {
      setEditingThoughtId(null);
    } else if (value === "about") {
      setEditingThoughtId(null);
      fetchAboutPage();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setIsSuccess(false);
    try {
      let action: string;

      if (type === "blog") {
        action = editingThoughtId ? "updateBlogPost" : "createBlogPost";
      } else if (type === "thought") {
        action = editingThoughtId ? "updateThought" : "createThought";
      } else {
        // For about page
        const aboutPageResponse = await fetch(
          `/api/github?action=getAboutPage`
        );
        const aboutPageExists =
          aboutPageResponse.ok && (await aboutPageResponse.json());
        action = aboutPageExists ? "updateAboutPage" : "createAboutPage";
      }

      const response = await fetch("/api/github", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
          id: editingThoughtId,
          title,
          content,
        }),
      });

      if (!response.ok) {
        throw new Error(t("failedPublish"));
      }

      const responseData = await response.json();

      setIsSuccess(true);
      toast({
        title: t("success"),
        description:
          type === "about"
            ? t("aboutPageUpdated")
            : editingThoughtId
            ? `${type === "blog" ? t("blogPostUpdated") : t("thoughtUpdated")}`
            : `${type === "blog" ? t("blogPostCreated") : t("thoughtCreated")}`,
        duration: 3000,
      });

      setTimeout(() => {
        if (type === "blog") {
          if (responseData.newId) {
            router.push(`/blog/${responseData.newId}`);
          } else {
            router.push("/blog");
          }
        } else if (type === "about") {
          router.push("/about");
        } else {
          router.push("/thoughts");
        }
      }, 2000);
    } catch (error) {
      console.error("Error publishing:", error);
      toast({
        title: t("error"),
        description: t("failedPublish"),
        variant: "destructive",
        duration: 3000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Insert at the caret and move the caret past the insertion, so several
   * files dropped at once land in order instead of overwriting each other.
   */
  const insertAtCursor = useCallback((snippet: string) => {
    const at = cursorRef.current;
    setContent((prev) => {
      if (at === null || at > prev.length) {
        return prev ? `${prev}\n\n${snippet}` : snippet;
      }
      return prev.slice(0, at) + snippet + prev.slice(at);
    });
    if (at !== null) cursorRef.current = at + snippet.length;
  }, []);

  /** One path for the buttons, drag-and-drop and paste. */
  const uploadFiles = useCallback(
    async (files: File[]) => {
      const accessToken = session?.accessToken;
      if (!accessToken) {
        toast({
          title: t("error"),
          description: t("notAuthenticated"),
          variant: "destructive",
          duration: 3000,
        });
        return;
      }

      for (const file of files) {
        const media = classifyUpload(file.type, file.name);
        if (!media) {
          toast({
            title: t("error"),
            description: t("unsupportedFileType", { name: file.name }),
            variant: "destructive",
            duration: 5000,
          });
          continue;
        }
        if (file.size > MAX_UPLOAD_BYTES[media.kind]) {
          toast({
            title: t("error"),
            description: t("fileTooLarge", {
              name: file.name,
              max: formatMegabytes(MAX_UPLOAD_BYTES[media.kind]),
            }),
            variant: "destructive",
            duration: 5000,
          });
          continue;
        }

        const isImage = media.kind === "image";
        setIsUploading(true);
        setUploadProgress(null);
        try {
          const url =
            isImage && file.size <= SERVER_IMAGE_MAX_BYTES
              ? await uploadImageViaServer(file, setUploadProgress)
              : await uploadDirectToGitHub(file, accessToken, setUploadProgress);
          insertAtCursor(`![${altText(file.name, isImage ? "image" : media.kind)}](${url})`);
          toast({
            title: t("success"),
            description: isImage ? t("imageUploaded") : t("mediaUploaded"),
            duration: 3000,
          });
        } catch (error) {
          console.error(`Error uploading ${media.kind}:`, error);
          toast({
            title: t("error"),
            description: isImage ? t("imageUploadFailed") : t("mediaUploadFailed"),
            variant: "destructive",
            duration: 3000,
          });
        } finally {
          setIsUploading(false);
          setUploadProgress(null);
        }
      }
    },
    [session?.accessToken, insertAtCursor, toast, t]
  );

  const onDrop = useCallback(
    (files: File[]) => {
      void uploadFiles(files);
    },
    [uploadFiles]
  );

  // No `accept` filter: uploadFiles validates every file and says why it
  // rejected one, where a filter would drop it silently.
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true,
  });

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const files = Array.from(e.clipboardData.items)
        .filter((item) => item.kind === "file")
        .map((item) => item.getAsFile())
        .filter((file): file is File => file !== null);
      if (files.length === 0) return; // ordinary text paste
      e.preventDefault();
      void uploadFiles(files);
    },
    [uploadFiles]
  );

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    // Reset so choosing the same file again still fires a change event.
    e.target.value = "";
    void uploadFiles(files);
  };

  const busy = isLoading || isUploading;
  const typeOptions: { value: "blog" | "thought" | "about"; label: string }[] = [
    { value: "blog", label: t("blog") },
    { value: "thought", label: t("thoughts") },
    { value: "about", label: t("about") },
  ];
  const iconButton =
    "flex cursor-pointer rounded-md p-1.5 text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink";

  // The page is a sheet of paper: the text sits directly on it, with the type
  // switch above and a quiet toolbar below. No card, no field borders.
  return (
    <div className="relative mx-auto max-w-[660px] px-5 pb-16 pt-10">
      {busy && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 bg-paper/80">
          <Loader2 className="h-6 w-6 animate-spin text-ink-faint" />
          {uploadProgress !== null && (
            <span className="font-sans text-[13px] tabular-nums text-ink-soft">
              {Math.round(uploadProgress * 100)}%
            </span>
          )}
        </div>
      )}
      {isContentLoading && type === "about" ? (
        <div className="flex h-64 items-center justify-center gap-2 text-ink-faint">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm">{t("loadingContent") || "Loading content..."}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col">
          <div role="radiogroup" className="mb-7 flex gap-6 font-sans text-[13.5px]">
            {typeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={type === option.value}
                onClick={() => handleTypeChange(option.value)}
                disabled={busy}
                className={`pb-0.5 transition-colors ${
                  type === option.value
                    ? "text-ink shadow-[inset_0_-1px_0_rgb(var(--tm-ink))]"
                    : "text-ink-faint hover:text-ink-soft"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {type === "blog" && (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("enterTitle")}
              required
              disabled={busy}
              className="mb-5 w-full border-0 bg-transparent p-0 font-serif text-[30px] leading-tight tracking-[-0.01em] text-ink outline-none placeholder:text-ink-faint/70"
            />
          )}

          <div className="relative" {...getRootProps()}>
            <input {...getInputProps()} />
            {isPreview ? (
              <div className={`${type === "thought" ? PROSE_THOUGHT : PROSE_ARTICLE} min-h-[340px]`}>
                <MarkdownRenderer content={content} />
              </div>
            ) : (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onSelect={(e) => {
                  cursorRef.current = e.currentTarget.selectionStart;
                }}
                onPaste={handlePaste}
                placeholder={
                  type === "about"
                    ? t("writeAboutPageContent") || "Write about yourself in Markdown..."
                    : t("writeContent")
                }
                required
                disabled={busy}
                className="block min-h-[340px] w-full resize-y border-0 bg-transparent p-0 font-serif text-[19px] leading-[1.8] text-ink caret-ink outline-none placeholder:text-ink-faint/80"
              />
            )}
            {isDragActive && (
              <div className="absolute -inset-3 flex items-center justify-center rounded-xl border border-dashed border-rule-strong bg-paper/90">
                <p className="font-serif text-lg text-ink">{t("dropMediaHere")}</p>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center gap-1 border-t border-rule pt-3 font-sans">
            <button
              type="button"
              onClick={() => setIsPreview((value) => !value)}
              aria-pressed={isPreview}
              disabled={busy}
              className="rounded-md px-2 py-1 text-[13.5px] text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink"
            >
              {isPreview ? t("write") : t("preview")}
            </button>
            <label htmlFor="image-upload" className={iconButton} title={t("uploadImage")}>
              <CgImage className="h-[18px] w-[18px]" aria-hidden />
              <span className="sr-only">{t("uploadImage")}</span>
              <input
                id="image-upload"
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleFileInput}
                disabled={busy}
              />
            </label>
            <label htmlFor="media-upload" className={iconButton} title={t("uploadAudioVideo")}>
              <CgFilm className="h-[18px] w-[18px]" aria-hidden />
              <span className="sr-only">{t("uploadAudioVideo")}</span>
              <input
                id="media-upload"
                type="file"
                accept={AUDIO_VIDEO_ACCEPT}
                multiple
                className="hidden"
                onChange={handleFileInput}
                disabled={busy}
              />
            </label>
            <span className="ml-auto flex items-center gap-1 text-[12.5px] text-ink-faint">
              {t("publicContentWarning")}
              <Info
                className="h-3.5 w-3.5 cursor-pointer"
                strokeWidth={1.75}
                data-tooltip-id="public-content-tooltip"
                aria-label={t("publicContentTooltip")}
              />
              <Tooltip id="public-content-tooltip" place="top">
                {t("publicContentTooltip")}
              </Tooltip>
            </span>
          </div>

          <div className="mt-6 flex items-center justify-end gap-4 font-sans">
            {isSuccess && (
              <span className="text-[12.5px] text-ink-faint">
                {type === "about"
                  ? t("aboutPageSuccessMessage") || "About page published successfully"
                  : t("successPublished")}
              </span>
            )}
            <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("publishing")}
                </>
              ) : (
                t("publish")
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
