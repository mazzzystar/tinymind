import React, { HTMLAttributes, lazy, Suspense } from "react";
import { MarkdownMedia } from "@/components/shared/MarkdownMedia";
import { LINK_CLASS, QUOTE_CLASS } from "@/components/shared/readingStyles";

interface CodeProps extends HTMLAttributes<HTMLElement> {
  inline?: boolean;
  className?: string;
  children?: React.ReactNode;
}

const HighlightedCode = lazy(
  () => import("@/components/shared/HighlightedCode")
);

/** Shared by the plain and math-capable renderers so they stay identical. */
export const markdownComponents = {
  code: ({ inline, className, children, ...props }: CodeProps) => {
    const match = /language-([^\s]+)/.exec(className || "");
    return !inline && match ? (
      <Suspense
        fallback={
          <code className={className} {...props}>
            {children}
          </code>
        }
      >
        <HighlightedCode language={match[1]}>
          {String(children).replace(/\n$/, "")}
        </HighlightedCode>
      </Suspense>
    ) : (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  a: ({ children, href }: { children?: React.ReactNode; href?: string }) => (
    <a href={href} className={LINK_CLASS} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  blockquote: ({ children }: { children?: React.ReactNode }) => (
    <div className={QUOTE_CLASS}>{children}</div>
  ),
  img: MarkdownMedia,
};
