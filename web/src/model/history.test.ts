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

  test("Λ alone in flat space has always grown at the same rate, also as far back as the charts of the oldest universe go", () => {
    // That one is 15.8 Hubble times old, and the other one can have Hubble times half as long.
    const story = history(flat(0), -40, 0);
    for (let time = -40; time <= 0; time += 0.3) {
      expect(stateAt(story, time)).toEqual({ size: expect.any(Number), rate: expect.closeTo(1, 11) });
      expect((stateAt(story, time)?.size ?? NaN) / Math.exp(time)).toBeCloseTo(1, 11);
    }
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
    const { age, still, turnaround, end, moments } = history(universe(matter, lambda), 0, 1e6);
    // That is all in the future. In the past, there was a Big Bang.
    expect(age).toBeGreaterThan(0);
    expect(still).toBeUndefined();
    expect(turnaround).toBeUndefined();
    expect(end).toBeUndefined();
    expect(moments.at(-1)?.size).toBeCloseTo(size, 5);
    expect(moments.at(-1)?.size).toBeLessThan(size);
  });

  test.each([[0.5, 2, 0.5], [0.1, 1.35, 1 / 3], [0.01, 1.08, 1 / 6]])("with matter %d and Λ %d, it crept away from %d", (matter, lambda, size) => {
    const { age, bounce, still, moments } = history(universe(matter, lambda), -1e6, 0);
    expect(age).toBeUndefined();
    expect(bounce).toBeUndefined();
    expect(still).toBeCloseTo(size, 12);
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
      const [{ age, bounce, still, moments }, expected] = [history(one, -1.5, 1.5), integral(one)];
      expect(still).toBeUndefined();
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

describe("V21: next to the border between a Big Bang and none", () => {
  const unit = 10_000_000;
  const at = (radiation: number, matter: number, lambda: number): Universe => universe(matter / unit, lambda / unit, radiation / unit);
  /**
   * Whether the size once was 0, for a universe with matter or radiation and with Λ of at least 1. If not, (da/dη)² = r + m a + k a² + Λ a⁴
   * is 0 at some size above 0. That is so if k is below 0, and if neither k² - 4Λr nor the discriminant of this polynomial is. In
   * ten-millionths, this is a question about whole numbers, and they have no rounding.
   */
  const began = (radiation: number, matter: number, lambda: number): boolean => {
    const [r, m, l] = [BigInt(radiation), BigInt(matter), BigInt(lambda)];
    const k = BigInt(unit) - r - m - l;
    const discriminant = 256n * l ** 3n * r ** 3n - 128n * l ** 2n * k ** 2n * r ** 2n + 144n * l ** 2n * k * m ** 2n * r
      - 27n * l ** 2n * m ** 4n + 16n * l * k ** 4n * r - 4n * l * k ** 3n * m ** 2n;
    return k >= 0n || k * k < 4n * l * r || discriminant < 0n;
  };
  /** The first whole number for Λ without a Big Bang */
  const border = (radiation: number, matter: number): number => {
    let [low, high] = [unit, 3 * unit];
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (began(radiation, matter, middle)) low = middle;
      else high = middle;
    }
    return high;
  };
  /**
   * The integral of a/√P over the size a, by Simpson's rule, with P = (da/dη)². Near the size where P is lowest, it has a narrow peak. So
   * it runs in u there, with a = lowest + width · sinh u.
   */
  const integral = (one: Universe): number => {
    const [{ radiation: r, matter: m, lambda: l }, k] = [one, curvature(one)];
    let [low, high] = [Math.sqrt(-k / (6 * l)), 1];
    for (let i = 0; i < 60; i++) {
      const middle = (low + high) / 2;
      if (m + 2 * k * middle + 4 * l * middle ** 3 < 0) low = middle;
      else high = middle;
    }
    const [least, bend] = [r + low * (m + low * (k + l * low * low)), k + 6 * l * low * low];
    const width = Math.sqrt(least / bend);
    const part = (u: number): number => {
      const x = width * Math.sinh(u);
      return ((low + x) * width * Math.cosh(u)) / Math.sqrt(least + x * x * (bend + l * x * (4 * low + x)));
    };
    const [from, to, steps] = [Math.asinh(-low / width), Math.asinh((1 - low) / width), 4000];
    const step = (to - from) / steps;
    // At the size 0, a/√P is 0.
    let sum = part(to);
    for (let i = 1; i < steps; i++) sum += (i % 2 === 1 ? 4 : 2) * part(from + i * step);
    return (sum * step) / 3;
  };

  // With less matter than 0.000014 and no radiation, the calculation takes longest.
  const pairs = [
    ...Array.from({ length: 150 }, (_, i) => [0, i + 1] as const),
    ...Array.from({ length: 60 }, (_, i) => [0, Math.round(150 * 1.2 ** (i + 1))] as const),
    ...[1, 10, 100, 914, 922, 1000].flatMap((radiation) =>
      [0, 1, 10, 100, 1000, 10_000, 100_000, 1_000_000, 3_111_000, 3_153_000, 7_000_000, 13_000_000].map((matter) => [radiation, matter] as const)),
  ];

  test("there was a Big Bang where whole numbers say so, and it was as long ago as the integral says", () => {
    const unclear: string[] = [];
    for (const [radiation, matter] of pairs) {
      const first = border(radiation, matter);
      for (let lambda = first - 4; lambda < first + 2; lambda++) {
        const [one, name] = [at(radiation, matter, lambda), `${radiation}, ${matter} and ${lambda}`];
        const { age, bounce, still } = history(one, -1.5, 1.5);
        if (still !== undefined) {
          unclear.push(name);
          continue;
        }
        expect(age !== undefined, name).toBe(began(radiation, matter, lambda));
        expect(bounce !== undefined, name).toBe(age === undefined);
        if (age !== undefined) expect(Math.abs(age / integral(one) - 1), name).toBeLessThan(0.0005);
      }
    }
    // Three lie exactly on the border, and the second one is as good as there.
    expect(unclear).toEqual(["0, 10 and 10001880", "0, 11 and 10002003", "10, 0 and 10020010", "1000, 0 and 10201000"]);
  });

  // Once the page was wrong about each of these. The first seven had a Big Bang, and it said that they had none. The others lie exactly on
  // the border, so they had none. But eight of them got an age, and three were larger before, it said.
  test.each([
    [0, 2_730_181, 16_707_520], [0, 12_394_356, 28_535_630], [922, 5_280_945, 20_375_156], [914, 7_431_140, 23_053_604],
    [914, 11_706_412, 27_818_252], [914, 11_931_475, 28_054_922], [338, 2081, 10_141_307],
    [10, 0, 10_020_010], [22, 1248, 10_057_446], [90, 0, 10_060_090], [95, 13_280, 10_228_735], [140, 4460, 10_136_745],
    [180, 22_020, 10_317_440], [534, 18_700, 10_319_724], [693, 32, 10_167_509], [264, 1096, 10_117_062], [394, 6656, 10_198_122],
    [801, 34_104, 10_451_453],
  ])("with radiation %d, matter %d and Λ %d, rounding would decide, so there is no answer", (radiation, matter, lambda) => {
    expect([began(radiation, matter, lambda - 1), began(radiation, matter, lambda + 1)]).toEqual([true, false]);
    const one = at(radiation, matter, lambda);
    const { age, bounce, still = NaN, moments } = history(one, -1e6, 0);
    expect([age, bounce]).toEqual([undefined, undefined]);
    expect(rateSquared(one, still)).toBeCloseTo(0, 6);
    expect(acceleration(one, still)).toBeCloseTo(0, 6);
    // The curve ends there.
    expect((moments[0]?.size ?? NaN) / still).toBeCloseTo(1, 3);
    expect(moments[0]?.size).toBeGreaterThan(still);
  });

  // In these two, (da/dη)² was only just so close to 0. If the calculation stopped a little later, it would run past that.
  test.each([[922, 2_896_042, 16_976_319], [17, 13_366_040, 29_535_744]])(
    "with radiation %d, matter %d and Λ %d, there is no answer either", (radiation, matter, lambda) => {
      const { age, bounce, still } = history(at(radiation, matter, lambda), -1.5, 0);
      expect(still).toBeDefined();
      expect([age, bounce]).toEqual([undefined, undefined]);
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
