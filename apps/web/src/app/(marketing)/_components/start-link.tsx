"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { DEFAULT_AFTER_LOGIN } from "@/lib/safe-redirect";
import { useMe } from "@/queries/auth";

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  /** Where the person should end up inside the app, e.g. "/workspaces?template=hiring-pipeline". */
  next?: string;
};

// Skips sign-up for people who are already logged in.
export function StartLink({ next = DEFAULT_AFTER_LOGIN, ...props }: Props) {
  const { data: user } = useMe();
  const href = user
    ? next
    : next === DEFAULT_AFTER_LOGIN
      ? "/register"
      : `/register?next=${encodeURIComponent(next)}`;
  return <Link href={href} {...props} />;
}
