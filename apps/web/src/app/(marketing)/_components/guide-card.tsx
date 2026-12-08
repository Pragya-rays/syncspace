import { ArrowRightIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type { Guide } from "@/lib/guides";

export function GuideCard({ guide }: { guide: Guide }) {
  return (
    <Link
      href={`/guides/${guide.slug}`}
      className="group flex h-full flex-col gap-4 rounded-2xl border border-border bg-canvas p-6 transition-[border-color,transform] duration-300 hover:-translate-y-1 hover:border-border-strong active:scale-98"
    >
      <span className="flex size-10 items-center justify-center rounded-lg bg-action-subtle text-action">
        <guide.icon size={20} aria-hidden />
      </span>
      <div className="flex flex-col gap-2">
        <h3 className="title-3">{guide.title}</h3>
        <p className="body-6 text-fg-subtle">{guide.summary}</p>
      </div>
      <span className="mt-auto inline-flex items-center gap-1 caption-4 text-fg-subtle">
        {guide.minutes} min read
        <ArrowRightIcon size={12} aria-hidden className="transition-transform duration-300 group-hover:translate-x-1" />
      </span>
    </Link>
  );
}

