// After login we send people back where they came from: /login?next=/invites/abc.
// But `next` comes from the URL, which anyone can craft. Without this check,
// /login?next=https://evil.example would bounce a freshly logged-in user to a fake
// site (an "open redirect", often used in phishing).
//
// Only same-site paths are allowed: "/..." but not "//evil.example" (which browsers
// treat as "https://evil.example") and not "/\evil.example" (same trick).
export const DEFAULT_AFTER_LOGIN = "/workspaces";

export function safeRedirect(next: unknown): string {
  if (typeof next !== "string") return DEFAULT_AFTER_LOGIN;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return DEFAULT_AFTER_LOGIN;
  }
  return next;
}
