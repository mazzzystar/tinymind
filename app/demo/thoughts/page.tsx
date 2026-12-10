import PublicThoughtsList from "@/components/PublicThoughtsList";
import { demoThoughts } from "@/lib/demo";

export default function DemoThoughtsPage() {
  return (
    <div className="mx-auto max-w-[620px] px-5 pb-16 pt-10">
      <PublicThoughtsList thoughts={demoThoughts} />
    </div>
  );
}
