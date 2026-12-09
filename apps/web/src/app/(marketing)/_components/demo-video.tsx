"use client";

import { PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { DEMO_CHAPTERS, DEMO_DURATION, DEMO_SEEK_EVENT } from "@/lib/demo";

export function DemoVideo() {
  const figureRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  // Once someone pauses, scrolling back must not restart it.
  const autoplay = useRef(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) autoplay.current = false;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && autoplay.current) video.play().catch(() => {});
        else if (!entry?.isIntersecting) video.pause();
      },
      { threshold: 0.25 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  // timeupdate only fires ~4 times a second, which makes the bars jump.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      setTime(videoRef.current?.currentTime ?? 0);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const jumpTo = useCallback((start: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = start;
    setTime(start);
    autoplay.current = true;
    video.play().catch(() => {});
  }, []);

  // "Watch it" links elsewhere on the page.
  useEffect(() => {
    function onSeek(event: Event) {
      const at = (event as CustomEvent<number>).detail;
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      figureRef.current?.scrollIntoView({ block: "center", behavior: smooth ? "smooth" : "auto" });
      jumpTo(at);
    }
    window.addEventListener(DEMO_SEEK_EVENT, onSeek);
    return () => window.removeEventListener(DEMO_SEEK_EVENT, onSeek);
  }, [jumpTo]);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      autoplay.current = true;
      video.play().catch(() => {});
    } else {
      autoplay.current = false;
      video.pause();
    }
  }

  const current = DEMO_CHAPTERS.findLastIndex((c) => time >= c.start);

  return (
    // Width follows the screen height so the whole card fits in one view (the video is 16:10).
    <figure
      id="demo"
      ref={figureRef}
      style={{ maxWidth: "min(64rem, calc((100svh - 8rem) * 1.6))" }}
      className="mx-auto w-full scroll-mt-24 rounded-2xl border border-border bg-surface p-2 shadow-xl"
    >
      <div className="relative overflow-hidden rounded-lg bg-canvas">
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="metadata"
          poster="/demo/syncspace-demo-poster.jpg"
          width={1600}
          height={1000}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onSeeked={(e) => setTime(e.currentTarget.currentTime)}
          aria-label="Screen recording of SyncSpace: an HR team signs up, creates a hiring workspace from a template, adds and drags cards, sets a card's priority, due date and assignee, then invites their CEO as a viewer."
          className="block aspect-[16/10] h-auto w-full"
        >
          <source src="/demo/syncspace-demo.mp4" type="video/mp4" />
        </video>

        {/* Moving content longer than 5 seconds must be pausable (WCAG 2.2.2). */}
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause the demo" : "Play the demo"}
          className="absolute right-3 bottom-3 flex size-9 items-center justify-center rounded-lg border border-border bg-surface/90 text-fg shadow-sm backdrop-blur-sm transition-[background-color,transform] duration-300 hover:bg-surface active:scale-94"
        >
          {playing ? <PauseIcon size={16} weight="fill" aria-hidden /> : <PlayIcon size={16} weight="fill" aria-hidden />}
        </button>
      </div>

      <figcaption>
        <ol className="grid grid-cols-2 gap-x-4 gap-y-2 px-2 pt-3 pb-1 md:grid-cols-4">
          {DEMO_CHAPTERS.map((chapter, i) => {
            const end = DEMO_CHAPTERS[i + 1]?.start ?? DEMO_DURATION;
            const progress = i < current ? 1 : i > current ? 0 : (time - chapter.start) / (end - chapter.start);
            return (
              <li key={chapter.title}>
                <button
                  type="button"
                  onClick={() => jumpTo(chapter.start)}
                  aria-current={i === current ? "step" : undefined}
                  className="group flex w-full flex-col gap-2 rounded-md py-1 text-left"
                >
                  <span aria-hidden className="h-0.5 w-full overflow-hidden rounded-full bg-border">
                    <span
                      className="block h-full origin-left rounded-full bg-action"
                      style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }}
                    />
                  </span>
                  <span
                    className={cn(
                      "flex items-baseline gap-2 caption-1 transition-colors duration-300",
                      i === current ? "text-fg" : "text-fg-subtle group-hover:text-fg",
                    )}
                  >
                    <span className="caption-5 text-fg-faint">{i + 1}</span>
                    {chapter.title}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </figcaption>
    </figure>
  );
}
