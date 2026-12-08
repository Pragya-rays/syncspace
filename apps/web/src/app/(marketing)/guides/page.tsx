import type { Metadata } from "next";
import { GUIDES } from "@/lib/guides";
import { GuideCard } from "../_components/guide-card";

export const metadata: Metadata = {
  title: "Guides",
  description: "Short guides to setting up a SyncSpace workspace, inviting your team, choosing roles and picking a template.",
  alternates: { canonical: "/guides" },
};

export default function GuidesPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 pt-24 pb-24 md:px-6">
      <header className="flex max-w-2xl flex-col gap-3 md:mt-16">
        <p className="caption-3 text-action uppercase">Guides</p>
        <h1 className="heading-3 md:heading-2">Get your team going</h1>
        <p className="body-3 text-fg-subtle">
          Four short guides, each a few minutes long. They describe the app exactly as it works today.
        </p>
      </header>
      <ul className="grid gap-4 md:grid-cols-2">
        {GUIDES.map((guide) => (
          <li key={guide.slug}>
            <GuideCard guide={guide} />
          </li>
        ))}
      </ul>
    </div>
  );
}
