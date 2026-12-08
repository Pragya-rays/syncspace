import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findGuide, GUIDES } from "@/lib/guides";
import { StartLink } from "../../_components/start-link";
import { buttonClasses } from "@/components/ui/button";

type Props = { params: Promise<{ slug: string }> };

// Build every guide as static HTML at build time; unknown slugs become a 404.
export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = findGuide((await params).slug);
  if (!guide) return {};
  return { title: guide.title, description: guide.summary, alternates: { canonical: `/guides/${guide.slug}` } };
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params;
  const guide = findGuide(slug);
  if (!guide) notFound();

  const index = GUIDES.indexOf(guide);
  const nextGuide = GUIDES[index + 1];

  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-12 px-4 pt-24 pb-24 md:px-6">
      <header className="flex flex-col gap-6 md:mt-16">
        <Link
          href="/guides"
          className="inline-flex w-fit items-center gap-1 rounded-sm caption-1 text-fg-subtle transition-colors duration-300 hover:text-fg"
        >
          <ArrowLeftIcon size={14} aria-hidden />
          All guides
        </Link>
        <div className="flex flex-col gap-3">
          <h1 className="heading-4 md:heading-2">{guide.title}</h1>
          <p className="body-3 text-fg-subtle">{guide.summary}</p>
          <p className="caption-4 text-fg-subtle">{guide.minutes} min read</p>
        </div>
      </header>

      {guide.sections.map((section) => (
        <section key={section.heading} className="flex flex-col gap-4">
          <h2 className="heading-6">{section.heading}</h2>
          {section.paragraphs?.map((text) => (
            <p key={text} className="body-3 text-fg-subtle">
              {text}
            </p>
          ))}
          {section.steps ? (
            <ol className="flex flex-col gap-3">
              {section.steps.map((step, i) => (
                <li key={step} className="flex gap-3 body-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-action-subtle caption-3 text-action">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          ) : null}
          {section.table ? (
            // Wide tables scroll sideways inside their box, never the whole page.
            <div className="overflow-x-auto rounded-2xl border border-border bg-surface" data-lenis-prevent>
              <table className="w-full text-left">
                <thead>
                  <tr>
                    {section.table.head.map((cell) => (
                      <th key={cell} scope="col" className="px-4 py-3 caption-3 whitespace-nowrap text-fg-subtle uppercase">
                        {cell}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map((row) => (
                    <tr key={row[0]} className="border-t border-border">
                      {row.map((cell, i) =>
                        i === 0 ? (
                          <th key={i} scope="row" className="px-4 py-3 body-5">
                            {cell}
                          </th>
                        ) : (
                          <td key={i} className={cellClass(cell)}>
                            {cell}
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ))}

      <footer className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
        {nextGuide ? (
          <>
            <div className="flex flex-col gap-1">
              <p className="caption-4 text-fg-subtle">Next guide</p>
              <p className="title-3">{nextGuide.title}</p>
            </div>
            <Link href={`/guides/${nextGuide.slug}`} className={buttonClasses("secondary", "md", "w-fit")}>
              Read next
              <ArrowRightIcon size={16} aria-hidden />
            </Link>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <p className="caption-4 text-fg-subtle">Ready to try it?</p>
              <p className="title-3">Start a workspace for your team</p>
            </div>
            <StartLink className={buttonClasses("primary", "md", "w-fit")}>Create a free workspace</StartLink>
          </>
        )}
      </footer>
    </article>
  );
}

/** "Yes"/"No" cells in the roles table get a color AND keep their word (not color alone). */
function cellClass(cell: string) {
  const base = "px-4 py-3 body-6";
  if (cell === "Yes") return `${base} text-success`;
  if (cell === "No") return `${base} text-fg-faint`;
  return `${base} text-fg-subtle`;
}
