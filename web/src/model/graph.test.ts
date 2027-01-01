import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Choice, decimal, RANGES, toUniverse } from "./choice.ts";
import { type Frame, frameOf } from "./frame.ts";
import { type Graph, ratesOf, sizesOf } from "./graph.ts";
import { sizeAt } from "./history.ts";
import { verdictOn } from "./results.ts";

const number = ([min, max]: readonly [number, number]) => fc.integer({ min, max });
const full = fc.record({
  radiation: number(RANGES.radiation), matter: number(RANGES.matter), lambda: number(RANGES.lambda), hubble: number(RANGES.hubble),
});
const any = fc.oneof({ weight: 3, arbitrary: full }, { weight: 1, arbitrary: full.map((one) => ({ ...one, radiation: 0, matter: 0 })) });

/** What the page shows of a universe. It goes as far as the end only if the map has a proof of its fate. */
function shown(choice: Choice) {
  const universe = toUniverse(choice);
  const { fate } = verdictOn(choice, universe).tile;
  return { fate, frame: frameOf(universe, fate !== "undecided"), hubbleConstant: decimal("hubble", choice) };
}

/** How far the straight lines between the points of a curve are from the real one, in pixels, where the chart shows it */
function gaps({ curve: { points, at }, from, to }: Graph, { since, until }: Frame, width: number, height: number): number[] {
  const [x, y] = [width / (until - since), height / (to - from)];
  const inside = (value: number) => value >= from && value <= to;
  return points.slice(1).flatMap((end, i) => {
    const start = points[i] ?? end;
    if (start.time < since || end.time > until || !(inside(start.value) || inside(end.value))) return [];
    const [wide, high] = [x * (end.time - start.time), y * (end.value - start.value)];
    return [0.25, 0.5, 0.75].map((part) => {
      const real = at(start.time + part * (end.time - start.time)) ?? NaN;
      // At right angles to the line
      return Math.abs(y * (real - start.value - part * (end.value - start.value)) * wide) / (Math.hypot(wide, high) || 1);
    });
  });
}

test.each<[string, (frame: Frame) => Graph, number]>([
  ["size", (frame) => sizesOf(frame, undefined), 310], ["expansion rate", (frame) => ratesOf(frame, 70), 110],
])("the curve of the %s looks smooth: its straight lines are less than a tenth of a pixel away from the real one", (_, graphOf, height) =>
  fc.assert(fc.property(any, (one) => {
    const { frame } = shown(one);
    const found = gaps(graphOf(frame), frame, 760, height);
    expect(found.length).toBeGreaterThan(50);
    expect(Math.max(...found)).toBeLessThan(0.1);
  }), { numRuns: 500 }));

