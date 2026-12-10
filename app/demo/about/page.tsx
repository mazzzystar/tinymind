import { ArticleView } from "@/components/shared/ArticleView";
import { ServerMarkdownRenderer } from "@/components/shared/ServerMarkdownRenderer";
import { DEMO_OWNER, demoAbout } from "@/lib/demo";

export default function DemoAboutPage() {
  return (
    <ArticleView title={`About ${DEMO_OWNER}`}>
      <ServerMarkdownRenderer content={demoAbout.content} />
    </ArticleView>
  );
}
