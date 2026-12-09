"use client";

import { PlayIcon } from "@phosphor-icons/react";
import { DEMO_SEEK_EVENT, formatTimestamp } from "@/lib/demo";

// Scrolls up to the demo video and plays it from `at`. Without JavaScript it's a plain #demo link.
export function WatchLink({ at, label }: { at: number; label: string }) {
  return (
    <a
      href="#demo"
      onClick={(event) => {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent(DEMO_SEEK_EVENT, { detail: at }));
      }}
      aria-label={`Watch ${label} in the demo, at ${formatTimestamp(at)}`}
      className="inline-flex w-fit items-center gap-1.5 rounded-sm caption-1 text-action hover:underline"
    >
      <PlayIcon size={12} weight="fill" aria-hidden />
      Watch it · {formatTimestamp(at)}
    </a>
  );
}
