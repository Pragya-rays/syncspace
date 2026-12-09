import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type { Guide } from "@/lib/guides";

export function GuideList({ guides }: { guides: Guide[] }) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {guides.map((guide) => (
        <li key={guide.slug}>
          <Link href={`/guides/${guide.slug}`} className="group flex items-center justify-between gap-6 rounded-sm py-5">
            <span className="flex flex-col gap-1">
              <span className="font-display title-2 transition-colors duration-300 group-hover:text-action">
                {guide.title}
              </span>
              <span className="body-6 text-fg-subtle">{guide.summary}</span>
            </span>
            <CaretRightIcon
              size={16}
              aria-hidden
              className="shrink-0 text-fg-faint transition-[color,transform] duration-300 group-hover:translate-x-1 group-hover:text-action"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
