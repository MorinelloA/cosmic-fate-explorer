/**
 * The equations of docs/claims.md in floating-point numbers, for the page and for the proposer. Nothing here is proved, so
 * nothing here may be shown as proved.
 *
 * Densities are fractions of today's critical density, sizes are 1 today, and times are in Hubble times.
 */
export interface Universe {
  readonly radiation: number;
  readonly matter: number;
  readonly lambda: number;
}

export type Fate = "expands_forever" | "turns_back" | "neither";

/** What the three densities leave of 1. Below zero, space is closed. */
export const curvature = ({ radiation, matter, lambda }: Universe): number => 1 - radiation - matter - lambda;

/** The square of the expansion rate at the size `a`, `E²` in kernel/specs/Lib.antt */
export const rateSquared = (universe: Universe, a: number): number =>
  ((universe.radiation / a + universe.matter) / a + curvature(universe)) / (a * a) + universe.lambda;

/** How fast the growth speeds up, divided by the size `a`. Also `acceleration` in kernel/specs/Lib.antt */
export const acceleration = ({ radiation, matter, lambda }: Universe, a: number): number =>
  lambda - (matter / 2 + radiation / a) / (a * a * a);

/** The size at which Λ above zero takes over, so that the growth speeds up from there on */
export function takeover(universe: Universe): number {
  const { radiation, matter, lambda } = universe;
  let [low, high] = [0, Math.cbrt(matter / lambda) + Math.sqrt(Math.sqrt((2 * radiation) / lambda))];
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (acceleration(universe, middle) < 0) low = middle;
    else high = middle;
  }
  return high;
}

/**
 * The size at which the expansion rate is lowest. In open and flat space it falls forever, and this is infinite.
 *
 * There the slope of E² is 0, so 2k a² + 3m a + 4r = 0, with the curvature k below zero.
 */
export function slowestSize(universe: Universe): number {
  const { radiation, matter } = universe;
  const k = curvature(universe);
  return k < 0 ? (3 * matter + Math.sqrt(9 * matter * matter - 32 * radiation * k)) / (-4 * k) : Infinity;
}

/** Whether the size was never 0. At some size below today's, E² would be negative, so the universe can't have come from there. */
export function bounced(universe: Universe): boolean {
  const slowest = slowestSize(universe);
  // Without radiation and matter, that size is 0 in closed space, where E² has no lower limit.
  return slowest === 0 || (slowest < 1 && rateSquared(universe, slowest) < 0);
}

/** What becomes of a universe. Next to a border between two fates, rounding can give the wrong one. */
export function fate(universe: Universe): Fate {
  if (universe.lambda < 0) return "turns_back";
  const slowest = slowestSize(universe);
  // An infinite size means open or flat space. One of at most 1 means that the rate has been rising since before today.
  if (slowest === Infinity || slowest <= 1) return "expands_forever";
  const lowest = rateSquared(universe, slowest);
  return lowest > 0 ? "expands_forever" : lowest < 0 ? "turns_back" : "neither";
}
