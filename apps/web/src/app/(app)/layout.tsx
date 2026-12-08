// Every logged-in page sits inside this layout. It's a server component that
// renders the client-side AppShell (login check, sidebar, mobile menu).
import type { ReactNode } from "react";
import { AppShell } from "./_components/app-shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
