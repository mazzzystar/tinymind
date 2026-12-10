"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { FiPlus } from "react-icons/fi";
import { AbstractIntlMessages } from "next-intl";
import { useSession } from "next-auth/react";

export default function CreateButton({
  messages,
}: {
  messages: AbstractIntlMessages;
}) {
  const pathname = usePathname();
  const { status } = useSession();

  const isThoughtsPage = pathname === "/" || pathname === "/thoughts";
  const isBlogPage = pathname === "/blog";
  const createLink = isBlogPage ? "/editor?type=blog" : "/editor?type=thought";

  if (status !== "authenticated" || (!isThoughtsPage && !isBlogPage)) {
    return null;
  }

  return (
    <Link
      href={createLink}
      aria-label={
        isThoughtsPage
          ? (messages.createNewThought as string)
          : (messages.createNewBlogPost as string)
      }
      className="fixed bottom-16 right-6 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-paper shadow-float transition-colors hover:bg-ink/85 sm:bottom-20 sm:right-10"
    >
      <FiPlus className="h-5 w-5" />
      <span className="sr-only">
        {isThoughtsPage
          ? (messages.createNewThought as string)
          : (messages.createNewBlogPost as string)}
      </span>
    </Link>
  );
}
