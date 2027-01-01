import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { history, stateAt, timeOf } from "./history.ts";
import { acceleration, curvature, fate, rateSquared, slowestSize, takeover, type Universe } from "./universe.ts";

const universe = (matter: number, lambda: number, radiation = 0): Universe => ({ radiation, matter, lambda });
const flat = (matter: number, radiation = 0): Universe => universe(matter, 1 - matter - radiation, radiation);

describe("V4: known solutions", () => {
  // The equations are in docs/science.md. Each row has the age, the largest size, and when the universe has it, from today.
  const { PI, acos, acosh, asin, asinh, atan, sqrt } = Math;
  const open = (m: number) => 1 / (1 - m) - (m / (2 * (1 - m) ** 1.5)) * acosh(2 / m - 1);
  test.each<[string, Universe, number, number?, number?]>([
    ["matter alone", flat(1), 2 / 3],
    ["radiation alone", flat(0, 1), 1 / 2],
    ["nothing at all", universe(0, 0), 1],
    ["matter and Λ, flat", flat(0.3), (2 / (3 * sqrt(0.7))) * asinh(sqrt(0.7 / 0.3))],
    ["little matter, open", universe(0.3, 0), open(0.3)],
    ["much matter, closed", universe(2, 0), PI / 2 - 1, 2, PI / 2 + 1],
    ["matter and radiation, flat", flat(0.3, 0.7), 0.528326201094],
    ["matter and radiation, closed", universe(2, 0, 0.5), 0.482249643765, 1.548583770355, 1.792968617585 - 0.482249643765],
    ["matter and negative Λ, flat", flat(1.3), (2 / (3 * sqrt(0.3))) * asin(sqrt(0.3 / 1.3)), (1.3 / 0.3) ** (1 / 3), 3.823824806 / 2 - 0.60991099283],
    ["Λ alone, open", universe(0, 0.5), asinh(1) / sqrt(0.5)],
    ["negative Λ alone", universe(0, -0.5), asin(sqrt(1 / 3)) / sqrt(0.5), sqrt(3), acos(sqrt(1 / 3)) / sqrt(0.5)],
    ["hardly any negative Λ alone", universe(0, -1e-6), 1000 * atan(0.001), sqrt(1e6 + 1), 1000 * (PI / 2 - atan(0.001))],
  ])("%s", (_, some, age, largest, when) => {
    const { age: found, turnaround, end } = history(some, 0, 0);
    expect(found).toBeCloseTo(age, 11);
    if (largest === undefined || when === undefined) {
      expect(turnaround).toBeUndefined();
      expect(end).toBeUndefined();
    } else {
      expect(turnaround?.size).toBeCloseTo(largest, 10);
      expect(turnaround?.time).toBeCloseTo(when, 8);
      expect(end).toBeCloseTo(2 * when + age, 8);
    }
  });

  test.each<[string, Universe, (time: number) => number]>([
    ["matter alone", flat(1), (t) => (1 + 1.5 * t) ** (2 / 3)],
    ["radiation alone", flat(0, 1), (t) => Math.sqrt(1 + 2 * t)],
    ["Λ alone", flat(0), Math.exp],
  ])("the curve of %s", (_, some, size) => {
    const { moments } = history(some, -0.45, 5);
    expect(moments.length).toBeGreaterThan(20);
    for (const moment of moments.filter(({ time }) => time > -0.45)) expect(moment.size / size(moment.time)).toBeCloseTo(1, 11);
  });

  test("the moment when Λ takes over from matter", () => {
    const [matter, some] = [0.3, flat(0.3)];
    const size = takeover(some);
    expect(size).toBeCloseTo((matter / (2 * some.lambda)) ** (1 / 3), 12);
    const story = history(some, 0, 0);
    const since = (2 / (3 * sqrt(some.lambda))) * asinh(sqrt(1 / 2));
    expect((timeOf(story, size) ?? NaN) + (story.age ?? NaN)).toBeCloseTo(since, 11);
  });

  test("Λ alone has no beginning, and more of it than fits in flat space means a bounce", () => {
    expect(history(flat(0), 0, 0)).toMatchObject({ age: undefined, bounce: undefined, end: undefined });
    const { age, bounce } = history(universe(0, 2), 0, 0);
    expect(age).toBeUndefined();
    expect(bounce?.size).toBeCloseTo(Math.SQRT1_2, 11);
  });
});

