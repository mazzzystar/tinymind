import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import EditorComponent from "@/components/Editor";
import GitHubSignInButton from "@/components/GitHubSignInButton";

export default async function EditorPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const session = await getServerSession(authOptions);
  const defaultType =
    type === "blog"
      ? "blog"
      : type === "about"
      ? "about"
      : "thought";

  if (!session) {
    return <GitHubSignInButton />;
  }

  return (
    <EditorComponent defaultType={defaultType} />
  );
}
