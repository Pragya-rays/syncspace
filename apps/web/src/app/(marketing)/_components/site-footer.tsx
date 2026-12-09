import { GithubLogoIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { Logo } from "@/components/logo";

export const GITHUB_USER = "Pragya-rays";
export const GITHUB_URL = `https://github.com/${GITHUB_USER}/syncspace`;

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/#features", label: "Features" },
      { href: "/#templates", label: "Templates" },
      { href: "/guides", label: "Guides" },
      { href: "/#faq", label: "FAQ" },
      { href: "/#built", label: "How it's built" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/register", label: "Create an account" },
      { href: "/login", label: "Log in" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-16 md:px-6">
        <div className="flex flex-col justify-between gap-12 md:flex-row">
          <div className="flex max-w-sm flex-col gap-4">
            <Logo href="/" />
            <p className="body-6 text-fg-subtle">
              Somewhere between managing tasks and coordinating with people, things get complex. I thought it
              would be fun to build something that makes that process feel a little more natural. That&apos;s how
              SyncSpace came to life.
            </p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title} className="flex flex-col gap-3">
                <h2 className="title-4">{column.title}</h2>
                <ul className="flex flex-col gap-2">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="rounded-sm body-6 text-fg-subtle transition-colors duration-300 hover:text-fg"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <p className="caption-5 text-fg-subtle">
            © 2026 SyncSpace · Made with <span aria-label="love">❤️</span> by{" "}
            <a
              href={`https://github.com/${GITHUB_USER}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-sm text-fg underline-offset-2 hover:underline"
            >
              Pragya
            </a>
          </p>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-sm caption-1 text-fg-subtle transition-colors duration-300 hover:text-fg"
          >
            <GithubLogoIcon size={18} aria-hidden />
            Source code on GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
