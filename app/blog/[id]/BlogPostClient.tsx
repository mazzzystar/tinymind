"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { BlogPostContent } from "@/components/BlogPostContent";
import { ARTICLE_ACTION_CLASS } from "@/components/shared/ArticleView";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { AiOutlineLoading3Quarters } from "react-icons/ai";
import { FiEdit, FiTrash2 } from "react-icons/fi";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import type { BlogPost } from "@/lib/contentTypes";
import GitHubSignInButton from "@/components/GitHubSignInButton";
import { stripFrontmatter } from "@/lib/content";

export default function BlogPostClient({ id }: { id: string }) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loadError, setLoadError] = useState(false);
  const { data: session, status } = useSession();
  const t = useTranslations("HomePage");

  useEffect(() => {
    const fetchPost = async () => {
      if (!session || !session.accessToken) {
        return;
      }

      try {
        // Use the encoded ID directly from the params
        // Decode the ID before sending it to the API
        const response = await fetch(
          `/api/github?action=getBlogPost&id=${encodeURIComponent(id)}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch blog post");
        }
        const fetchedPost = await response.json();
        setPost(fetchedPost);
      } catch (error) {
        console.error("Error fetching blog post:", error);
        setLoadError(true);
        toast({
          title: t("error"),
          description: "Failed to fetch blog post",
          variant: "destructive",
        });
      }
    };
    fetchPost();
  }, [id, router, session, status, toast, t]);

  const handleDeleteBlogPost = async () => {
    if (!session?.accessToken) {
      console.error("No access token available");
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch("/api/github", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "deleteBlogPost",
          id,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to delete blog post");
      }

      toast({
        title: t("success"),
        description: t("blogPostDeleted"),
        duration: 3000,
      });

      setTimeout(() => {
        router.push("/blog");
      }, 500);
    } catch (error) {
      console.error("Error deleting blog post:", error);
      toast({
        title: t("error"),
        description: t("blogPostDeleteFailed"),
        variant: "destructive",
        duration: 3000,
      });
    } finally {
      setIsDeleting(false);
      setIsDeleteDialogOpen(false);
    }
  };

  if (status === "unauthenticated") {
    return <GitHubSignInButton />;
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="mb-3 font-serif text-[26px] text-ink">Blog post unavailable</h1>
        <p className="mb-6 text-ink-soft">
          The post could not be loaded. It may have been removed, or GitHub may
          be temporarily unavailable.
        </p>
        <Button onClick={() => router.push("/blog")}>Back to blog</Button>
      </div>
    );
  }

  if (status === "loading" || !post) {
    return (
      <div className="flex justify-center items-center h-screen">
        <AiOutlineLoading3Quarters className="animate-spin text-2xl text-ink-faint" />
      </div>
    );
  }

  const contentWithoutFrontmatter = stripFrontmatter(post.content);

  const headerContent = (
    <>
      <button type="button" className={ARTICLE_ACTION_CLASS} onClick={() => router.push(`/editor?type=blog&id=${id}`)}>
        <FiEdit className="h-3.5 w-3.5" aria-hidden />
        {t("edit")}
      </button>
      <button type="button" className={ARTICLE_ACTION_CLASS} onClick={() => setIsDeleteDialogOpen(true)}>
        <FiTrash2 className="h-3.5 w-3.5" aria-hidden />
        {t("delete")}
      </button>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("confirmDelete")}</DialogTitle>
            <DialogDescription>{t("undoAction")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteBlogPost}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  return (
    <BlogPostContent
      title={post.title}
      date={post.date}
      content={contentWithoutFrontmatter}
      headerContent={headerContent}
    />
  );
}
