import type { Metadata } from "next";
import { safeRedirect } from "@/lib/safe-redirect";
import { LoginForm } from "../_components/auth-forms";

export const metadata: Metadata = { title: "Log in" };

// A server component: reads ?next= from the URL on the server, checks it's a safe
// same-site path, and hands it to the client form.
// In Next.js 15+, searchParams is a Promise: the page awaits it.
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return <LoginForm next={safeRedirect(next)} />;
}
