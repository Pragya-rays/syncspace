import type { Metadata } from "next";
import { safeRedirect } from "@/lib/safe-redirect";
import { RegisterForm } from "../_components/auth-forms";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return <RegisterForm next={safeRedirect(next)} />;
}
