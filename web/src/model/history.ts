/**
 * How the size of a universe changes over time, for the page's preview. Tested, not proved.
 *
 * Time is measured from today, in Hubble times. With steps of time dt = a dη, the first Friedmann equation turns into
 * (da/dη)² = r + m a + k a² + l a⁴. The derivative of that is d²a/dη² = m/2 + k a + 2 l a³, without a root or a division.
 * So the solution runs smoothly through a turnaround and up to the Big Bang. It is written as a power series in η, one for
 * each step, and so is the time.
 */
import { bounced, curvature, fate, rateSquared, takeover, type Universe } from "./universe.ts";

/** What a universe is like at some time */
export interface State {
  /** It is infinite if it is more than a billion. */
  readonly size: number;
  /** The expansion rate. It is 1 today, and below 0 while the universe shrinks. */
  readonly rate: number;
}

export interface Moment extends State {
  readonly time: number;
}

/** A part of the time in which the universe grows. Its power series hold for η from `from` to `to`. */
interface Step {
  readonly sizes: readonly number[];
  readonly times: readonly number[];
  /** How fast these two rise with η */
  readonly slopes: readonly number[];
  readonly clock: readonly number[];
  readonly from: number;
  readonly to: number;
  /** The time at `to` */
  readonly until: number;
}

export interface History {
  /**
   * The curve from the Big Bang to the end, in the order of time. If there was no Big Bang, it begins at the last moment before
   * `since`, and if there is no end, it stops at the first one after `until`.
   */
  readonly moments: readonly Moment[];
  /** The way from size 0, or from the bounce, up to the turnaround, in the order of time */
  readonly steps: readonly Step[];
  /** How long ago the Big Bang was, if there was one */
  readonly age: number | undefined;
  /** When a universe without a Big Bang was smallest, if it ever shrank */
  readonly bounce: Moment | undefined;
  /** Where it nearly stood still in the past, if this calculation can't tell what was before that. Then it has neither of these two. */
  readonly still: number | undefined;
  /** When the universe is largest, if it turns back */
  readonly turnaround: Moment | undefined;
  /** When it is back at size 0. The way back takes as long as the way there. */
  readonly end: number | undefined;
}

/** The highest power of η in a series */
const ORDER = 24;
/** So many moments of each step go into the curves, and no step is longer than this. That makes them look smooth. */
const MOMENTS = 24;
const LONGEST = 0.5;
/** Nobody can see the steps this close to size 0. There they may get longer, or a universe with hardly any matter would take too many. */
const TINY = 0.01;
/**
 * Exactly on the border between two fates, a universe creeps towards a size and never gets there. Sooner or later, rounding would
 * push the curve away from it, to one side or the other. So the curve ends once speed and acceleration are this small.
 */
const CREEPING = 1e-7;
/**
 * On the way back, this is the border between a Big Bang and none. Next to it, a universe nearly stood still once. There the square of
 * its speed da/dη was close to 0, and rounding changes that by less than 1e-15. If it was below this number, that could change an age by
 * more than a thousandth, or even decide whether there was a Big Bang.
 */
const STILL = 3e-14;
/** Others take forever to get anywhere, in the future, or in the past if there is nothing but dark energy. */
const STEPS = 1000;
/**
 * With matter or radiation, the way back always ends: at the size 0, at the smallest size, or where the universe creeps. But with
 * hardly any matter, it can take more than 1,700 steps. So this limit is only a safeguard.
 */
const BACK = 5000;
/** Once a universe is a billion times as large as today, only dark energy is left, and its expansion rate doesn't change any more. */
const LARGEST = 1e9;

/** The size at which a universe with matter or radiation nearly stood still like that, if it did. Push and pull were equally strong there. */
function standstill(universe: Universe): number | undefined {
  const size = takeover(universe);
  return universe.lambda > 0 && size < 1 && Math.abs(rateSquared(universe, size)) * size ** 4 < STILL ? size : undefined;
}

/** The polynomial with these coefficients, at `x` */
function at(series: readonly number[], x: number): number {
  let sum = 0;
  for (let i = series.length - 1; i >= 0; i--) sum = sum * x + (series[i] ?? 0);
  return sum;
}

const slopeOf = (series: readonly number[]): number[] => series.slice(1).map((term, i) => term * (i + 1));

/** Without matter and radiation, a universe needs forever in η to come from size 0. So its series is one in the time itself, where a″ = Λa. */
const usesTime = (universe: Universe): boolean => universe.radiation + universe.matter === 0;

