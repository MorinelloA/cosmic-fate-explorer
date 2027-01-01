/** What the two charts show: the size of a universe over time, and its expansion rate. Tested, not proved. */
import { type Frame, roundBelow, short, ticks } from "./frame.ts";
import type { State } from "./history.ts";
import { type Other, stateOf, type Story } from "./other.ts";

export interface Point {
  /** In Hubble times of the chosen universe, from today */
  readonly time: number;
  readonly value: number;
}

/** A number that changes over time */
export interface Curve {
  /** So many that straight lines between them look like the curve, in the order of time */
  readonly points: readonly Point[];
  /** Its value at some time, or nothing if the curve doesn't go there */
  readonly at: (time: number) => number | undefined;
}

export interface Graph {
  readonly curve: Curve;
  /** The same for the universe to compare with */
  readonly other: Curve | undefined;
  /** The lowest and the highest value on the chart */
  readonly from: number;
  readonly to: number;
  /** The values that have a line, and what stands beside it. Where there is no room for that, it is something shorter. */
  readonly levels: readonly { readonly value: number; readonly text: string; readonly brief?: string }[];
}

/** Nobody can draw an infinite number. So a curve that leaves the chart goes on well outside of it. */
const drawn = (value: number, to: number): number => Math.min(4 * to, Math.max(-4 * to, value));

/** How one number of a universe changes over time, on a chart that goes up to `to` */
function curveOf(story: Story, to: number, pick: (state: State) => number): Curve {
  const { history, since, until, pace } = story;
  const at = (time: number) => {
    const state = stateOf(story, time);
    return state && pick(state);
  };
  const inside = history.moments.filter(({ time }) => time > since && time < until);
  const points = [
    { time: since / pace, value: at(since / pace) ?? 0 },
    ...inside.map((moment) => ({ time: moment.time / pace, value: pick(moment) })),
    { time: until / pace, value: at(until / pace) ?? 0 },
  ];
  return { points: points.map(({ time, value }) => ({ time, value: drawn(value, to) })), at };
}

export function sizesOf(frame: Frame, other?: Other | undefined): Graph {
  const { tallest } = frame;
  const to = 1.02 * tallest;
  return {
    curve: curveOf({ ...frame, pace: 1 }, to, ({ size }) => size),
    other: other && curveOf(other, to, ({ size }) => size),
    from: 0,
    to,
    levels: ticks(0, tallest, 3).filter((size) => size > 0)
      .map((size) => ({ value: size, text: size === 1 ? "today’s size" : `${short(size)} ×`, brief: `${short(size)} ×` })),
  };
}

/** Whether a universe shrinks in some of the time on the charts */
const shrinks = ({ history: { bounce, turnaround }, since, until }: Story): boolean =>
  (bounce?.time ?? -Infinity) > since || (turnaround?.time ?? Infinity) < until;

/**
 * The expansion rate, in units of today's. It has no limit at the Big Bang and at the Big Crunch, so the chart can't show all of it.
 *
 * From today on, none on the map gets above √3, and 2 leaves room for that. But a universe that lasts long grows slowly for most of
 * its life, and next to its rate today, nobody could see when that reaches 0. So the scale goes with the length of its life.
 */
export function ratesOf(frame: Frame, hubbleConstant: number, other?: Other | undefined): Graph {
  const { history, since, until } = frame;
  const to = history.end === until ? Math.min(2, 8 / (until - since)) : 2;
  const story = { ...frame, pace: 1 };
  const below = shrinks(story) || (other !== undefined && shrinks(other));
  // With more lines, their labels would touch each other.
  const highest = to * hubbleConstant;
  const levels = below ? [-1, 0, 1].map((n) => n * roundBelow(0.7 * highest)) : ticks(0, 0.85 * highest, 1.7);
  return {
    curve: curveOf(story, to, ({ rate }) => rate),
    other: other && curveOf(other, to, ({ rate }) => rate * other.pace),
    from: below ? -to : 0,
    to,
    levels: levels.map((rate) => ({ value: rate / hubbleConstant, text: short(rate).replace("-", "−") })),
  };
}
