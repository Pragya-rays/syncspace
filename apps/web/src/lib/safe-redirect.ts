// `next` comes from the URL, so only allow same-site paths to avoid an open redirect.
// Browsers treat "//evil.example" and "/\evil.example" as other hosts.
export const DEFAULT_AFTER_LOGIN = "/workspaces";

export function safeRedirect(next: unknown): string {
  if (typeof next !== "string") return DEFAULT_AFTER_LOGIN;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return DEFAULT_AFTER_LOGIN;
  }
  return next;
}
