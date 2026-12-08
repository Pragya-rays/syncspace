import Link from "next/link";

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--color-action)" />
      <rect x="7" y="8" width="5" height="16" rx="2" fill="#ffffff" />
      <rect x="14" y="8" width="5" height="11" rx="2" fill="#ffffff" opacity="0.8" />
      <rect x="21" y="8" width="5" height="7" rx="2" fill="#ffffff" opacity="0.6" />
    </svg>
  );
}

export function Logo({ href = "/workspaces" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 rounded-lg title-2 text-fg">
      <LogoMark />
      SyncSpace
    </Link>
  );
}
