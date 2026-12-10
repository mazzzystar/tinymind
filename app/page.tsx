import { getTranslations } from "next-intl/server";
import Link from "next/link";
import ThoughtsList from "@/components/ThoughtsList";

export default async function Home() {
  const t = await getTranslations("HomePage");
  return (
    <div className="flex flex-col min-h-screen">
      {/* The page itself is client-rendered (the signed-in dashboard), so
          crawlers that don't run JavaScript would see only a loading line.
          Browsers with JavaScript never display this. */}
      <noscript>
        <section className="mx-auto max-w-[620px] px-5 pt-10 font-serif text-ink-body">
          <h1 className="mb-3 text-[28px] text-ink">TinyMind</h1>
          <p className="mb-5">{t("blogDescription")}</p>
          <h2 className="mb-2 text-[19px] text-ink">{t("howItWorksTitle")}</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>{t("howItWorksStep1")}</li>
            <li>{t("howItWorksStep2")}</li>
            <li>{t("howItWorksStep3")}</li>
            <li>{t("howItWorksStep4")}</li>
          </ol>
          <p className="mt-5">
            <Link href="/demo">{t("demoPage")}</Link> · <a href="https://github.com/mazzzystar/tinymind">GitHub</a>
          </p>
        </section>
      </noscript>
      <main className="flex-grow container mx-auto px-4 sm:px-6">
        <ThoughtsList />
      </main>
    </div>
  );
}
