import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

// Shown for any URL that matches no page.
export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="caption-3 text-fg-subtle">404</p>
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="heading-4">This page doesn&apos;t exist</h1>
        <p className="body-3 text-fg-subtle">
          The link may be old or mistyped. Your workspaces are one click away.
        </p>
      </div>
      <ButtonLink href="/workspaces">Go to my workspaces</ButtonLink>
    </main>
  );
}
