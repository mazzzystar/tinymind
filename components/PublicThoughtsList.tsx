"use client";

import type { Thought } from "@/lib/contentTypes";
import { ThoughtEntry } from "@/components/shared/ThoughtEntry";

export default function PublicThoughtsList({ thoughts }: { thoughts: Thought[] }) {
  return (
    <div>
      {thoughts.map((thought) => (
        <ThoughtEntry key={thought.id} thought={thought} />
      ))}
    </div>
  );
}