/** Size and time as power series in η, from a moment with this size, and this slope da/dη */
function expand(universe: Universe, size: number, slope: number, time: number): { sizes: number[]; times: number[] } {
  const [k, sizes, squares]: [number, number[], number[]] = [curvature(universe), [size, slope], []];
  if (usesTime(universe)) {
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

/** How far a series is exact, but for rounding. Or less, so that the curves look smooth */
function reach(universe: Universe, sizes: readonly number[], size: number, slope: number): number {
  const scale = 1e-17 * Math.max(1, size);
  // The same step of η takes more time in a larger universe. A step of the time itself is part of the time in which the size changes
  // much instead. That gets short towards the Big Bang. And dark energy bends the curves within a time of 1/√|Λ|.
  const bend = 1 / Math.sqrt(Math.abs(universe.lambda));
  const longer = usesTime(universe) ? Math.max(TINY, Math.min(size / slope, Math.max(Math.min(1, bend), bend / 4))) : Math.max(1, TINY / size);
  return Math.min(LONGEST * longer, ...[ORDER - 1, ORDER].map((n) => (scale / Math.abs(sizes[n] ?? 0)) ** (1 / n)));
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
  const [moments, steps]: [Moment[], Step[]] = [[], []];
  // Right after the Big Bang, rounding can make the size turn a little above 0. So a formula says whether it really did.
  const bang = direction < 0 && !bounced(universe);
  const still = direction < 0 && standstill(universe) !== undefined;
  let [size, slope, time] = [1, 1, 0];
  /** The expansion rate, from the size and its slope. In a step of η, the time goes by as fast as the size says. */
  const rateOf = (size: number, slope: number): number => slope / (usesTime(universe) ? size : size * size);
  const most = direction < 0 && universe.radiation + universe.matter > 0 ? BACK : STEPS;
  for (let i = 0; i < most && size < LARGEST && direction * (limit - time) > 0; i++) {
    const { sizes, times } = expand(universe, size, slope, time);
    if (still ? slope ** 2 < 4 * STILL : Math.max(Math.abs(slope), 2 * Math.abs(sizes[2] ?? 0)) < CREEPING * size) break;
    const slopes = slopeOf(sizes);
    const length = direction * reach(universe, sizes, size, slope);
    const step = (last: number): Step => {
      const [from, to] = [Math.min(0, last), Math.max(0, last)];
      return { sizes, times, slopes, clock: slopeOf(times), from, to, until: at(times, to) };
    };
    for (let j = 1; j <= MOMENTS; j++) {
      const [before, now] = [(length * (j - 1)) / MOMENTS, (length * j) / MOMENTS];
      // With hardly any radiation, the series reaches 0 and comes back almost at once. So this looks for the lowest point first.
      const [slope, size] = [at(slopes, now), at(sizes, now)];
      const turned = slope <= 0;
      const lowest = turned ? crossing((x) => at(slopes, x), before, now) : now;
      const gone = at(sizes, lowest) <= 0;
      if (turned || gone) {
        const last = gone ? crossing((x) => at(sizes, x), before, lowest) : lowest;
        const extreme = bang ? { time: at(times, last), size: 0, rate: Infinity } : { time: at(times, last), size: at(sizes, last), rate: 0 };
        return { moments: [...moments, extreme], steps: [...steps, step(last)], extreme };
      }
      moments.push({ time: at(times, now), size, rate: rateOf(size, slope) });
    }
    steps.push(step(length));
    [size, slope, time] = [at(sizes, length), at(slopes, length), at(times, length)];
    // With nothing but dark energy in flat space, a′ = a. Going back, the other solution of a″ = a grows, so rounding mustn't bring it in.
    if (usesTime(universe) && curvature(universe) === 0) slope = size;
  }
  return { moments, steps, extreme: undefined };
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
  const there = [...past.moments.toReversed(), { time: 0, size: 1, rate: 1 }, ...future.moments];
  const mirrored = (middle: Moment | undefined): Moment[] => (middle ? there.filter(({ time }) => time !== middle.time).toReversed()
    .map(({ time, size, rate }) => ({ time: 2 * middle.time - time, size, rate: -rate })) : []);
  const [first, last] = [age === undefined ? since : -Infinity, end ?? until];
  const moments = [...mirrored(bounce), ...there, ...mirrored(turnaround)].filter(({ time }, i, all) =>
    (all[i + 1]?.time ?? Infinity) >= first && (all[i - 1]?.time ?? -Infinity) <= last);
  return { moments, steps: [...past.steps.toReversed(), ...future.steps], age, bounce, still: standstill(universe), turnaround, end };
}

/** The expansion rate at η = `x` in a step, while the universe grows */
const rateIn = ({ sizes, slopes, clock }: Step, x: number): number => at(slopes, x) / (at(clock, x) * at(sizes, x));

/** What the universe is like at some time, or nothing if the curve doesn't go there */
export function stateAt({ moments, steps, age, bounce, turnaround, end }: History, time: number): State | undefined {
  // While the universe shrinks, this looks at the mirror image of the moment, when it grows.
  const middle = bounce && time < bounce.time ? bounce : turnaround && time > turnaround.time ? turnaround : undefined;
  const [here, sign] = middle ? [2 * middle.time - time, -1] : [time, 1];
  const latest = steps.at(-1);
  if (latest && here > latest.until && at(latest.sizes, latest.to) >= LARGEST) return { size: Infinity, rate: sign * rateIn(latest, latest.to) };
  if (!(time >= (moments[0]?.time ?? NaN) && time <= (moments.at(-1)?.time ?? NaN))) return undefined;
  if (time === end || here <= -(age ?? Infinity)) return { size: 0, rate: sign * Infinity };
  const step = steps.find(({ until }) => here <= until) ?? latest;
  if (!step) return undefined;
  // The time rises faster and faster with η. So if Newton's method starts at the later end, it only ever gets closer from that side,
  // until rounding stops it.
  let [x, next] = [Infinity, step.to];
  while (next < x) {
    x = next;
    next = Math.max(step.from, x - (at(step.times, x) - here) / at(step.clock, x));
  }
  return { size: at(step.sizes, x), rate: sign * rateIn(step, x) };
}

/** The size at some time, or nothing if the curve doesn't go there */
export const sizeAt = (story: History, time: number): number | undefined => stateAt(story, time)?.size;

/** When the universe has a size while it grows, or nothing if the curve doesn't get there */
export function timeOf({ moments, steps }: History, size: number): number | undefined {
  const step = steps.find(({ sizes, from, to }) => at(sizes, from) < size && size <= at(sizes, to));
  const time = step && at(step.times, crossing((x) => at(step.sizes, x) - size, step.from, step.to));
  return time !== undefined && time <= (moments.at(-1)?.time ?? NaN) ? time : undefined;
}
