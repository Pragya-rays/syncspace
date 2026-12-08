// (auth) is a ROUTE GROUP: the parentheses mean "group these pages, but don't put
// 'auth' in the URL". /login and /register share this centered layout; the app
// pages use a different one in (app)/layout.tsx.
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-8">
        {/* The logo leads back to the home page: every page needs a way back. */}
        <Logo href="/" />
        <div className="w-full rounded-2xl border border-border bg-surface p-6">{children}</div>
      </div>
    </main>
  );
}
