import { describe, expect, it } from "vitest";
import { evenlySpaced, placeAfter, positionAt } from "../src/lib/position.js";

describe("positionAt()", () => {
  it("puts an item into an empty list at 1000", () => {
    expect(positionAt([], 0)).toBe(1000);
  });

  it("goes halfway between neighbours", () => {
    expect(positionAt([1000, 2000], 1)).toBe(1500);
  });

  it("goes halfway to zero at the top, and one gap past the end at the bottom", () => {
    expect(positionAt([1000, 2000], 0)).toBe(500);
    expect(positionAt([1000, 2000], 2)).toBe(3000);
  });

  it("says 'no room' when neighbours are too close", () => {
    expect(positionAt([1000, 1000.0000001], 1)).toBeNull();
    expect(positionAt([1000, 1000], 1)).toBeNull(); // a tie from two moves at once
  });

  it("keeps finding room for a long time in the same gap", () => {
    // Same gap every time, so it halves on each insert.
    let positions = [1000, 2000];
    for (let i = 0; i < 30; i++) {
      const p = positionAt(positions, 1)!;
      expect(p).toBeGreaterThan(positions[0]!);
      expect(p).toBeLessThan(positions[1]!);
      positions = [positions[0]!, p, ...positions.slice(1)];
    }
  });
});

describe("placeAfter()", () => {
  const list = [
    { id: "a", position: 1000 },
    { id: "b", position: 2000 },
  ];
  const noRenumber = async () => {
    throw new Error("should not renumber");
  };

  it("places after the given neighbour, or first for null", async () => {
    expect(await placeAfter(list, "a", noRenumber)).toBe(1500);
    expect(await placeAfter(list, "b", noRenumber)).toBe(3000);
    expect(await placeAfter(list, null, noRenumber)).toBe(500);
  });

  it("answers 409 when the neighbour is gone", async () => {
    await expect(placeAfter(list, "zzz", noRenumber)).rejects.toMatchObject({ status: 409 });
  });

  it("renumbers the list when there's no room, then places between the fresh numbers", async () => {
    const crowded = [
      { id: "a", position: 1000 },
      { id: "b", position: 1000 },
      { id: "c", position: 1000 },
    ];
    let renumbered: { id: string; position: number }[] = [];
    const position = await placeAfter(crowded, "a", async (fresh) => {
      renumbered = fresh;
    });
    expect(renumbered.map((r) => r.position)).toEqual(evenlySpaced(3));
    expect(position).toBe(1500);
  });
});
