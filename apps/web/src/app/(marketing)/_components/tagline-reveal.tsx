"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/**
 * A big statement whose words light up one by one, in reading order, as you
 * scroll through it. Each word starts at 30% opacity and turns fully dark once
 * it crosses an imaginary line in the viewport.
 *
 * The scroll listener does no work itself: it asks for ONE requestAnimationFrame
 * and the measuring happens there, at most once per frame.
 */
export function TaglineReveal({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  // [["One", "board", ...], ["Clear", "rules", ...]] plus the total word count.
  const lineWords = lines.map((line) => line.split(" "));
  const wordCount = lineWords.flat().length;
  const [active, setActive] = useState(0);
  const reducedMotion = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  );

  useEffect(() => {
    if (reducedMotion) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const element = ref.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const viewport = window.innerHeight;
      // 0 when the top of the text reaches 85% down the screen,
      // 1 when its bottom reaches the middle.
      const start = viewport * 0.85;
      const end = viewport * 0.5;
      const progress = (start - rect.top) / (start - end + rect.height);
      const clamped = Math.min(1, Math.max(0, progress));
      setActive(Math.round(clamped * wordCount));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion, wordCount]);

  const shown = reducedMotion ? wordCount : active;

  return (
    <p ref={ref} className="max-w-[680px] heading-4 md:heading-3">
      {/* Screen readers get the sentence once, not word by word. */}
      <span className="sr-only">{lines.join(" ")}</span>
      <span aria-hidden>
        {lineWords.map((line, lineIndex) => {
          const offset = lineWords.slice(0, lineIndex).flat().length; // index of this line's first word
          return (
            // From md up each line gets its own row (meaningful breaks); on phones the
            // lines flow together, so the trailing space keeps the words apart.
            <span key={lineIndex} className="md:block">
              {line.map((word, i) => (
                <span
                  key={i}
                  className={cn("transition-opacity duration-500", offset + i < shown ? "opacity-100" : "opacity-30")}
                >
                  {word}{" "}
                </span>
              ))}
            </span>
          );
        })}
      </span>
    </p>
  );
}
