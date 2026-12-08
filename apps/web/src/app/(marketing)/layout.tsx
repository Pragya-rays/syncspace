// (marketing) is a route group for the public pages: home, guides, privacy, terms.
// They share the floating nav and the footer; the app and the auth pages don't.
import type { ReactNode } from "react";
import { SiteFooter } from "./_components/site-footer";
import { SiteNav } from "./_components/site-nav";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteNav />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
