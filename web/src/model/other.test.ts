import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Choice, decimal, RANGES, toUniverse } from "./choice.ts";
import { type Frame, frameOf, inBillionYears } from "./frame.ts";
import { history, stateAt } from "./history.ts";
import { beside, stateOf } from "./other.ts";
import { presets, verdictOn } from "./results.ts";

const choice = (matter: number, lambda: number, hubble: number, radiation = 0): Choice =>
  ({ matter: Math.round(matter * 1e7), lambda: Math.round(lambda * 1e7), radiation: Math.round(radiation * 1e7), hubble: Math.round(hubble * 100) });
const frame = (one: Choice, whole = true): Frame => frameOf(toUniverse(one), whole);
/** The other universe on the charts of the first one */
const on = (one: Choice, other: Choice, whole = true) => beside(frame(one), decimal("hubble", one), other, whole);
const number = ([min, max]: readonly [number, number]) => fc.integer({ min, max });
const any = fc.record({
  radiation: number(RANGES.radiation), matter: number(RANGES.matter), lambda: number(RANGES.lambda), hubble: number(RANGES.hubble),
});

test("Planck’s Big Bang stays 13.8 billion years ago, whatever the Hubble constant of the chosen universe is", () => {
  const planck = presets[0]?.choice ?? choice(0, 0, 0);
  for (const hubble of [50, 60, 67.36, 73.5, 80, 100]) {
    // This one is older, so the other one begins on its chart.
    const one = choice(0.05, 0.9, hubble);
    const { since, pace } = on(one, planck);
    expect(-inBillionYears(since / pace, hubble)).toBeCloseTo(13.795, 2);
  }
});

describe("the formulas of V16, with two Hubble constants", () => {
  // The size of a flat universe over the time t since its Big Bang, and its expansion rate. Here t is in billion years.
  const perYear = (hubble: number) => hubble / 977.7922216807891;
  const flat = (matter: number, hubble: number) => {
    const [l, h] = [Math.abs(1 - matter), perYear(hubble)];
    const x = (t: number) => 1.5 * Math.sqrt(l) * h * t;
    const age = Math.asinh(Math.sqrt(l / matter)) / (1.5 * Math.sqrt(l) * h);
    return {
      age,
      size: (t: number) => Math.cbrt(matter / l) * Math.cbrt(Math.sinh(x(t))) ** 2,
      rate: (t: number) => (Math.sqrt(l) * hubble) / Math.tanh(x(t)),
    };
  };
  test.each([[0.3, 70, 0.3, 50], [0.3, 50, 0.05, 100], [0.9, 80, 0.3153, 67.36], [0.1, 60, 0.95, 80]])(
    "matter %d and the Hubble constant %d, compared with %d and %d", (matter, hubble, others, its) => {
      const [one, right] = [choice(matter, 1 - matter, hubble), flat(others, its)];
      const { since, until } = frame(one);
      const other = on(one, choice(others, 1 - others, its));
      let seen = 0;
      for (let i = 1; i < 500; i++) {
        const time = since + (i / 500) * (until - since);
        const years = inBillionYears(time, hubble) + right.age;
        const state = stateOf(other, time);
        if (years <= 0) expect(state).toBeUndefined();
        else {
          seen++;
          expect((state?.size ?? NaN) / right.size(years)).toBeCloseTo(1, 9);
          expect(((state?.rate ?? NaN) * its) / right.rate(years)).toBeCloseTo(1, 9);
        }
      }
      expect(seen).toBeGreaterThan(300);
    });
});

