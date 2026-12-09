"use client";

import { CaretRightIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useMe } from "@/queries/auth";

// "/#features", not "#features", so the links also work from /guides.
const LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/#templates", label: "Templates" },
  { href: "/guides", label: "Guides" },
  { href: "/#faq", label: "FAQ" },
];

const itemClasses =
  "inline-flex h-8 items-center rounded-lg px-2 whitespace-nowrap body-5 text-fg-subtle lg:px-3 " +
  "transition-colors duration-300 hover:bg-surface-hover hover:text-fg aria-[current=page]:text-fg";

export function SiteNav() {
  const pathname = usePathname();
  const { data: user } = useMe();
  const [sheetOpen, setSheetOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => setSheetOpen(false), [pathname]);

  // Escape or a press outside the bar closes the phone menu.
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSheetOpen(false);
      document.querySelector<HTMLButtonElement>('[aria-controls="nav-sheet"]')?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [sheetOpen]);

  const isCurrent = (href: string) =>
    !href.includes("#") && (pathname === href || pathname.startsWith(`${href}/`));

  return (
    <header ref={headerRef} className="relative z-30 bg-canvas">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
        style={{ background: "linear-gradient(90deg, var(--color-border-strong) 50%, transparent 0) 0 0 / 8px 1px repeat-x" }}
      />

      <div className="relative mx-auto flex h-17 w-full max-w-6xl items-center gap-3 px-4 md:px-6 lg:gap-8">
        <Logo href="/" />

        <div className="ml-auto flex min-w-0 items-center gap-4 lg:gap-6">
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-0.5 lg:gap-1">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={isCurrent(link.href) ? "page" : undefined}
                    className={itemClasses}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex min-w-0 items-center gap-1.5">
            {user ? (
              <ButtonLink href="/workspaces" size="sm" className="h-8 px-3 py-0">
                Open SyncSpace
              </ButtonLink>
            ) : (
              <>
                {/* max-md:hidden: a plain "hidden" would lose to the link's own inline-flex. */}
                <Link href="/login" className={cn(itemClasses, "max-md:hidden")}>
                  Log in
                </Link>
                <ButtonLink href="/register" size="sm" className="h-8 px-3 py-0">
                  Get started
                </ButtonLink>
              </>
            )}
            <SheetToggle open={sheetOpen} onToggle={() => setSheetOpen((o) => !o)} />
          </div>
        </div>

        {/* Always rendered so it can animate out; inert while closed. */}
        <div
          id="nav-sheet"
          inert={!sheetOpen}
          className={cn(
            "absolute inset-x-4 top-full z-10 mt-1.5 rounded-xl border border-border bg-surface px-4 pt-1 pb-4 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.18)] md:hidden",
            "transition-[opacity,translate,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0",
            sheetOpen ? "visible translate-y-0 opacity-100" : "pointer-events-none invisible -translate-y-2 opacity-0",
          )}
        >
          <nav aria-label="Main">
            <ul>
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setSheetOpen(false)}
                    aria-current={isCurrent(link.href) ? "page" : undefined}
                    className="flex min-h-12 items-center justify-between gap-4 border-b border-border body-2 text-fg-subtle transition-colors duration-300 hover:text-fg aria-[current=page]:text-fg"
                  >
                    {link.label}
                    <CaretRightIcon size={16} aria-hidden className="text-fg-faint" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {user ? null : (
            <ButtonLink href="/login" variant="secondary" onClick={() => setSheetOpen(false)} className="mt-4 w-full">
              Log in
            </ButtonLink>
          )}
        </div>
      </div>
    </header>
  );
}

function SheetToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const line =
    "absolute top-1/2 left-1/2 -mt-px h-0.5 w-4 -translate-x-1/2 rounded-full bg-fg transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]";
  return (
    <button
      type="button"
      aria-label={open ? "Close menu" : "Open menu"}
      aria-expanded={open}
      aria-controls="nav-sheet"
      onClick={onToggle}
      className="relative size-8 shrink-0 rounded-lg transition-colors duration-300 hover:bg-surface-hover active:scale-94 md:hidden"
    >
      <span aria-hidden className={cn(line, open ? "translate-y-0 rotate-45" : "-translate-y-1")} />
      <span aria-hidden className={cn(line, open ? "translate-y-0 -rotate-45" : "translate-y-1")} />
    </button>
  );
}
