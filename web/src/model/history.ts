/**
 * How the size of a universe changes over time, for the page's preview. Tested, not proved.
 *
 * Time is measured from today, in Hubble times. With steps of time dt = a dη, the first Friedmann equation turns into
 * (da/dη)² = r + m a + k a² + l a⁴. The derivative of that is d²a/dη² = m/2 + k a + 2 l a³, without a root or a division.
 * So the solution runs smoothly through a turnaround and up to the Big Bang. It is written as a power series in η, one for
 * each step, and so is the time.
 */
import { bounced, curvature, fate, type Universe } from "./universe.ts";

export interface Moment {
  readonly time: number;
  readonly size: number;
}

export interface History {
  /**
   * The curve from the Big Bang to the end, in the order of time. If there was no Big Bang, it begins at the last moment before
   * `since`, and if there is no end, it stops at the first one after `until`.
   */
  readonly moments: readonly Moment[];
  /** How long ago the Big Bang was, if there was one */
  readonly age: number | undefined;
  /** When a universe without a Big Bang was smallest, if it ever shrank */
  readonly bounce: Moment | undefined;
  /** When the universe is largest, if it turns back */
  readonly turnaround: Moment | undefined;
  /** When it is back at size 0. The way back takes as long as the way there. */
  readonly end: number | undefined;
}

/** The highest power of η in a series */
const ORDER = 24;
/** So many moments of each step go into the curve, and no step is longer than this. That makes it look smooth. */
const MOMENTS = 12;
const LONGEST = 0.5;
/** Nobody can see the steps below this size. There they may get longer, or a universe with hardly any matter would take too many. */
const TINY = 0.01;
/**
 * Exactly on the border between two fates, a universe creeps towards a size and never gets there. Sooner or later, rounding would
 * push the curve away from it, to one side or the other. So the curve ends once speed and acceleration are this small.
 */
const CREEPING = 1e-7;
/** Others take forever to get anywhere. */
const STEPS = 1000;

/** The polynomial with these coefficients, at `x` */
const at = (series: readonly number[], x: number): number => series.reduceRight((sum, term) => sum * x + term, 0);

const slopeOf = (series: readonly number[]): number[] => series.slice(1).map((term, i) => term * (i + 1));

/** Size and time as power series in η, from a moment with this size, and this slope da/dη */
function expand(universe: Universe, size: number, slope: number, time: number): { sizes: number[]; times: number[] } {
  const [k, sizes, squares]: [number, number[], number[]] = [curvature(universe), [size, slope], []];
  if (universe.radiation + universe.matter === 0 && k !== 0) {
    // An empty universe needs forever in η to come from size 0. So this series is one in the time itself, where a″ = Λa.
    for (let n = 0; n <= ORDER - 2; n++) sizes.push((universe.lambda * (sizes[n] ?? 0)) / ((n + 1) * (n + 2)));
    return { sizes, times: [time, 1] };
  }
  const product = (a: readonly number[], b: readonly number[], n: number): number => {
    let sum = 0;
    for (let i = 0; i <= n; i++) sum += (a[i] ?? 0) * (b[n - i] ?? 0);
    return sum;
  };
  for (let n = 0; n <= ORDER - 2; n++) {
    squares.push(product(sizes, sizes, n));
    const force = (n === 0 ? universe.matter / 2 : 0) + k * (sizes[n] ?? 0) + 2 * universe.lambda * product(sizes, squares, n);
    sizes.push(force / ((n + 1) * (n + 2)));
  }
  return { sizes, times: [time, ...sizes.map((term, n) => term / (n + 1))] };
}

/** How far a series is exact, but for rounding. Or less, so that the curve looks smooth */
function reach(sizes: readonly number[], size: number): number {
  const scale = 1e-17 * Math.max(1, size);
  return Math.min(LONGEST * Math.max(1, TINY / size), ...[ORDER - 1, ORDER].map((n) => (scale / Math.abs(sizes[n] ?? 0)) ** (1 / n)));
}

/** Where `f` changes its sign between `from` and `to` */
function crossing(f: (x: number) => number, from: number, to: number): number {
  const sign = Math.sign(f(from));
  for (let i = 0; i < 60; i++) {
    const middle = (from + to) / 2;
    if (Math.sign(f(middle)) === sign) from = middle;
    else to = middle;
  }
  return (from + to) / 2;
}

