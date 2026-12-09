import type { Metadata } from "next";
import { GUIDES } from "@/lib/guides";
import { GuideList } from "../_components/guide-card";

export const metadata: Metadata = {
  title: "Guides",
  description: "Short guides to setting up a SyncSpace workspace, inviting your team, choosing roles and picking a template.",
  alternates: { canonical: "/guides" },
};

export default function GuidesPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 pt-24 pb-24 md:px-6">
      <header className="flex max-w-2xl flex-col gap-3 md:mt-16">
        <h1 className="heading-3 md:heading-2">Guides</h1>
        <p className="body-3 text-fg-subtle">Each one takes a few minutes and matches the app as it is today.</p>
      </header>
      <GuideList guides={GUIDES} />
    </div>
  );
}
