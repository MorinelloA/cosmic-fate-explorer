/** What the two charts show: the size of a universe over time, and its expansion rate. Tested, not proved. */
import { type Frame, roundBelow, short, ticks } from "./frame.ts";
import { type History, type Moment, sizeAt, stateAt, timeOf } from "./history.ts";

export interface Point {
  /** In Hubble times from today */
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
  /** The lowest and the highest value on the chart */
  readonly from: number;
  readonly to: number;
  /** The values that have a line, and what stands beside it */
  readonly levels: readonly { readonly value: number; readonly text: string }[];
  /** A curve to compare with, its name, and when it leaves the chart at the top */
  readonly other?: (Curve & { readonly name: string; readonly leaves: number | undefined }) | undefined;
}

/** Another universe to compare with, one that always grows, and its name */
export interface Other {
  readonly history: History;
  readonly name: string;
}

const sizes = (history: History): Curve => ({
  points: history.moments.map(({ time, size }: Moment) => ({ time, value: size })),
  at: (time) => sizeAt(history, time),
});

export function sizesOf({ history, tallest }: Frame, other: Other | undefined): Graph {
  const to = 1.02 * tallest;
  return {
    curve: sizes(history),
    from: 0,
    to,
    levels: ticks(0, tallest, 3).filter((size) => size > 0)
      .map((size) => ({ value: size, text: size === 1 ? "today’s size" : `${short(size)} ×` })),
    other: other && { ...sizes(other.history), name: other.name, leaves: timeOf(other.history, to) },
  };
}

/** With so many equal steps of time, the curve of the rate looks smooth. */
const STEPS = 400;

/**
 * The expansion rate, in units of today's. It has no limit at the Big Bang and at the Big Crunch, so the chart can't show all of it.
 *
 * From today on, none on the map gets above √3, and 2 leaves room for that. But a universe that lasts long grows slowly for most of
 * its life, and next to its rate today, nobody could see when that reaches 0. So the scale goes with the length of its life.
 */
export function ratesOf({ history, since, until, shrinks }: Frame, hubbleConstant: number): Graph {
  const to = history.end === until ? Math.min(2, 8 / (until - since)) : 2;
  const from = shrinks ? -to : 0;
  const at = (time: number) => stateAt(history, time)?.rate;
  const times = Array.from({ length: STEPS + 1 }, (_, i) => (i < STEPS ? since + (i / STEPS) * (until - since) : until));
  // The curve is exactly 0 when the universe is largest, or smallest. So that moment takes the place of the nearest step.
  const extreme = (history.bounce ?? history.turnaround)?.time;
  if (shrinks && extreme !== undefined) {
    times[Math.min(STEPS - 1, Math.max(1, Math.round((STEPS * (extreme - since)) / (until - since))))] = extreme;
  }
  // Nobody can draw an infinite rate. So the curve ends well outside of the chart.
  const value = (time: number) => (time === extreme ? 0 : Math.min(4 * to, Math.max(-4 * to, at(time) ?? 0)));
  // With more lines, their labels would touch each other.
  const highest = to * hubbleConstant;
  const rates = shrinks ? [-1, 0, 1].map((n) => n * roundBelow(0.7 * highest)) : ticks(0, 0.85 * highest, 1.7);
  return {
    curve: { points: times.map((time) => ({ time, value: value(time) })), at },
    from,
    to,
    levels: rates.map((rate) => ({ value: rate / hubbleConstant, text: short(rate).replace("-", "−") })),
  };
}