describe("V16: known solutions at any moment", () => {
  // Size, expansion rate, density of the matter and acceleration, over the time t since the Big Bang. The equations are in docs/science.md.
  const { PI, cbrt, sin, sinh, sqrt, tan, tanh } = Math;
  type Over = (t: number) => number;
  /** Flat space with matter and Λ, on either side of Λ = 0 */
  const both = (m: number): [Universe, Over, Over, Over] => {
    const [l, x] = [Math.abs(1 - m), (t: number) => 1.5 * sqrt(Math.abs(1 - m)) * t];
    return m < 1
      ? [flat(m), (t) => cbrt(m / l) * cbrt(sinh(x(t))) ** 2, (t) => sqrt(l) / tanh(x(t)), (t) => l / sinh(x(t)) ** 2]
      : [flat(m), (t) => cbrt(m / l) * cbrt(sin(x(t))) ** 2, (t) => sqrt(l) / tan(x(t)), (t) => l / sin(x(t)) ** 2];
  };
  test.each<[string, Universe, Over, Over, Over]>([
    ["matter alone", flat(1), (t) => cbrt(1.5 * t) ** 2, (t) => 2 / (3 * t), (t) => 4 / (9 * t * t)],
    ["radiation alone", flat(0, 1), (t) => sqrt(2 * t), (t) => 1 / (2 * t), () => 0],
    ["little matter and Λ", ...both(0.05)],
    ["matter and Λ", ...both(0.3153)],
    ["much matter and hardly any Λ", ...both(0.999)],
    ["matter and Λ just below 0", ...both(1.001)],
    ["matter and Λ below 0", ...both(1.3)],
    ["matter and Λ far below 0", ...both(2)],
  ])("%s", (_, some, size, rate, matter) => {
    const story = history(some, -1.5, 1.5);
    const [age, until] = [story.age ?? NaN, Math.min(story.end ?? Infinity, 1.5)];
    for (let i = 1; i < 1000; i++) {
      const time = -age + (i / 1000) * (until + age);
      const { size: a = NaN, rate: e = NaN } = stateAt(story, time) ?? {};
      const t = time + age;
      expect(a / size(t)).toBeCloseTo(1, 10);
      expect(e / rate(t)).toBeCloseTo(1, 10);
      if (some.matter > 0) expect(some.matter / a ** 3 / matter(t)).toBeCloseTo(1, 10);
      // The second Friedmann equation, with the densities at that time
      const pull = some.matter > 0 ? matter(t) / 2 : 1 / (4 * t * t);
      expect(acceleration(some, a) / (some.lambda - pull)).toBeCloseTo(1, some.lambda > 0 ? 7 : 10);
    }
  });

  test.each([1.001, 1.2, 2, 3])("matter alone, closed, with %d of it: the end", (m) => {
    const { age, end } = history(universe(m, 0), 0, 0);
    expect(((end ?? NaN) + (age ?? NaN)) / ((PI * m) / (m - 1) ** 1.5)).toBeCloseTo(1, 10);
  });
});

// Exact fractions, from ΩΛ = 1/((s − 1)²(2s + 1)) and Ωm = 2s³ΩΛ. At the size s, neither speed nor acceleration is left.
describe("V7: exactly on a border", () => {
  test.each([[3.2, 0.2, 2], [6.75, 1, 1.5], [1.715, 0.02, 3.5]])("with matter %d and Λ %d, the size creeps up to %d", (matter, lambda, size) => {
    const { turnaround, end, moments } = history(universe(matter, lambda), 0, 1e6);
    expect(turnaround).toBeUndefined();
    expect(end).toBeUndefined();
    expect(moments.at(-1)?.size).toBeCloseTo(size, 5);
    expect(moments.at(-1)?.size).toBeLessThan(size);
  });

  test.each([[0.5, 2, 0.5], [0.1, 1.35, 1 / 3], [0.01, 1.08, 1 / 6]])("with matter %d and Λ %d, it crept away from %d", (matter, lambda, size) => {
    const { age, bounce, moments } = history(universe(matter, lambda), -1e6, 0);
    expect(age).toBeUndefined();
    expect(bounce).toBeUndefined();
    expect(moments[0]?.size).toBeCloseTo(size, 5);
    expect(fate(universe(matter, lambda))).toBe("expands_forever");
  });
});

