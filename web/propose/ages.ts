import { bounced } from "../src/model/universe.ts";
import { cutUp, type Place } from "./cuts.ts";
import { ask } from "./kernel.ts";

/** The most that the kernel takes for one universe. More strips bring the two bounds closer together. */
const STRIPS = 65_535;

/** Densities as decimals, such as "0.3153", because those are exact. */
export interface Preset {
  readonly name: string;
  readonly radiation: string;
  readonly matter: string;
  readonly lambda: string;
}

/** An age between `low` and `high` billionths of a Hubble time, and the question that the kernel answered with them. */
export interface Age {
  readonly name: string;
  readonly question: string;
  readonly low: number;
  readonly high: number;
}

/** Decimals as whole numbers of 1/`unit`, with the smallest power of ten that does for all of them */
export function wholeNumbers(decimals: readonly string[]): { unit: number; numbers: number[] } {
  const parts = decimals.map((decimal) => /^(-?\d+)(?:\.(\d+))?$/.exec(decimal));
  const places = Math.max(...parts.map((part) => part?.[2]?.length ?? 0));
  const numbers = parts.map((part, i) => {
    if (!part) throw new Error(`This isn't a decimal number: ${decimals[i]}`);
    return Number(part[1] + (part[2] ?? "").padEnd(places, "0"));
  });
  return { unit: 10 ** places, numbers };
}

export function findAges(kernel: readonly string[], presets: readonly Preset[]): Age[] {
  const questions = presets.map(({ radiation, matter, lambda }) => {
    const { unit, numbers } = wholeNumbers([radiation, matter, lambda]);
    return ["age", unit, ...numbers, STRIPS].join(" ");
  });
  const answers = ask(kernel, questions);
  return presets.map(({ name }, i) => {
    const [low = NaN, high = NaN] = (answers[i] ?? "").split(" ").map(Number);
    if (!(low <= high)) throw new Error(`The kernel has no age for ${name}: ${answers[i]}`);
    return { name, question: questions[i] ?? "", low, high };
  });
}

/** Four whole numbers, for 1, radiation, matter and Λ. They stand for a sum, see `height` in kernel/specs/Lib.antt. */
export type Plane = readonly [number, number, number, number];

/** The age of each universe in this tile lies between the two sums. */
export interface AgeTile extends Place {
  readonly low: Plane;
  readonly high: Plane;
}

export interface AgeMap extends Place {
  /** Densities are whole numbers of 1/`unit`. */
  readonly unit: number;
  readonly radiation: readonly [number, number];
  readonly strips: number;
  readonly tiles: readonly AgeTile[];
}

const UNIT = 10_000;
/** The step of the sliders on the page */
const STEP = 50;
const RADIATION = [0, 1] as const;
/** The part of the map where universes have matter */
const MAP: Place = { matter: [STEP, 3 * UNIT], lambda: [-UNIT, 3 * UNIT] };
/** So many strips for each tile. With more of them, the tiles wouldn't get much larger. */
const STRIPS_OF_A_TILE = 128;
const CLOSE = 0.003;

/** The sum for a universe, in parts of 1/(1,000,000 · `UNIT`). It is exact, since all numbers here are whole and below 2^53. */
const height = ([one, r, m, l]: Plane, radiation: number, matter: number, lambda: number): number =>
  one * UNIT + r * radiation + m * matter + l * lambda;

/** The largest gap between two planes over a place. It is at a corner, since it is a quotient of two sums. */
function gapOf(low: Plane, high: Plane, { matter, lambda }: Place): number {
  const corners = RADIATION.flatMap((r) => matter.flatMap((m) => lambda.map((l) => [height(low, r, m, l), height(high, r, m, l)])));
  return Math.max(...corners.map(([from = 0, to = 0]) => (from > 0 ? (to - from) / from : Infinity)));
}

/** Finds bounds for the age of nearly every universe on the map that had a Big Bang. */
export function drawAges(kernel: readonly string[]): AgeMap {
  const tiles = cutUp<{ low: Plane; high: Plane }>(MAP, {
    step: STEP,
    close: CLOSE,
    // With more matter or radiation and less dark energy, there is more likely to have been a Big Bang.
    hopeless: ({ matter, lambda }) => bounced({ radiation: RADIATION[1] / UNIT, matter: matter[1] / UNIT, lambda: lambda[0] / UNIT }),
    ask: (places) => {
      const answers = ask(kernel, places.map(({ matter, lambda }) =>
        ["ages", UNIT, ...RADIATION, ...matter, ...lambda, STRIPS_OF_A_TILE].join(" ")));
      return places.map((place, i) => {
        if (answers[i] === "none") return undefined;
        const [a = NaN, b = NaN, c = NaN, d = NaN, e = NaN, f = NaN, g = NaN, h = NaN] = (answers[i] ?? "").split(" ").map(Number);
        const bounds = { low: [a, b, c, d], high: [e, f, g, h] } as const;
        return { bounds, gap: gapOf(bounds.low, bounds.high, place) };
      });
    },
  });
  return { unit: UNIT, radiation: RADIATION, ...MAP, strips: STRIPS_OF_A_TILE, tiles };
}
