import type { ReactNode } from "react";

/** The shared frame of the privacy and terms pages. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pt-24 pb-24 md:px-6">
      <header className="flex flex-col gap-2 md:mt-16">
        <h1 className="heading-4 md:heading-3">{title}</h1>
        <p className="caption-5 text-fg-subtle">Last updated {updated}</p>
      </header>
      <div className="flex flex-col gap-6 body-3 text-fg-subtle [&_h2]:heading-6 [&_h2]:text-fg [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-6">
        {children}
      </div>
    </article>
  );
}