describe("the curve", () => {
  test("goes from the Big Bang to the Big Crunch", () => {
    const { moments, age, end } = history(universe(2, 0), 0, 0);
    expect(moments[0]?.time).toBeCloseTo(-(age ?? NaN), 12);
    expect(moments[0]?.size).toBe(0);
    expect(moments.at(-1)?.time).toBeCloseTo(end ?? NaN, 12);
    expect(moments.at(-1)?.size).toBe(0);
  });

  test("before a bounce, it is the mirror image of what comes after it", () => {
    const story = history(universe(0.3, 2), -1.5, 1.5);
    const middle = story.bounce?.time ?? NaN;
    expect(story.moments[0]?.time).toBeLessThanOrEqual(-1.5);
    expect(story.moments.at(-1)?.time).toBeGreaterThanOrEqual(1.5);
    for (const away of [0.1, 0.3, 0.6]) {
      const [before, after] = [stateAt(story, middle - away), stateAt(story, middle + away)];
      expect(before?.size).toBeCloseTo(after?.size ?? NaN, 12);
      expect(before?.rate).toBeCloseTo(-(after?.rate ?? NaN), 12);
    }
  });

  test("has a size at each time, and a time for each size", () => {
    const story = history(flat(1), 0, 5);
    expect(stateAt(story, 0)).toEqual({ size: 1, rate: 1 });
    expect(stateAt(story, 1)?.size).toBeCloseTo(2.5 ** (2 / 3), 11);
    expect(timeOf(story, 2)).toBeCloseTo((2 ** 1.5 - 1) / 1.5, 11);
    for (const outside of [-1, 100, NaN]) expect(stateAt(story, outside)).toBeUndefined();
    expect(timeOf(story, 100)).toBeUndefined();
  });
});

describe("V10: every universe that a link can lead to", () => {
  // Often with nothing or hardly anything of one kind, because there the calculation is most delicate.
  const some = (max: number) => fc.oneof(fc.constantFrom(0, 1e-7, 1e-6, 1e-5), fc.integer({ min: 0, max: max * 1e7 }).map((n) => n / 1e7));
  const lambda = fc.oneof(fc.constantFrom(-1e-7, 0, 1e-7, 0.9999999, 1, 1.0000001), fc.integer({ min: -1e7, max: 3e7 - 1 }).map((n) => n / 1e7));

  /** The integral over the size a, by Simpson's rule in ln a. Or nothing, if the universe can't have come from size 0. */
  const integral = (one: Universe): number | undefined => {
    const { radiation: r, matter: m, lambda: l } = one;
    if (r + m === 0 && curvature(one) <= 0) return undefined;
    // Where a universe once slowed down a lot, the integral has a narrow peak. Steps twice as long are too coarse for it.
    const [steps, step] = [16000, 1 / 400];
    let sum = 0;
    for (let i = 0; i <= steps; i++) {
      const a = Math.exp(-i * step);
      const square = r + a * (m + a * (curvature(one) + l * a * a));
      if (square <= 0) return undefined;
      sum += ((i === 0 || i === steps ? 1 : i % 2 === 1 ? 4 : 2) * a * a) / Math.sqrt(square);
    }
    return (sum * step) / 3;
  };

  test("has the age that the integral gives, or none if the integral has no value", () => {
    return fc.assert(fc.property(some(3), some(0.0001), lambda, (matter, radiation, l) => {
      const one = universe(matter, l, radiation);
      const slowest = slowestSize(one);
      fc.pre(!(slowest > 0 && slowest < 1 && Math.abs(rateSquared(one, slowest)) < 1e-3));
      const [{ age, bounce, moments }, expected] = [history(one, -1.5, 1.5), integral(one)];
      if (expected === undefined) expect(age).toBeUndefined();
      else {
        expect((age ?? NaN) / expected).toBeCloseTo(1, 6);
        expect(moments[0]).toEqual({ time: -(age ?? NaN), size: 0, rate: Infinity });
      }
      if (bounce) expect(rateSquared(one, bounce.size)).toBeCloseTo(0, 6);
    }), { numRuns: 2000, examples: [[0, 0, 0.5], [0, 0, -0.5], [0, 0, 0.9999999], [1e-7, 0, 0.5], [1e-7, 0, 1], [0.0001, 0, 0],
      [1.3832724, 0.00001, 2.9999999]] });
  });
});

describe("every universe on the map", () => {
  const some = fc.record({
    radiation: fc.double({ min: 0, max: 0.0001, noNaN: true }),
    matter: fc.double({ min: 0.001, max: 3, noNaN: true }),
    lambda: fc.double({ min: -1, max: 3, noNaN: true }),
  });

  test("turns back in the curve if it does by its fate", () => {
    return fc.assert(fc.property(some, (one) => {
      const slowest = slowestSize(one);
      fc.pre(Math.abs(one.lambda) > 1e-3 && !(slowest > 1 && Math.abs(rateSquared(one, slowest)) < 1e-6));
      const { turnaround, age, end, moments } = history(one, -20, 5);
      expect(turnaround !== undefined).toBe(fate(one) === "turns_back");
      if (turnaround) {
        expect(rateSquared(one, turnaround.size)).toBeCloseTo(0, 9);
        expect(acceleration(one, turnaround.size)).toBeLessThan(0);
        expect(end).toBeCloseTo((age ?? NaN) + 2 * turnaround.time, 9);
      }
      expect(moments.every(({ time }, i) => i === 0 || time > (moments[i - 1]?.time ?? NaN) - 1e-12)).toBe(true);
    }), { numRuns: 2000 });
  });
});
