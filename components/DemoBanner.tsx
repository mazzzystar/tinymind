"use client";

import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { useTranslations } from "next-intl";

/**
 * The one line that tells a visitor this is an example and how to get their
 * own. Signed-in visitors get a way back to their own page instead.
 */
export function DemoBanner() {
  const t = useTranslations("HomePage");
  const { data: session, status } = useSession();
  const username = session?.user?.username;
  const action = "font-medium text-ink underline decoration-rule-strong underline-offset-[3px] transition-colors hover:decoration-ink";

  return (
    <div className="border-b border-rule bg-ink/[0.03]">
      <p className="mx-auto flex max-w-[660px] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-2.5 text-center font-sans text-[13px] text-ink-soft">
        <span>{t("demoBanner")}</span>
        {status === "authenticated" && username ? (
          <Link href={`/${username}`} className={action}>
            {t("myHomepage")} →
          </Link>
        ) : (
          <button type="button" onClick={() => signIn("github", { callbackUrl: "/" })} className={action}>
            {t("demoCta")} →
          </button>
        )}
      </p>
    </div>
  );
}
