/**
 * Prints what the page says about 1,000 random universes, each at three random moments, for the comparison in validation/check.py.
 *
 *     node web/validate/moments.ts > moments.json
 */
import { RANGES, toUniverse } from "../src/model/choice.ts";
import { frameOf } from "../src/model/frame.ts";
import { conditionsAt, stepsOf } from "../src/model/moment.ts";
import { verdictOn } from "../src/model/results.ts";

/** The same whole numbers each time. The two constants are from "Numerical Recipes". */
let seed = 2026;
function random([low, high]: readonly [number, number]): number {
  seed = (seed * 1664525 + 1013904223) % 2 ** 32;
  return low + Math.floor((seed / 2 ** 32) * (high - low + 1));
}

const rows: object[] = [];
while (rows.length < 1000) {
  const choice = { matter: random(RANGES.matter), lambda: random(RANGES.lambda), radiation: random(RANGES.radiation), hubble: 7000 };
  const universe = toUniverse(choice);
  // Next to the border between two fates, rounding decides over the future. There the page says that it may be wrong.
  if (verdictOn(choice, universe).tile.fate === "undecided") continue;
  const frame = frameOf(universe, true);
  const { first, last } = stepsOf(frame);
  rows.push({ universe, moments: [1, 2, 3].map(() => conditionsAt(universe, frame, random([first, last]))) });
}
console.log(JSON.stringify(rows));
