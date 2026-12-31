/**
 * What the kernel says about whole tiles of universes: bounds for their ages, and for the sizes at which they turn back. The guard
 * checks that these are the kernel's own, see C17 in docs/checks.md. The tiles aren't those of the map on the page.
 */
import type { Choice } from "./choice.ts";
import { covers, type Grid, type Place } from "./results.ts";

/** Four whole numbers, for 1, radiation, matter and Λ. They stand for a sum in millionths, see `height` in kernel/specs/Lib.antt. */
export type Plane = readonly [number, number, number, number];

/** The age of each universe in this tile lies between the two sums, in Hubble times. */
export interface AgeTile extends Place {
  readonly low: Plane;
  readonly high: Plane;
}

/** Each universe in this tile turns back at a size between `low` and `high` thousandths of today's. */
export interface TurnaroundTile extends Place {
  readonly low: number;
  readonly high: number;
}

export interface Tiles<Tile> extends Grid {
  readonly tiles: readonly Tile[];
}

export interface Bounds {
  readonly ages: Tiles<AgeTile> & { readonly strips: number };
  readonly turnarounds: Tiles<TurnaroundTile>;
}

/** Gets the two files, which are too large to come with the page itself */
export async function loadBounds(): Promise<Bounds> {
  const [ages, turnarounds] = await Promise.all([
    import("../../../data/age-map.json", { with: { type: "json" } }),
    import("../../../data/turnaround-map.json", { with: { type: "json" } }),
  ]);
  return { ages: ages.default, turnarounds: turnarounds.default } as unknown as Bounds;
}

/** The first tile with a universe in it, and the number of that tile, which is its place in the file and in the name of its theorem */
export function tileWith<Tile extends Place>(drawn: Tiles<Tile>, choice: Choice): (Tile & { readonly number: number }) | undefined {
  const number = drawn.tiles.findIndex((tile) => covers(drawn, tile, choice));
  const tile = drawn.tiles[number];
  return tile && { ...tile, number };
}

/** What a plane gives for a universe. The sum is a whole number below 2^53, so nothing is rounded but the quotient. */
export const heightOf = ([one, r, m, l]: Plane, { radiation, matter, lambda }: Choice): number =>
  (one * 1e7 + r * radiation + m * matter + l * lambda) / 1e13;
