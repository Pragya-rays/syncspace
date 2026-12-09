import { HttpError } from "./http-error.js";

// Fractional indexing: a moved item gets the midpoint of its neighbours, so only one row changes.

export const POSITION_GAP = 1000;

// Closer than this counts as no room left (well above float rounding error).
const MIN_GAP = 1e-6;

// `sorted` must not include the moving item. Returns null when the gap is used up.
export function positionAt(sorted: number[], index: number): number | null {
  const before = index > 0 ? sorted[index - 1] : 0;
  const after = sorted[index];

  if (before === undefined) {
    throw new RangeError(`index ${index} is outside a list of ${sorted.length}`);
  }
  if (after === undefined) {
    return before + POSITION_GAP;
  }
  if (after - before < MIN_GAP) {
    return null;
  }
  return (before + after) / 2;
}

export function evenlySpaced(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i + 1) * POSITION_GAP);
}

type Positioned = { id: string; position: number };

// Anchored on a neighbour id rather than an index, since indexes go stale if someone
// else edits the list mid-drag. `siblings` must not include the moving item.
export async function placeAfter(
  siblings: Positioned[],
  afterId: string | null,
  renumber: (fresh: Positioned[]) => Promise<void>,
): Promise<number> {
  const index = afterId === null ? 0 : siblings.findIndex((s) => s.id === afterId) + 1;
  if (afterId !== null && index === 0) {
    // Neighbour was moved or deleted by someone else.
    throw new HttpError(409, "The board changed while you were moving this. Refresh and try again.");
  }

  const position = positionAt(
    siblings.map((s) => s.position),
    index,
  );
  if (position !== null) return position;

  const fresh = evenlySpaced(siblings.length);
  await renumber(siblings.map((s, i) => ({ id: s.id, position: fresh[i]! })));
  return positionAt(fresh, index)!; // can't be null right after a renumber
}
