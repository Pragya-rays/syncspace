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

const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["minute", 60],
  ["hour", 60 * 60],
  ["day", 24 * 60 * 60],
];

/** "Just now", "5 minutes ago", "Yesterday"; a date after a week. */
export function formatTimeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.round((now - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds >= 7 * 24 * 60 * 60) return formatDate(iso);
  const [unit, size] = STEPS.findLast(([, size]) => seconds >= size)!;
  const text = relativeFormat.format(-Math.floor(seconds / size), unit);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });

/** "10:42" or "10:42 AM", as the user's own clock shows it. */
export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

const localDayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/** "Today", "Yesterday", or the date: for grouping a list by day. */
export function formatDay(iso: string, now = new Date()): string {
  const day = localDayKey(new Date(iso));
  if (day === localDayKey(now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (day === localDayKey(yesterday)) return "Yesterday";
  return formatDate(iso);
}
