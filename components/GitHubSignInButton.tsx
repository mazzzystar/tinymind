"use client";

import { signIn } from "next-auth/react";
import { PRIMARY_BUTTON } from "@/components/shared/readingStyles";
import { Github } from "lucide-react";
import { useTranslations } from "next-intl";

const GitHubSignInButton = () => {
  const t = useTranslations("HomePage");

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center px-5 py-10">
      <div className="space-y-5">
        <h2 className="font-serif text-[28px] leading-tight text-ink">
          {t("howItWorksTitle")}
        </h2>
        <ol className="list-decimal space-y-2 pl-5 font-serif text-[17px] leading-relaxed text-ink-body marker:font-sans marker:text-[13px] marker:text-ink-faint">
          <li>{t("howItWorksStep1")}</li>
          <li>{t("howItWorksStep2")}</li>
          <li>{t("howItWorksStep3")}</li>
          <li>{t("howItWorksStep4")}</li>
        </ol>
      </div>
      <div className="mt-9 flex items-center gap-5">
        <button type="button" onClick={() => signIn("github")} className={PRIMARY_BUTTON}>
          <Github className="mr-2 h-4 w-4" />
          {t("signInWithGitHub")}
        </button>
        <p className="text-sm text-ink-soft underline decoration-rule-strong underline-offset-[3px] hover:decoration-ink">
          <a href="https://tinymind.me/mazzzystar" target="_blank" rel="noopener noreferrer">
            {t("demoPage")}
          </a>
        </p>
      </div>
    </div>
  );
};

export default GitHubSignInButton;
