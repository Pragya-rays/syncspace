// The root layout wraps EVERY page. It's a server component: it runs on the
// server, sends HTML, and ships no JavaScript of its own.
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  // Pages set their own title; it becomes "Members · SyncSpace".
  title: { default: "SyncSpace", template: "%s · SyncSpace" },
  description: "Shared workspaces and Kanban boards that stay in sync for the whole team.",
};

export const viewport: Viewport = {
  themeColor: "#f6f6f4", // the browser's UI on mobile matches our page background
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // GeistSans.variable defines the --font-geist-sans CSS variable (self-hosted
    // font files, no request to Google). globals.css uses it as the default font.
    <html lang="en" className={GeistSans.variable}>
      <body>
        {/* First thing a keyboard user reaches with Tab: jump past the navigation. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:button-sm"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
