/** Joins class names, skipping false/null/undefined: cn("a", isOn && "b") → "a b" or "a". */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
