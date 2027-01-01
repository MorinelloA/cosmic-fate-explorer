/** What a universe is like at one moment, and the steps of the slider for the time. Tested, not proved. */
import { type Frame, roundBelow } from "./frame.ts";
import { stateAt } from "./history.ts";
import { acceleration, type Universe } from "./universe.ts";

/** A moment counts thousandths of a Hubble time from today. So today is exactly 0. */
export const PER_HUBBLE_TIME = 1000;

/** The temperature of the background light today, in kelvins. It is measured, see docs/science.md. */
export const TEMPERATURE = 2.7255;

export interface Conditions {
  /** In Hubble times from today */
  readonly time: number;
  readonly size: number;
  /** The expansion rate. It is 1 today, and below 0 while the universe shrinks. */
  readonly rate: number;
  /** How fast the growth speeds up, divided by the size. It is below 0 if the growth slows down, or the shrinking speeds up. */
  readonly acceleration: number;
  /** The densities, as fractions of today's critical density */
  readonly radiation: number;
  readonly matter: number;
  readonly lambda: number;
  /** In kelvins, if there is any radiation */
  readonly temperature: number | undefined;
  /** How long ago the Big Bang was, if there was one */
  readonly age: number | undefined;
  /** The time until the Big Crunch, if the page shows one */
  readonly left: number | undefined;
}

/** Everything that the page says about a moment, or nothing if this universe doesn't have it */
export function conditionsAt(universe: Universe, { history, until }: Frame, moment: number): Conditions | undefined {
  const time = moment / PER_HUBBLE_TIME;
  const state = stateAt(history, time);
  if (!state) return undefined;
  const { size, rate } = state;
  return {
    time,
    size,
    rate,
    acceleration: acceleration(universe, size),
    radiation: universe.radiation / size ** 4,
    matter: universe.matter / size ** 3,
    lambda: universe.lambda,
    temperature: universe.radiation > 0 ? TEMPERATURE / size : undefined,
    age: history.age === undefined ? undefined : time + history.age,
    left: history.end === until ? until - time : undefined,
  };
}

/** The first and the last moment of the slider, and the step between two */
export interface Steps {
  readonly first: number;
  readonly last: number;
  readonly step: number;
}

/**
 * About 500 to 1,250 round steps, and today is one of them. They stop shortly before the Big Bang and the Big Crunch. There the
 * equations end, and the densities would be infinite. If the whole past is shorter than one and a half steps, the first moment is
 * today. Only a universe that lasts for 250 Hubble times or more has such long steps.
 */
export function stepsOf({ history, since, until }: Frame): Steps {
  const step = roundBelow((PER_HUBBLE_TIME * (until - since)) / 500);
  const [from, to] = [(PER_HUBBLE_TIME * since) / step, (PER_HUBBLE_TIME * until) / step];
  return {
    // Adding 0 turns -0 into 0.
    first: Math.min(0, step * Math.ceil(history.age === undefined ? from : from + 0.5)) + 0,
    last: step * Math.floor(history.end === until ? to - 0.5 : to),
    step,
  };
}

/** This moment, or the nearest one on the slider if the universe hasn't begun yet, or is already over */
export const nearestMoment = (moment: number, { first, last }: Steps): number => Math.min(last, Math.max(first, moment));

/** The step of the slider that is nearest to a moment */
export const stepAt = (moment: number, steps: Steps): number => nearestMoment(Math.round(moment / steps.step) * steps.step, steps);
