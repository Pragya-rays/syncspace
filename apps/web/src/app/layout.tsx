import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import type { ReactNode } from "react";
import { themeScript } from "@/lib/theme-script";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  // Makes og:image and canonical URLs absolute.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "SyncSpace", template: "%s · SyncSpace" },
  description: "Shared workspaces and Kanban boards that stay in sync for the whole team.",
  // The image comes from opengraph-image.tsx.
  openGraph: { type: "website", siteName: "SyncSpace" },
  twitter: { card: "summary_large_image" },
};

// Headings only (the heading-* styles in globals.css).
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });

export const viewport: Viewport = {
  themeColor: "#f6f6f4",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the theme script may add data-theme before React loads.
    <html lang="en" className={`${GeistSans.variable} ${outfit.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {/* Skip link: the first thing keyboard users reach with Tab. */}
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
