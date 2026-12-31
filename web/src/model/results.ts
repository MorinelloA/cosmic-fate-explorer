/** The published results, with what the kernel confirmed. The guard checks that they are the kernel's own, see C17 in docs/checks.md. */
import published from "../../../data/ages.json" with { type: "json" };
import drawn from "../../../data/map.json" with { type: "json" };
import measured from "../../../data/presets.json" with { type: "json" };
import { type Choice, wholeNumber } from "./choice.ts";
import { fate, type Universe } from "./universe.ts";

type Range = readonly [number, number];

/** A tile of the map. Its edges are whole numbers of 1/unit. */
export interface Tile {
  /** Its place in data/map.json, counted from 0. The theorem about it is called `box_` and this number. */
  readonly number: number;
  readonly matter: Range;
  readonly lambda: Range;
  readonly fate: "expands_forever" | "turns_back" | "undecided";
  readonly hint: readonly number[];
}

export const map = {
  unit: drawn.unit,
  radiation: drawn.radiation as unknown as Range,
  matter: drawn.matter as unknown as Range,
  lambda: drawn.lambda as unknown as Range,
};
export const tiles: readonly Tile[] = drawn.boxes.map((box, number) => ({ hint: [], ...box, number }) as unknown as Tile);
/** What the results were made with. In data/map.json and data/ages.json it is the same. */
export const origin = { rattle: drawn.rattle, contracts: drawn.contracts };

export interface Preset {
  readonly name: string;
  readonly source: string;
  readonly link: string;
  readonly choice: Choice;
  /** The age that the source gives, in billion years, and its error */
  readonly publishedAge: string;
  /** The question to the kernel, and its two bounds for the age, in billionths of a Hubble time. The theorem about them is called
   * `age_` and the number, which is the place in data/ages.json. */
  readonly age: { readonly number: number; readonly question: string; readonly low: number; readonly high: number };
}

export const presets: readonly Preset[] = measured.presets.map((preset, number) => {
  const age = published.ages[number];
  const [radiation, matter, lambda, hubble] = [
    wholeNumber("radiation", preset.radiation), wholeNumber("matter", preset.matter),
    wholeNumber("lambda", preset.lambda), wholeNumber("hubble", preset.hubble_constant),
  ];
  if (age?.name !== preset.name || radiation === undefined || matter === undefined || lambda === undefined || hubble === undefined) {
    throw new Error(`${preset.name} has no age, or a number that the page can't show`);
  }
  const { name, source, link, published_age, published_age_error } = preset;
  return { name, source, link, publishedAge: `${published_age} ± ${published_age_error}`, age: { ...age, number },
    choice: { radiation, matter, lambda, hubble } };
});

export interface Verdict {
  readonly tile: Tile;
  /** Whether the page's own calculation shows the same fate as the proof. If it doesn't, the proof counts. */
  readonly agrees: boolean;
}

/** What the map says about a universe. On an edge between two tiles, a theorem goes before a tile without one. */
export function verdictOn(choice: Choice, universe: Universe, all: readonly Tile[] = tiles): Verdict {
  // Densities count ten-millionths. Both sides of each comparison are whole numbers below 2^53, so this is exact.
  const compare = (number: number, edge: number) => number * map.unit - edge * 10_000_000;
  const within = (number: number, [low, high]: Range) => compare(number, low) >= 0 && compare(number, high) <= 0;
  if (!within(choice.radiation, map.radiation)) throw new RangeError("the map doesn't cover so much radiation");
  // The upper end of Λ doesn't belong to a tile. See `Everywhere` in kernel/specs/Lib.antt.
  const around = all.filter((tile) =>
    within(choice.matter, tile.matter) && within(choice.lambda, tile.lambda) && compare(choice.lambda, tile.lambda[1]) < 0);
  const tile = around.find((one) => one.fate !== "undecided") ?? around[0];
  if (!tile) throw new RangeError("this universe isn't on the map");
  return { tile, agrees: tile.fate === "undecided" || tile.fate === fate(universe) };
}
