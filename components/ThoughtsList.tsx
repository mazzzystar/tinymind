"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import type { Thought } from "@/lib/contentTypes";
import GitHubSignInButton from "./GitHubSignInButton";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AiOutlineEllipsis } from "react-icons/ai";
import { useToast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { ThoughtEntry } from "@/components/shared/ThoughtEntry";
import { PRIMARY_BUTTON } from "@/components/shared/readingStyles";

export default function ThoughtsList() {
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [thoughtToDelete, setThoughtToDelete] = useState<string | null>(null);
  const { data: session, status } = useSession();
  const router = useRouter();
  const t = useTranslations("HomePage");
  const { toast } = useToast();

  useEffect(() => {
    async function fetchThoughts() {
      if (status === "loading") return;
      if (status === "unauthenticated") {
        setError("Please log in to view thoughts");
        setIsLoading(false);
        return;
      }
      if (!session?.accessToken) {
        setError("Access token not available");
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch("/api/github?action=getThoughts");
        if (!response.ok) {
          throw new Error("Failed to fetch thoughts");
        }
        const fetchedThoughts = (await response.json()) as Thought[];
        setThoughts(fetchedThoughts);
        setError(null);
      } catch (error) {
        console.error("Error fetching thoughts:", error);
        if (
          error instanceof Error &&
          (error.message.includes("Bad credentials") ||
            error.message.includes("Failed to get authenticated user"))
        ) {
          setError("authentication_failed");
        } else {
          setThoughts([]);
        }
      } finally {
        setIsLoading(false);
      }
    }

    fetchThoughts();
  }, [session, status]);

  const handleDeleteThought = async (id: string) => {
    if (!session?.accessToken) {
      console.error("No access token available");
      return;
    }

    try {
      const response = await fetch("/api/github", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "deleteThought",
          id: id,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to delete thought");
      }

      setThoughts(thoughts.filter((thought) => thought.id !== id));

      toast({
        title: t("success"),
        description: t("thoughtDeleted"),
        duration: 3000,
      });
    } catch (error) {
      console.error("Error deleting thought:", error);
      toast({
        title: t("error"),
        description: t("thoughtDeleteFailed"),
        variant: "destructive",
        duration: 3000,
      });
    } finally {
      setThoughtToDelete(null);
    }
  };

  if (status === "unauthenticated" || error === "authentication_failed") {
    return <GitHubSignInButton />;
  }

  if (error && error !== "authentication_failed") {
    return <p className="mx-auto mt-16 max-w-[620px] px-5 text-center text-ink-soft">{error}</p>;
  }

  if (isLoading) {
    return <p className="mt-16 text-center text-sm text-ink-faint">{t("readingFromGithub")}</p>;
  }

  if (thoughts.length === 0) {
    return (
      <div className="mt-16 flex flex-col items-center gap-5">
        <p className="font-serif text-[17.5px] text-ink-soft">{t("noThoughtsYet")}</p>
        <button type="button" onClick={() => router.push("/editor?type=thought")} className={PRIMARY_BUTTON}>
          {t("createThought")}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[620px] px-5 pb-16 pt-10">
      {/* One dialog for the whole list. Rendering it inside the map mounted one
          per thought, all bound to the same boolean, so clicking delete on any
          thought opened every overlay at once. */}
      <Dialog open={thoughtToDelete !== null} onOpenChange={(open) => !open && setThoughtToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("confirmDelete")}</DialogTitle>
            <DialogDescription>{t("undoAction")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("cancel")}</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                if (thoughtToDelete) {
                  handleDeleteThought(thoughtToDelete);
                }
                setThoughtToDelete(null);
              }}
            >
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div>
        {thoughts.map((thought) => (
          <ThoughtEntry
            key={thought.id}
            thought={thought}
            actions={
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("edit")}
                    className="-my-1 rounded-md p-1 text-ink-faint transition-colors hover:bg-ink/5 hover:text-ink"
                  >
                    <AiOutlineEllipsis className="h-5 w-5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => router.push(`/editor?type=thought&id=${thought.id}`)}>
                    {t("edit")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setThoughtToDelete(thought.id)}>
                    {t("delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            }
          />
        ))}
      </div>
    </div>
  );
}