describe("the curve of the expansion rate", () => {
  test("reaches 0 after today exactly if the universe is proved to turn back", async () => {
    const seen = { expands_forever: 0, turns_back: 0, undecided: 0 };
    await fc.assert(fc.property(any, (one) => {
      const { fate, frame, hubbleConstant } = shown(one);
      seen[fate]++;
      const { points } = ratesOf(frame, hubbleConstant).curve;
      const later = points.filter(({ time }) => time > 0);
      const zero = later.findIndex(({ value }) => value <= 0);
      if (fate === "expands_forever") expect(zero).toBe(-1);
      if (fate !== "turns_back") return;
      // It is exactly 0 when the universe is largest. Before that it is above 0, and afterwards below.
      expect(later[zero]).toEqual({ time: frame.history.turnaround?.time, value: 0 });
      expect(later.slice(zero + 1).every(({ value }) => value < 0)).toBe(true);
      expect(later.length).toBeGreaterThan(zero + 50);
    }), { numRuns: 2000 });
    expect(Math.min(seen.expands_forever, seen.turns_back)).toBeGreaterThan(100);
  });

  test("is exactly 0 when a universe without a Big Bang is smallest, and below 0 before that", () => {
    const frame = frameOf({ radiation: 0.0000922, matter: 0.3, lambda: 2 }, true);
    const { from, curve: { points } } = ratesOf(frame, 70);
    const smallest = frame.history.bounce?.time ?? NaN;
    expect(points.find(({ value }) => value >= 0)).toEqual({ time: smallest, value: 0 });
    expect(points.every(({ time, value }) => Math.sign(value) === Math.sign(time - smallest))).toBe(true);
    expect(from).toBeLessThan(points[0]?.value ?? NaN);
  });

  test("goes from the Big Bang to the end, and all its points can be drawn", () =>
    fc.assert(fc.property(any, (one) => {
      const { frame, hubbleConstant } = shown(one);
      const { points } = ratesOf(frame, hubbleConstant).curve;
      expect([points[0]?.time, points.at(-1)?.time]).toEqual([frame.since, frame.until]);
      expect(points.every(({ time, value }) => Number.isFinite(time) && Number.isFinite(value))).toBe(true);
    }), { numRuns: 500 }));

  test("has a scale with 0 on it that shows all of it after today, but for the time near a Big Crunch", () =>
    fc.assert(fc.property(any, (one) => {
      const { frame, hubbleConstant } = shown(one);
      const { from, to, levels, curve: { points } } = ratesOf(frame, hubbleConstant);
      const shrinks = points.some(({ value }) => value < 0);
      expect(from).toBe(shrinks ? -to : 0);
      expect(levels.map(({ text }) => text)).toContain("0");
      expect(levels.length).toBeGreaterThanOrEqual(shrinks ? 3 : 2);
      expect(levels.length).toBeLessThanOrEqual(6);
      for (const { value, text } of levels) {
        expect(value >= from - 1e-9 && value <= to + 1e-9).toBe(true);
        expect(Number(text.replace("−", "-"))).toBeCloseTo(value * hubbleConstant, 6);
      }
      // A universe that lasts for 8 Hubble times or less, or forever
      const near = frame.history.end === frame.until ? 0.25 * (frame.until - frame.since) : 0;
      if (to < 1) return;
      expect(points.every(({ time, value }) => time < 0 || time > frame.until - near || (value >= from && value <= to))).toBe(true);
    }), { numRuns: 500 }));

  // As docs/science.md says. The times are those of a closed universe with matter alone, and of an empty one: 2π and π Hubble times.
  test.each([
    ["twice today’s rate, if the universe expands forever", { radiation: 0, matter: 0.3, lambda: 0.7 }, 2],
    ["the same, if it lasts for less than four Hubble times", { radiation: 0, matter: 0, lambda: -1 }, 2],
    ["8/n of today’s rate, if it lasts for n Hubble times", { radiation: 0, matter: 2, lambda: 0 }, 8 / (2 * Math.PI)],
  ])("has a chart that ends at %s", (_, universe, highest) => {
    expect(ratesOf(frameOf(universe, true), 70).to).toBeCloseTo(highest, 9);
  });

  test("is steep enough to see where it is 0, however long the universe lasts, unless it hardly changes at that time", () =>
    fc.assert(fc.property(any, (one) => {
      const { fate, frame, hubbleConstant } = shown(one);
      if (fate !== "turns_back") return;
      const { from, to, curve } = ratesOf(frame, hubbleConstant);
      const [middle, away] = [frame.history.turnaround?.time ?? NaN, 0.1 * (frame.until - frame.since)];
      for (const side of [-1, 1]) {
        // One that nearly expands forever stays close to its largest size for a long time. Its rate is close to 0 then.
        if ((sizeAt(frame.history, middle + side * away) ?? NaN) > 0.985 * frame.tallest) continue;
        // In a chart 110 pixels high, a tenth of its width before and after the universe is largest
        expect((-side * 110 * (curve.at(middle + side * away) ?? NaN)) / (to - from)).toBeGreaterThan(2);
      }
    }), { numRuns: 1000, examples: [
      [{ radiation: 0, matter: 3_000_000, lambda: -1, hubble: 7000 }], [{ radiation: 0, matter: 23_867_188, lambda: 807_049, hubble: 5000 }],
    ] }));
});
