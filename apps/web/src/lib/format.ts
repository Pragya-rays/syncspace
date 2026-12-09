// Formatters are slow to create, so each is built once.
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

// Due dates are midnight UTC; in local time "31 Dec" would show as "30 Dec" in New York.
const dueDateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

export function formatDueDate(iso: string): string {
  return dueDateFormat.format(new Date(iso));
}

/** Due before today (in the user's own calendar)? */
export function isOverdue(iso: string): boolean {
  const now = new Date();
  const todayAsUtcMidnight = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return new Date(iso).getTime() < todayAsUtcMidnight;
}

/** "2026-12-31T00:00:00.000Z" → "2026-12-31", the value an <input type="date"> wants. */
export function toDateInputValue(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}
