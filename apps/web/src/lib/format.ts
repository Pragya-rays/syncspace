// Dates through Intl, never hand-built strings: the browser formats them in the
// user's own language and conventions ("7 Dec 2026" in India, "Dec 7, 2026" in the US).
// Creating a formatter is relatively slow, so we build each one ONCE, here.
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

/** "Alice Smith" → "AS". For avatars without a picture. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const letters = parts.length > 1 ? parts[0]![0]! + parts.at(-1)![0]! : name.slice(0, 2);
  return letters.toUpperCase();
}
