import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { frameOf, inBillionYears, perMegaparsec, ticks, years } from "./frame.ts";
import { sizeAt } from "./history.ts";

test("a Hubble time has 14.5 billion years if the Hubble constant is Planck’s", () => {
  // 1 / (67.36 km/s/Mpc). The page of docs/science.md has the constants.
  expect(inBillionYears(1, 67.36)).toBeCloseTo(14.516, 3);
  expect(inBillionYears(1, 100)).toBeCloseTo(9.778, 3);
});

test.each([[13.78, "13.8 billion years"], [0.6, "600 million years"], [123_456, "123 trillion years"], [999, "999 billion years"]])(
  "%d billion years are %s", (billions, text) => expect(years(billions)).toBe(text));

test.each([[1, "67.36"], [1 - 1e-12, "67.36"], [1.0001, "67.4"], [0.999, "67.3"], [-0.25, "−16.8"], [1e-9, "0.0000000674"], [3e-17, "0"], [-3e-17, "0"], [0, "0"]])(
  "%d times today’s expansion rate is %s km/s per megaparsec", (rate, text) => expect(perMegaparsec(rate, 67.36)).toBe(text));

test("ticks are round, inside, and about as many as asked for", () =>
  fc.assert(fc.property(fc.double({ min: -1e4, max: 0, noNaN: true }), fc.double({ min: 0.01, max: 1e6, noNaN: true }), fc.integer({ min: 2, max: 10 }),
    (from, to, count) => {
      const marks = ticks(from, to, count);
      const step = (marks[1] ?? 0) - (marks[0] ?? 0);
      expect(marks.length).toBeGreaterThanOrEqual(count - 1);
      expect(marks.length).toBeLessThanOrEqual(2.5 * count + 1);
      expect(marks[0]).toBeGreaterThanOrEqual(from - 1e-6 * step);
      expect(marks.at(-1)).toBeLessThanOrEqual(to + 1e-6 * step);
      expect((step / 10 ** Math.floor(Math.log10(step) + 1e-9)).toFixed(6)).toMatch(/^(1|2|5)\.0+$/);
    })));

describe("the time that the page shows", () => {
  const show = (matter: number, lambda: number, whole = true) => frameOf({ radiation: 0, matter, lambda }, whole);

  test("begins at the Big Bang and ends at the Big Crunch, if there are any", () => {
    const { since, until, tallest } = show(2, 0);
    expect(since).toBeCloseTo(1 - Math.PI / 2, 9);
    expect(until).toBeCloseTo(1 + 1.5 * Math.PI, 7);
    expect(tallest).toBeCloseTo(2, 9);
    expect(show(0.3, 0.7).until).toBe(1.5);
    const { since: start, tallest: highest, history } = show(0, 1.5);
    expect(start).toBe(-1.5);
    expect(highest).toBeCloseTo(sizeAt(history, 1.5) ?? 0, 9);
  });

  test("stops before an end that nothing proves", () => {
    const { until, tallest, history } = show(2, 0, false);
    expect(until).toBe(1.5);
    expect(history.end).toBeGreaterThan(5);
    expect(history.moments.at(-2)?.time).toBeLessThanOrEqual(1.5);
    expect(tallest).toBeLessThan(2);
  });
});
