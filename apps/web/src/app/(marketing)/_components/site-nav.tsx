"use client";
// The floating navigation bar of the public pages (home, guides, legal).
// Desktop: a compact pill that floats off the top edge, sized to its content.
// Mobile: the same bar with a menu button that opens a full-height panel.

import { useLenis } from "lenis/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useMe } from "@/queries/auth";

// "/#features" (not "#features") so the links also work from /guides.
const LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/#templates", label: "Templates" },
  { href: "/guides", label: "Guides" },
  { href: "/#faq", label: "FAQ" },
];

export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  // Logged in? Then the bar offers a way back into the app instead of sign up.
  const { data: user } = useMe();

  // Lenis drives page scrolling: pause it while the menu covers the page.
  const lenis = useLenis();
  useEffect(() => {
    if (open) lenis?.stop();
    else lenis?.start();
  }, [open, lenis]);

  // Escape closes the menu, like any other overlay.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Hash links point at sections of the home page; only real pages get "current".
  const isCurrent = (href: string) =>
    !href.includes("#") && (pathname === href || pathname.startsWith(`${href}/`));

  return (
    <>
      <header className="fixed inset-x-0 top-4 z-30 flex justify-center px-4">
        <nav
          aria-label="Main"
          className="flex w-full items-center justify-between gap-6 rounded-2xl border border-border bg-surface/80 py-2 pr-2 pl-4 backdrop-blur-md md:w-auto"
        >
          <Logo href="/" />

          <ul className="hidden items-center gap-1 md:flex">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={isCurrent(link.href) ? "page" : undefined}
                  className={cn(
                    "rounded-lg px-3 py-2 body-5 transition-colors duration-300",
                    isCurrent(link.href)
                      ? "bg-surface-selected text-fg"
                      : "text-fg-subtle hover:bg-surface-hover hover:text-fg",
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          {/* max-md:hidden, not "hidden md:inline-flex": the button's own inline-flex
              would win over a plain "hidden". */}
          <div className="flex items-center gap-2">
            {user ? (
              <ButtonLink href="/workspaces" size="sm" className="px-3 py-2">
                Open SyncSpace
              </ButtonLink>
            ) : (
              <>
                <ButtonLink href="/login" variant="ghost" size="sm" className="px-3 py-2 max-md:hidden">
                  Log in
                </ButtonLink>
                <ButtonLink href="/register" size="sm" className="px-3 py-2">
                  Get started
                </ButtonLink>
              </>
            )}
            <MenuToggle open={open} onToggle={() => setOpen((o) => !o)} />
          </div>
        </nav>
      </header>

      {/* Always rendered, so it can animate out as well as in. `inert` takes the closed
          panel out of the tab order and away from screen readers. */}
      <div
        id="site-menu"
        inert={!open}
        data-lenis-prevent
        className={cn(
          "fixed inset-0 z-20 flex flex-col gap-8 overflow-y-auto bg-canvas/95 px-6 pt-24 pb-8 backdrop-blur-xl md:hidden",
          "transition-opacity duration-300",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <ul className="flex flex-col gap-2">
          {[...LINKS, ...(user ? [] : [{ href: "/login", label: "Log in" }])].map((link, i) => (
            <li
              key={link.href}
              // Links arrive one after another: 60 ms apart, never more than 400 ms in total.
              style={{ transitionDelay: open ? `${Math.min(i * 60, 400)}ms` : "0ms" }}
              className={cn(
                "transition-[opacity,transform] duration-500 motion-reduce:translate-y-0",
                open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
              )}
            >
              <Link
                href={link.href}
                onClick={close}
                aria-current={isCurrent(link.href) ? "page" : undefined}
                className="block rounded-lg py-2 heading-5 text-fg aria-[current=page]:text-action"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <ButtonLink
          href={user ? "/workspaces" : "/register"}
          onClick={close}
          className={cn(
            "transition-[opacity,transform,background-color] duration-500 motion-reduce:translate-y-0",
            open ? "translate-y-0 opacity-100 delay-300" : "translate-y-6 opacity-0",
          )}
        >
          {user ? "Open SyncSpace" : "Create a free workspace"}
        </ButtonLink>
      </div>
    </>
  );
}

/** Two lines that turn into an X, instead of swapping icons instantly. */
function MenuToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const line = "absolute top-1/2 left-1/2 -mt-px h-0.5 w-5 -translate-x-1/2 rounded-full bg-fg transition-transform duration-500";
  return (
    <button
      type="button"
      aria-label={open ? "Close menu" : "Open menu"}
      aria-expanded={open}
      aria-controls="site-menu"
      onClick={onToggle}
      className={cn(buttonClasses("ghost", "sm"), "relative size-10 p-0 md:hidden")}
    >
      <span aria-hidden className={cn(line, open ? "translate-y-0 rotate-45" : "-translate-y-1")} />
      <span aria-hidden className={cn(line, open ? "translate-y-0 -rotate-45" : "translate-y-1")} />
    </button>
  );
}
