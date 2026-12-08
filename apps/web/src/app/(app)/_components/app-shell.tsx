"use client";

import { ListIcon, PlusIcon, SignOutIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { Button, IconButton } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { Avatar } from "@/components/ui/identity";
import { cn } from "@/lib/cn";
import { getStatus } from "@/lib/errors";
import type { User } from "@/lib/types";
import { useLogout, useMe } from "@/queries/auth";
import { useWorkspaces } from "@/queries/workspaces";
import { CreateWorkspaceDialog } from "./create-workspace-dialog";

/**
 * The frame around every logged-in page, and the guard in front of them.
 *
 * Why check login HERE (in the browser) and not in a Next.js proxy on the server?
 * The access cookie expires after 15 minutes and the refresh cookie is only sent to
 * /api/auth/*, so a server-side check on page load would wrongly bounce people whose
 * session is perfectly refreshable. useMe() goes through the API client, which
 * refreshes when needed, so it only fails when the session is truly over.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const sessionOver = getStatus(me.error) === 401;

  useEffect(() => {
    if (sessionOver) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [sessionOver, pathname, router]);

  if (me.data) {
    return <Shell user={me.data}>{children}</Shell>;
  }
  if (me.isError && !sessionOver) {
    return (
      <main id="main" className="flex min-h-dvh items-center justify-center p-6">
        <ErrorState
          title="We couldn't load your account"
          description="The server didn't respond. Check that the API is running, then try again."
          action={<Button onClick={() => me.refetch()}>Try again</Button>}
        />
      </main>
    );
  }
  return <ShellSkeleton />; // still loading, or on the way to /login
}

function Shell({ user, children }: { user: User; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop: a fixed sidebar. */}
      <aside className="hidden w-72 shrink-0 bg-surface md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
        <SidebarContent user={user} onNavigate={closeMenu} />
      </aside>

      {/* Mobile: a top bar with a menu button... */}
      <header className="sticky top-0 z-20 flex items-center justify-between bg-surface/90 px-4 py-2 backdrop-blur md:hidden">
        <Logo />
        <IconButton
          label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <XIcon size={24} aria-hidden /> : <ListIcon size={24} aria-hidden />}
        </IconButton>
      </header>
      {/* ...that opens a full-height panel with the same content. */}
      {menuOpen ? (
        <div
          id="mobile-menu"
          data-lenis-prevent
          className="fixed inset-x-0 top-14 bottom-0 z-10 flex flex-col overscroll-contain bg-surface md:hidden"
        >
          <SidebarContent user={user} onNavigate={closeMenu} />
        </div>
      ) : null}

      <main id="main" className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-10">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">{children}</div>
      </main>
    </div>
  );
}

function SidebarContent({ user, onNavigate }: { user: User; onNavigate: () => void }) {
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <>
      <div className="hidden px-6 pt-6 md:block">
        <Logo />
      </div>

      <nav aria-label="Workspaces" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 py-6">
        <div className="flex items-center justify-between px-2">
          <h2 className="caption-3 text-fg-subtle uppercase">Workspaces</h2>
          <IconButton label="New workspace" className="size-8" onClick={() => setCreateOpen(true)}>
            <PlusIcon size={16} aria-hidden />
          </IconButton>
        </div>
        <WorkspaceLinks onNavigate={onNavigate} />
      </nav>

      <UserFooter user={user} />

      <CreateWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} onCreated={onNavigate} />
    </>
  );
}

function WorkspaceLinks({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const { data: workspaces, isPending, isError } = useWorkspaces();

  if (isPending) {
    return (
      <div className="flex flex-col gap-2 px-2">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-6 w-32" />
      </div>
    );
  }
  if (isError) {
    return <p className="px-2 caption-2 text-error">Couldn&apos;t load workspaces.</p>;
  }
  if (workspaces.length === 0) {
    return <p className="px-2 caption-2 text-fg-subtle">No workspaces yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-1">
      {workspaces.map((workspace) => {
        const href = `/w/${workspace.id}`;
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={workspace.id}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-2 body-5 transition-colors duration-300",
                active
                  ? "bg-surface-selected text-fg"
                  : "text-fg-subtle hover:bg-surface-hover hover:text-fg",
              )}
            >
              <span
                aria-hidden
                className="flex size-6 shrink-0 items-center justify-center rounded-md bg-action-subtle caption-3 text-action"
              >
                {workspace.name.charAt(0).toUpperCase()}
              </span>
              <span className="truncate">{workspace.name}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function UserFooter({ user }: { user: User }) {
  const router = useRouter();
  const logout = useLogout();

  return (
    <div className="flex items-center gap-2 bg-canvas/60 px-4 py-4">
      <Avatar name={user.name} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate title-4">{user.name}</span>
        <span className="truncate caption-5 text-fg-subtle">{user.email}</span>
      </div>
      <IconButton
        label="Log out"
        disabled={logout.isPending}
        onClick={() => logout.mutate(undefined, { onSettled: () => router.replace("/login") })}
      >
        <SignOutIcon size={20} aria-hidden />
      </IconButton>
    </div>
  );
}

/** The shape of the shell while we find out who the user is. */
function ShellSkeleton() {
  return (
    <div className="min-h-dvh md:flex" aria-busy="true" aria-label="Loading">
      <div className="hidden w-72 shrink-0 flex-col gap-6 bg-surface p-6 md:flex">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-6 w-32" />
      </div>
      <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-10 md:py-10">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full max-w-5xl rounded-2xl" />
      </div>
    </div>
  );
}
