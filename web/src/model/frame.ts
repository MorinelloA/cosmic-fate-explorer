/** The stretch of time that the page shows, and numbers in words. */
import { type History, history, sizeAt } from "./history.ts";
import type { Universe } from "./universe.ts";

export interface Frame {
  readonly history: History;
  /** From the Big Bang to the end, in Hubble times from today */
  readonly since: number;
  readonly until: number;
  /** The largest size in that time */
  readonly tallest: number;
  /** Whether the universe shrinks in some of it */
  readonly shrinks: boolean;
}

/** So many Hubble times are shown before today if there was no beginning, and after today if there is no end. */
export const AROUND = 1.5;

/** Next to the border between two fates, the end can be a million Hubble times away. So `whole` says whether to go that far. */
export function frameOf(universe: Universe, whole: boolean): Frame {
  const story = history(universe, -AROUND, AROUND);
  const since = story.age === undefined ? -AROUND : -story.age;
  const until = (whole ? story.end : undefined) ?? AROUND;
  const seen = within({ until, tallest: Infinity }, story);
  const tallest = Math.max(sizeAt(story, until) ?? 0, ...seen.moments.filter(({ time }) => time <= until).map(({ size }) => size));
  const shrinks = (story.bounce?.time ?? -Infinity) > since || (story.turnaround?.time ?? Infinity) < until;
  return { history: seen, since, until, tallest, shrinks };
}

/** A curve up to the first moment outside of a frame. A size is outside if it is clearly larger than all that belong there. */
export function within({ until, tallest }: Pick<Frame, "until" | "tallest">, story: History): History {
  const beyond = story.moments.findIndex(({ time, size }) => time > until || size > 1.1 * tallest);
  return beyond < 0 ? story : { ...story, moments: story.moments.slice(0, beyond + 1) };
}

/** The largest round number, like 1, 2, 5, 10 or 20, that isn't above this one */
export function roundBelow(number: number): number {
  const power = 10 ** Math.floor(Math.log10(number));
  return ([5, 2].find((n) => n * power <= number) ?? 1) * power;
}

/** About `count` round numbers between two others */
export function ticks(from: number, to: number, count: number): number[] {
  const step = roundBelow((to - from) / count);
  const first = Math.ceil(from / step - 1e-9);
  return Array.from({ length: Math.floor(to / step + 1e-9) - first + 1 }, (_, i) => (first + i) * step);
}

/** How many billion years a Hubble time has, if the Hubble constant is 1 km/s per megaparsec. A megaparsec has 3.0857e19 km. */
const BILLION_YEARS = 3.0856775814913673e19 / (365.25 * 86_400 * 1e9);

export const inBillionYears = (hubbleTimes: number, hubbleConstant: number): number => (hubbleTimes * BILLION_YEARS) / hubbleConstant;

const rounded = new Intl.NumberFormat("en", { maximumSignificantDigits: 3 });

/** With three digits, since the page's own calculation is there to give an idea */
export const short = (number: number): string => rounded.format(number);

const thousandths = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

/**
 * A size, as a multiple of today's. The proved bounds for the size at which a universe turns back are whole thousandths, up to
 * 65.535. With as many places, the page's own numbers never look as if they lay outside of them.
 */
export const multiple = (size: number): string =>
  size === Infinity ? "more than a billion" : size < 1 || size >= 66 ? short(size) : thousandths.format(size);

/** An expansion rate in km/s per megaparsec. Today's is the Hubble constant itself, with all its digits. */
export function perMegaparsec(rate: number, hubbleConstant: number): string {
  // With dark energy alone, it can have that value at all times, but for rounding.
  if (Math.abs(rate - 1) < 1e-9) return hubbleConstant.toFixed(2);
  // In the middle of its chart, a universe that turns back is largest. Rounding would leave a rate there with many zeros.
  return Math.abs(rate) < 1e-12 ? "0" : short(rate * hubbleConstant).replace("-", "−");
}

export function years(billions: number): string {
  if (billions >= 1000) return `${short(billions / 1000)} trillion years`;
  return billions >= 1 ? `${short(billions)} billion years` : `${short(billions * 1000)} million years`;
}
