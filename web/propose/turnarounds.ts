import { rateSquared, slowestSize, type Universe } from "../src/model/universe.ts";
import { cutUp, type Place } from "./cuts.ts";
import { ask } from "./kernel.ts";

/** Each universe in this tile turns back at a size between `low` and `high` thousandths of today's. */
export interface TurnaroundTile extends Place {
  readonly low: number;
  readonly high: number;
}

export interface TurnaroundMap extends Place {
  /** Densities are whole numbers of 1/`unit`. */
  readonly unit: number;
  readonly radiation: readonly [number, number];
  readonly tiles: readonly TurnaroundTile[];
}

const UNIT = 10_000;
/** The step of the sliders on the page */
const STEP = 50;
const RADIATION = [0, 1] as const;
const MAP: Place = { matter: [0, 3 * UNIT], lambda: [-UNIT, 3 * UNIT] };
const CLOSE = 0.05;
/** The kernel takes no larger number of thousandths. */
const LARGEST = 2 ** 16 - 1;

/** The size at which the expansion of a universe stops, or infinity if it never does or only later than the kernel can say. */
export function stopOf(universe: Universe): number {
  // E² falls until this size, so if it isn't below 0 there, it never is.
  const slowest = Math.min(slowestSize(universe), LARGEST / 1000);
  if (slowest <= 1 || !(rateSquared(universe, slowest) < 0)) return Infinity;
  let [low, high] = [1, slowest];
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (rateSquared(universe, middle) < 0) high = middle;
    else low = middle;
  }
  return high;
}

/** The universes in a place that turn back first and last */
function ends({ matter, lambda }: Place): [number, number] {
  const stop = (r: number, m: number, l: number) => stopOf({ radiation: r / UNIT, matter: m / UNIT, lambda: l / UNIT });
  return [stop(RADIATION[1], matter[1], lambda[0]), stop(RADIATION[0], matter[0], lambda[1])];
}

/** Finds bounds for the size at which a universe turns back, for nearly every one on the map that does. */
export function drawTurnarounds(kernel: readonly string[]): TurnaroundMap {
  const tiles = cutUp<{ low: number; high: number }>(MAP, {
    step: STEP,
    close: CLOSE,
    hopeless: (place) => ends(place)[0] === Infinity,
    ask: (places) => {
      const tries = places.map((place) => {
        const [first, last] = ends(place);
        // Rounded away from each other, and today's size is the least that the kernel takes
        return { low: Math.max(1000, Math.ceil(1000 * first) - 1), high: Math.floor(1000 * last) + 1 };
      });
      const possible = places.flatMap((_, i) => ((tries[i]?.high ?? Infinity) <= LARGEST ? [i] : []));
      const answers = ask(kernel, possible.map((i) => {
        const [{ matter, lambda }, { low, high }] = [places[i], tries[i]] as [Place, { low: number; high: number }];
        return ["turns_between", UNIT, ...RADIATION, ...matter, ...lambda, low, high].join(" ");
      }));
      const said = new Set(possible.filter((_, i) => answers[i] === "yes"));
      return tries.map((bounds, i) => (said.has(i) ? { bounds, gap: bounds.high / bounds.low - 1 } : undefined));
    },
  });
  return { unit: UNIT, radiation: RADIATION, ...MAP, tiles };
}
