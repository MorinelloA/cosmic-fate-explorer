/** The universe behind the grey curves, to compare the chosen one with. Tested, not proved. */
import { type Choice, decimal, toUniverse } from "./choice.ts";
import { AROUND, type Frame } from "./frame.ts";
import { type History, history, type State, stateAt } from "./history.ts";

/** The part of a universe's story that is on the charts, in its own Hubble times from today */
export interface Story {
  readonly history: History;
  readonly since: number;
  readonly until: number;
  /** So many of its Hubble times are as long as one on the charts. */
  readonly pace: number;
}

/** Another universe on the charts of the chosen one. It has a Hubble constant of its own, so its Hubble times aren't as long. */
export interface Other extends Story {
  readonly hubbleConstant: number;
}

/**
 * Puts another universe on the charts of the chosen one, over the same years. `whole` says whether its fate is proved. If it isn't,
 * the page shows no more of its future than on its own charts, since the curve could show the wrong fate.
 */
export function beside({ since, until }: Frame, hubbleConstant: number, other: Choice, whole: boolean): Other {
  const its = decimal("hubble", other);
  const pace = its / hubbleConstant;
  const last = whole ? until * pace : Math.min(until * pace, AROUND);
  const story = history(toUniverse(other), since * pace, last);
  // A universe that shrank first has always been there. Any other one begins where its curve does. That is the Big Bang. But right at the
  // border between having one and not, it is the earliest moment that the page can calculate.
  const begin = story.bounce ? -Infinity : story.moments[0]?.time ?? 0;
  return {
    history: story,
    since: Math.max(since * pace, begin),
    until: Math.min(last, story.end ?? Infinity),
    pace,
    hubbleConstant: its,
  };
}

/** What a universe is like at a time on the charts, or nothing if it isn't there then */
export function stateOf({ history, since, until, pace }: Story, time: number): State | undefined {
  const own = time * pace;
  // The product is rounded. So it can lie just outside, where it should be the beginning or the end itself.
  const end = [since, until].find((one) => Math.abs(own - one) < 1e-12 * Math.abs(one));
  return end !== undefined || (own > since && own < until) ? stateAt(history, end ?? own) : undefined;
}