describe("the other universe is on the charts", () => {
  test("only as long as it exists, and as the charts go", () => {
    // Matter alone: π/2 − 1 Hubble times from the Big Bang to today, and 3π/2 + 1 to the Big Crunch.
    const [short, long] = [choice(2, 0, 60), choice(0.01, 0.9, 80)];
    const other = on(long, short);
    expect([other.since, other.until]).toEqual([expect.closeTo(1 - Math.PI / 2, 9), expect.closeTo(1.5 * 0.75, 9)]);
    expect(stateOf(other, (1 - Math.PI / 2) / 0.75 - 1e-6)).toBeUndefined();
    expect(stateOf(other, other.since / other.pace)).toEqual({ size: 0, rate: Infinity });
    const back = on(short, long);
    expect(back.pace).toBeCloseTo(4 / 3, 12);
    expect(back.since / back.pace).toBeCloseTo(1 - Math.PI / 2, 9);
    expect(stateOf(back, 1 + 1.5 * Math.PI)?.size).toBeGreaterThan(100);
  });

  test("and ends where it is over", () => {
    const other = on(choice(0.3, -0.005, 70), choice(2, 0, 70));
    expect(stateOf(other, other.until)).toEqual({ size: 0, rate: -Infinity });
    expect(stateOf(other, other.until + 0.001)).toBeUndefined();
  });

  test("but without a proof of its fate, only for one and a half of its Hubble times after today", () => {
    const [one, border] = [choice(0.3, -0.005, 80), choice(1, 0, 60)];
    expect(verdictOn(border, toUniverse(border)).tile.fate).toBe("undecided");
    expect(on(one, border, false).until).toBe(1.5);
    expect(stateOf(on(one, border, false), 1.99)?.size).toBeGreaterThan(2);
    expect(stateOf(on(one, border, false), 2.01)).toBeUndefined();
    expect(stateOf(on(one, border), 2.01)?.size).toBeGreaterThan(2);
  });

  test("and if it had no Big Bang, as far back as the charts go, or as the page can follow it", () => {
    // The first one is 10.3 Hubble times old, and its Hubble times are twice as long.
    const old = choice(0.0000001, 1.0000406, 50);
    const begin = (matter: number, lambda: number) => {
      const other = on(old, choice(matter, lambda, 100));
      const first = other.since / other.pace;
      return { late: first - frame(old).since, before: stateOf(other, first - 0.01), ...stateOf(other, first) };
    };
    // One that shrank first was as large as you like once. And with nothing but dark energy in flat space, it was as small as you like.
    expect(begin(0.3, 2)).toEqual({ late: 0, before: undefined, size: Infinity, rate: expect.closeTo(-Math.SQRT2, 9) });
    expect(begin(0, 1)).toEqual({ late: 0, before: undefined, size: expect.closeTo(Math.exp(2 * frame(old).since), 15), rate: expect.closeTo(1, 11) });
    // These are exactly on the border between a Big Bang and none, as in V7. The page can't follow them all the way.
    for (const [matter, lambda, size] of [[0.5, 2, 1 / 2], [0.1, 1.35, 1 / 3], [0.01, 1.08, 1 / 6]] as const) {
      const { late, before, ...state } = begin(matter, lambda);
      expect(late).toBeGreaterThan(4);
      expect(before).toBeUndefined();
      expect(state).toEqual({ size: expect.closeTo(size, 5), rate: expect.closeTo(0, 4) });
    }
  });

  test("and where it is more than a billion times as large as today, it still has its expansion rate", () => {
    const other = on(choice(0.3, -0.005, 70), choice(0.3, 0.7, 70));
    for (const time of [30, 40]) expect(stateOf(other, time)).toEqual({ size: Infinity, rate: expect.closeTo(Math.sqrt(0.7), 9) });
    expect(stateOf(other, 20)?.size).toBeLessThan(1e9);
    // Before it was smallest, a universe without a Big Bang was as large as that too. It shrank then.
    const story = history({ radiation: 0, matter: 0, lambda: 2 }, -30, 0);
    expect(stateAt(story, -30)).toEqual({ size: Infinity, rate: expect.closeTo(-Math.SQRT2, 9) });
  });
});

test("whatever the two universes are, the other one is the same as on its own charts, at the same time in years", () =>
  fc.assert(fc.property(any, any, fc.double({ min: 0, max: 1, noNaN: true }), (one, two, part) => {
    const whole = (choice: Choice) => verdictOn(choice, toUniverse(choice)).tile.fate !== "undecided";
    const [its, chosen] = [frame(two, whole(two)), frame(one, whole(one))];
    const other = beside(chosen, decimal("hubble", one), two, whole(two));
    const time = chosen.since + part * (chosen.until - chosen.since);
    const own = inBillionYears(time, decimal("hubble", one)) / inBillionYears(1, decimal("hubble", two));
    const state = stateOf(other, time);
    if (own < its.since - 1e-6 && its.history.age !== undefined) expect(state).toBeUndefined();
    if (own > its.until + 1e-6 && (its.history.end === its.until || !whole(two))) expect(state).toBeUndefined();
    if (own < its.since + 1e-6 || own > its.until - 1e-6) return;
    const right = stateAt(its.history, own);
    expect((state?.size ?? NaN) / (right?.size ?? NaN)).toBeCloseTo(1, 6);
    expect(state?.rate).toBeCloseTo(right?.rate ?? NaN, 6);
  }), { numRuns: 1000 }));