/**
 * Follows the universe from today into the future (1) or the past (-1), until the size is 0 or doesn't change any more. That
 * last moment is `extreme`. If there is none, it stops at the time `limit`.
 */
function follow(universe: Universe, direction: 1 | -1, limit: number) {
  const moments: Moment[] = [];
  // Right after the Big Bang, rounding can make the size turn a little above 0. So a formula says whether it really did.
  const bang = direction < 0 && !bounced(universe);
  let [size, slope, time] = [1, 1, 0];
  for (let i = 0; i < STEPS && direction * (limit - time) > 0; i++) {
    const { sizes, times } = expand(universe, size, slope, time);
    if (Math.max(Math.abs(slope), 2 * Math.abs(sizes[2] ?? 0)) < CREEPING * size) break;
    const slopes = slopeOf(sizes);
    const length = direction * reach(sizes, size);
    for (let j = 1; j <= MOMENTS; j++) {
      const [before, now] = [(length * (j - 1)) / MOMENTS, (length * j) / MOMENTS];
      // With hardly any radiation, the series reaches 0 and comes back almost at once. So this looks for the lowest point first.
      const turned = at(slopes, now) <= 0;
      const lowest = turned ? crossing((x) => at(slopes, x), before, now) : now;
      const gone = at(sizes, lowest) <= 0;
      if (turned || gone) {
        const last = gone ? crossing((x) => at(sizes, x), before, lowest) : lowest;
        const extreme = { time: at(times, last), size: bang ? 0 : at(sizes, last) };
        return { moments: [...moments, extreme], extreme };
      }
      moments.push({ time: at(times, now), size: at(sizes, now) });
    }
    [size, slope, time] = [at(sizes, length), at(slopes, length), at(times, length)];
  }
  return { moments, extreme: undefined };
}

/** The story of a universe. Only one without a Big Bang needs the time `since`, and only one without an end needs `until`. */
export function history(universe: Universe, since: number, until: number): History {
  const past = follow(universe, -1, -Infinity);
  const begin = past.extreme;
  const age = begin?.size === 0 ? -begin.time : undefined;
  const bounce = age === undefined ? begin : undefined;
  // What was before a bounce is the mirror image of what comes after it.
  const far = fate(universe) === "turns_back" ? Infinity : Math.max(until, bounce ? 2 * bounce.time - since : until);
  const future = follow(universe, 1, far);
  const turnaround = future.extreme;
  const end = age !== undefined && turnaround ? 2 * turnaround.time + age : undefined;
  const there = [...past.moments.toReversed(), { time: 0, size: 1 }, ...future.moments];
  const mirrored = (middle: Moment | undefined): Moment[] =>
    middle ? there.filter(({ time }) => time !== middle.time).toReversed().map(({ time, size }) => ({ time: 2 * middle.time - time, size })) : [];
  const [first, last] = [age === undefined ? since : -Infinity, end ?? until];
  const moments = [...mirrored(bounce), ...there, ...mirrored(turnaround)].filter(({ time }, i, all) =>
    (all[i + 1]?.time ?? Infinity) >= first && (all[i - 1]?.time ?? -Infinity) <= last);
  return { moments, age, bounce, turnaround, end };
}

/** The size at some time, or nothing if the curve doesn't go there */
export function sizeAt({ moments }: History, time: number): number | undefined {
  let [low, high] = [0, moments.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((moments[middle]?.time ?? 0) <= time) low = middle;
    else high = middle;
  }
  const [before, after] = [moments[low], moments[high]];
  if (!before || !after || time < before.time || time > after.time) return undefined;
  return before.size + ((time - before.time) / (after.time - before.time)) * (after.size - before.size);
}

/** When the universe first has a size while it grows */
export function timeOf({ moments }: History, size: number): number | undefined {
  const next = moments.findIndex((moment, i) => moment.size >= size && (moments[i - 1]?.size ?? Infinity) < size);
  const [before, after] = [moments[next - 1], moments[next]];
  return before && after ? before.time + ((size - before.size) / (after.size - before.size)) * (after.time - before.time) : undefined;
}
