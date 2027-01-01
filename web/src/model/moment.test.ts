import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Choice, RANGES, toUniverse } from "./choice.ts";
import { type Frame, frameOf } from "./frame.ts";
import { conditionsAt, nearestMoment, stepAt, stepsOf, TEMPERATURE } from "./moment.ts";
import { verdictOn } from "./results.ts";

/** Often with nothing or hardly anything of one kind, or next to a border, because there the calculation is most delicate */
const number = ([min, max]: readonly [number, number], ...delicate: number[]) =>
  fc.oneof(fc.constantFrom(0, 1, 10, ...delicate), fc.integer({ min, max }));
const anyChoice: fc.Arbitrary<Choice> = fc.record({
  matter: number(RANGES.matter, 10_000_000, 9_999_999, 10_000_001),
  lambda: number(RANGES.lambda, -1, 10_000_000, 9_999_999, 10_000_001),
  radiation: number(RANGES.radiation),
  hubble: fc.constant(7000),
});
/** What the page shows of a universe */
const frameFor = (choice: Choice): Frame => {
  const universe = toUniverse(choice);
  return frameOf(universe, verdictOn(choice, universe).tile.fate !== "undecided");
};

describe("the numbers of a moment", () => {
  test("are those of the sliders today, in every digit", () =>
    fc.assert(fc.property(anyChoice, (choice) => {
      const [universe, frame] = [toUniverse(choice), frameFor(choice)];
      const today = conditionsAt(universe, frame, 0);
      expect(today).toMatchObject({ ...universe, time: 0, size: 1, rate: 1, temperature: choice.radiation > 0 ? TEMPERATURE : undefined });
      expect(today?.age).toBe(frame.history.age);
    }), { numRuns: 1000 }));

  test("follow the size, and count the time since the beginning and until the end", () => {
    // Matter alone, twice as much as in flat space: at the turnaround it is π after the beginning and π before the end.
    const universe = { radiation: 0.0001, matter: 2, lambda: 0 };
    const frame = frameOf(universe, true);
    const now = conditionsAt(universe, frame, 2000);
    if (!now) throw new Error("this universe should still exist");
    expect(now.matter * now.size ** 3).toBeCloseTo(2, 12);
    expect(now.radiation * now.size ** 4).toBeCloseTo(0.0001, 15);
    expect((now.temperature ?? NaN) * now.size).toBeCloseTo(2.7255, 12);
    expect((now.age ?? NaN) + (now.left ?? NaN)).toBeCloseTo(2 * Math.PI, 2);
    expect(now.acceleration).toBeLessThan(0);
    expect(conditionsAt(universe, frame, 6000)).toBeUndefined();
    expect(conditionsAt({ ...universe, radiation: 0 }, frame, 2000)?.temperature).toBeUndefined();
  });

  test("have a time until the Big Crunch wherever it is proved, and only there", () =>
    fc.assert(fc.property(anyChoice, (choice) => {
      const universe = toUniverse(choice);
      const today = conditionsAt(universe, frameFor(choice), 0);
      expect(today?.left !== undefined).toBe(verdictOn(choice, universe).tile.fate === "turns_back");
    }), { numRuns: 2000, examples: [1, 98, 99].map((below) => [{ matter: 0, lambda: -below, radiation: 0, hubble: 7000 }]) }));

  test("are finite at both ends of the slider", () =>
    fc.assert(fc.property(anyChoice, (choice) => {
      const [universe, frame] = [toUniverse(choice), frameFor(choice)];
      const { first, last } = stepsOf(frame);
      for (const moment of [first, last]) {
        const { age = 0, left = 0, temperature = 0, ...others } = conditionsAt(universe, frame, moment) ?? { size: NaN };
        for (const value of [age, left, temperature, ...Object.values(others)]) expect(value).toSatisfy(Number.isFinite);
        expect(others.size).toBeGreaterThan(0);
        expect(age).toBeGreaterThanOrEqual(0);
        expect(left).toBeGreaterThanOrEqual(0);
      }
    }), { numRuns: 2000 }));
});

describe("the slider for the time", () => {
  test("has 500 to 1,250 round steps, with today among them, and never touches a beginning or an end", () =>
    fc.assert(fc.property(anyChoice, (choice) => {
      const frame = frameFor(choice);
      const { first, last, step } = stepsOf(frame);
      expect(String(step)).toMatch(/^[125]0*$/);
      for (const moment of [first, last]) expect(moment % step).toBeCloseTo(0, 12);
      expect((last - first) / step).toBeGreaterThan(495);
      expect((last - first) / step).toBeLessThan(1251);
      expect(first).toBeLessThanOrEqual(0);
      expect(last).toBeGreaterThan(0);
      const [before, after, room] = [first / 1000 - frame.since, frame.until - last / 1000, step / 2000 - 1e-9];
      expect(first === 0).toBe(frame.history.age !== undefined && 1000 * frame.history.age < 1.5 * step);
      if (first === 0) expect(frame.until - frame.since).toBeGreaterThanOrEqual(250);
      else expect(before).toBeGreaterThanOrEqual(frame.history.age === undefined ? -1e-9 : room);
      expect(after).toBeGreaterThanOrEqual(frame.history.end === frame.until ? room : -1e-9);
      for (const gap of [before, after]) expect(gap).toBeLessThan((1.5 * step) / 1000 + 1e-9);
    }), { numRuns: 2000, examples: [[{ matter: 0, lambda: -1, radiation: 1, hubble: 7000 }], [{ matter: 3e7, lambda: -1e7, radiation: 1000, hubble: 7000 }]] }));

  test("begins today if the whole past is shorter than one and a half steps", () => {
    const begins = (matter: number, lambda: number) => stepsOf(frameOf({ radiation: 0, matter, lambda }, true));
    // With matter alone, a universe lasts for π Ωm / (Ωm − 1)^1.5 Hubble times. Here these are 295 and 227, and it is 0.66 of them old.
    expect(begins(1.05, 0)).toMatchObject({ first: 0, step: 500 });
    expect(begins(1.06, 0)).toMatchObject({ first: -400, step: 200 });
    // This one lasts for 311, and it is 0.81 of them old.
    expect(begins(0.3, -0.0001)).toMatchObject({ first: -500, step: 500 });
  });

  test("shows the nearest moment that a universe has", () => {
    const steps = stepsOf(frameOf({ radiation: 0, matter: 2, lambda: 0 }, true));
    expect(steps).toEqual({ first: -560, last: 5700, step: 10 });
    expect([-9000, -565, -3, 0, 17, 9000].map((moment) => nearestMoment(moment, steps))).toEqual([-560, -560, -3, 0, 17, 5700]);
  });

  test("has a step for every place on the chart, and it is never more than one step away", () =>
    fc.assert(fc.property(anyChoice, fc.double({ min: 0, max: 1, noNaN: true }), (choice, part) => {
      const frame = frameFor(choice);
      const steps = stepsOf(frame);
      const place = 1000 * (frame.since + part * (frame.until - frame.since));
      const moment = stepAt(place, steps);
      expect(moment).toBeGreaterThanOrEqual(steps.first);
      expect(moment).toBeLessThanOrEqual(steps.last);
      expect(Math.abs(moment) % steps.step).toBe(0);
      expect(Math.abs(moment - place)).toBeLessThan(steps.last === moment || steps.first === moment ? 1.5 * steps.step + 1e-6 : 0.5 * steps.step + 1e-6);
    }), { numRuns: 1000 }));
});
