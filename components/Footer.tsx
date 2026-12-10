"use client";

import { useSession } from "next-auth/react";
import Link from "next/link";
import { useTranslations } from "next-intl";

const Footer = () => {
  const { data: session } = useSession();
  const t = useTranslations("HomePage");
  const userLogin = session?.user?.username;

  if (!session || !session.user?.name || !userLogin) {
    return null;
  }

  const owner = userLogin;
  const repo = "tinymind-blog";
  const link = "text-ink-soft transition-colors hover:text-ink";

  return (
    <footer className="fixed bottom-0 left-0 w-full border-t border-rule bg-paper/95 py-3 text-center text-[13px] backdrop-blur-sm">
      <div className="flex items-center justify-center gap-4 px-4 text-ink-faint">
        <Link href={`/${owner}`} className={link}>
          {t("myHomepage")}
        </Link>
        <span aria-hidden>·</span>
        <Link href={`https://github.com/${owner}/${repo}`} target="_blank" rel="noopener noreferrer" className={link}>
          {t("dataStoredOnGithub")}
        </Link>
      </div>
    </footer>
  );
};

export default Footer;
