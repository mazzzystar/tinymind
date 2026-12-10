"use client";

import { Button } from "@/components/ui/button";

export default function PublicProfileError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="mb-3 font-serif text-[26px] text-ink">Temporarily unavailable</h1>
      <p className="mb-6 text-ink-soft">
        This profile could not be loaded right now. Please try again shortly.
      </p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
