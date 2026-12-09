import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="heading-4">This page doesn&apos;t exist</h1>
        <p className="body-3 text-fg-subtle">
          Check the link, or go back to your workspaces.
        </p>
      </div>
      <ButtonLink href="/workspaces">Go to my workspaces</ButtonLink>
    </main>
  );
}
