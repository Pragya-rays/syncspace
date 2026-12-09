import type { Metadata } from "next";
import { safeRedirect } from "@/lib/safe-redirect";
import { LoginForm } from "../_components/auth-forms";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return <LoginForm next={safeRedirect(next)} />;
}
