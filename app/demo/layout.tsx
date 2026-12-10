import type { Metadata } from "next";
import { DemoBanner } from "@/components/DemoBanner";

export const metadata: Metadata = {
  title: "TinyMind demo — a blog and notes kept in your own GitHub",
  description: "An example TinyMind profile: blog posts, short thoughts and an about page, written in the browser and stored in the author's own GitHub repository.",
  // The posts here are copies of a real profile; let that one rank, not this.
  robots: { index: false, follow: true },
};

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <DemoBanner />
      {children}
    </>
  );
}
