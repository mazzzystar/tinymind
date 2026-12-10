import React, { HTMLAttributes } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { SyntaxHighlighter } from "@/components/shared/syntaxHighlighter";
import { tomorrow } from "react-syntax-highlighter/dist/esm/styles/prism";
import { MarkdownMedia } from "@/components/shared/MarkdownMedia";
import { LINK_CLASS, QUOTE_CLASS } from "@/components/shared/readingStyles";
import { containsMath } from "@/lib/markdown";
import "katex/dist/katex.min.css";

interface CodeProps extends HTMLAttributes<HTMLElement> {
  inline?: boolean;
  className?: string;
  children?: React.ReactNode;
}

const syntaxStyle = tomorrow as { [key: string]: React.CSSProperties };

export function ServerMarkdownRenderer({ content }: { content: string }) {
  const math = containsMath(content);

  return (
    <ReactMarkdown
      remarkPlugins={math ? [remarkGfm, remarkMath] : [remarkGfm]}
      rehypePlugins={math ? [rehypeKatex] : []}
      components={{
        code: ({ inline, className, children, ...props }: CodeProps) => {
          const match = /language-([^\s]+)/.exec(className || "");
          return !inline && match ? (
            <SyntaxHighlighter style={syntaxStyle} language={match[1]} PreTag="div">
              {String(children).replace(/\n$/, "")}
            </SyntaxHighlighter>
          ) : (
            <code className={className} {...props}>
              {children}
            </code>
          );
        },
        a: ({ children, href }) => (
          <a href={href} className={LINK_CLASS} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        ),
        blockquote: ({ children }) => <div className={QUOTE_CLASS}>{children}</div>,
        img: MarkdownMedia,
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
