"use client";

import Link from "next/link";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { FaGithub } from "react-icons/fa";
import ChromeIcon from "@/components/icons/ChromeIcon";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { DEMO_BASE, DEMO_OWNER, isDemoPath } from "@/lib/demoProfile";

const APP_ROUTES = new Set([
  "_next",
  "api",
  "about",
  "blog",
  "demo",
  "editor",
  "login",
  "thoughts",
  "unavailable",
]);

function publicUsernameFromPath(pathname: string): string | undefined {
  const firstSegment = pathname.split("/")[1];
  if (!firstSegment || APP_ROUTES.has(firstSegment)) return undefined;
  return /^(?!-)[a-zA-Z0-9-]{1,39}(?<!-)$/.test(firstSegment)
    ? firstSegment
    : undefined;
}

export default function Header({
  username: propUsername,
}: {
  username?: string;
}) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const t = useTranslations("HomePage");
  // The profile being viewed, if any: a user's public pages, or the demo,
  // which shows a real author's writing under /demo.
  const profile = useMemo(() => {
    if (isDemoPath(pathname)) return { owner: DEMO_OWNER, base: DEMO_BASE };
    const username = propUsername ?? publicUsernameFromPath(pathname);
    return username ? { owner: username, base: `/${username}` } : null;
  }, [pathname, propUsername]);

  // The login arrives with the session, so this resolves on first render
  // rather than after a round-trip to /api/github.
  const avatarUrl = useMemo(() => {
    const owner = profile?.owner ?? session?.user?.username;
    return owner ? `https://github.com/${owner}.png` : "/icon.jpg";
  }, [profile, session?.user?.username]);

  const isLoggedIn = !!session?.user && status === "authenticated";
  const isOnPublicProfilePage = !!profile;

  // Memoize active tab calculation
  const activeTab = useMemo(() => {
    if (profile) {
      if (pathname === `${profile.base}/thoughts`) return "thoughts";
      if (pathname === `${profile.base}/about`) return "about";
      return "blog";
    } else {
      // The editor belongs to none of the tabs (it writes all three kinds).
      if (pathname === "/editor") return null;
      if (pathname === "/blog" || pathname.startsWith("/blog/")) return "blog";
      if (pathname === "/about") return "about";
      if (pathname === "/" || pathname === "/thoughts") return "thoughts";
      return "thoughts";
    }
  }, [pathname, profile]);

  // Memoize navigation URLs
  const navUrls = useMemo(() => {
    if (profile) {
      return {
        blog: `${profile.base}/blog`,
        thoughts: `${profile.base}/thoughts`,
        about: `${profile.base}/about`,
      };
    } else {
      return {
        blog: "/blog",
        thoughts: "/thoughts",
        about: "/about",
      };
    }
  }, [profile]);

  const shouldShowTabs = isLoggedIn || isOnPublicProfilePage;

  const owner = profile?.owner ?? session?.user?.username;
  const tabs = [
    { id: "blog", href: navUrls.blog, label: t("blog") },
    { id: "thoughts", href: navUrls.thoughts, label: t("thoughts") },
    { id: "about", href: navUrls.about, label: t("about") },
  ];

  return (
    <header className="fixed left-0 right-0 top-0 z-10 border-b border-rule bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto grid h-16 max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-5">
        <Link
          href={profile ? profile.base : "/"}
          className="flex min-w-0 items-center gap-2.5 justify-self-start"
        >
          <Image
            src={avatarUrl}
            alt="Home"
            width={28}
            height={28}
            className="rounded-full ring-1 ring-ink/10"
            unoptimized={avatarUrl.startsWith("https://github.com/")}
          />
          <span className="hidden truncate font-serif text-[19px] text-ink sm:inline">{owner ?? "TinyMind"}</span>
        </Link>
        {shouldShowTabs ? (
          <nav className="flex items-center gap-6 sm:gap-8">
            {tabs.map((tab) => (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={activeTab === tab.id ? "page" : undefined}
                className={`pb-0.5 font-serif text-[16.5px] transition-colors ${
                  activeTab === tab.id ? "text-ink shadow-[inset_0_-1px_0_rgb(var(--tm-ink))]" : "text-ink-soft hover:text-ink"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-3.5 justify-self-end">
          <Link
            href="https://chromewebstore.google.com/detail/tinymind-quick-thoughts/gpfojneflmaoemniapdcgikfehpiocag"
            target="_blank"
            rel="noopener noreferrer"
            title="Get Chrome Extension"
          >
            <ChromeIcon size={20} />
          </Link>
          <Link
            href="https://github.com/mazzzystar/tinymind"
            target="_blank"
            rel="noopener noreferrer"
            className="text-ink-soft transition-colors hover:text-ink"
            aria-label="TinyMind on GitHub"
            title="TinyMind on GitHub"
          >
            <FaGithub size={20} />
          </Link>
        </div>
      </div>
    </header>
  );
}
