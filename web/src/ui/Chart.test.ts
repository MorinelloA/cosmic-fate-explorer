import * as fc from "fast-check";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { type Choice, decimal, RANGES, same, toUniverse } from "../model/choice.ts";
import { type Frame, frameOf, inBillionYears, multiple, perMegaparsec } from "../model/frame.ts";
import { type Curve, type Graph, ratesOf, sizesOf } from "../model/graph.ts";
import { beside } from "../model/other.ts";
import { verdictOn } from "../model/results.ts";
import { axisLabels, ChartTable, type Compared, linesOf, nameBeside, Tip, widthOf } from "./Chart.tsx";
import { NAMED, namesOf } from "./Subject.tsx";

/** The page counts densities in ten-millionths. */
const density = (min: number, max: number) => fc.integer({ min: min * 1e7, max: max * 1e7 }).map((number) => number / 1e7);
const universe = fc.record({ radiation: density(0, 0.0001), matter: density(0, 3), lambda: density(-1, 3) });
const width = fc.integer({ min: 280, max: 760 });
const number = ([min, max]: readonly [number, number]) => fc.oneof(fc.constantFrom(min, max), fc.integer({ min, max }));
/** Any universe that a visitor can choose, and often one with a name */
const choice: fc.Arbitrary<Choice> = fc.oneof({ weight: 3, arbitrary: fc.record({
  radiation: number(RANGES.radiation), matter: number(RANGES.matter), lambda: number(RANGES.lambda), hubble: number(RANGES.hubble),
}) }, { weight: 1, arbitrary: fc.constantFrom(...NAMED.map(({ choice }) => choice)) });

/** The charts of the first universe, with the second one on them */
function shown(one: Choice, two: Choice): { frame: Frame; hubbleConstant: number; other: Compared } {
  const whole = (choice: Choice) => verdictOn(choice, toUniverse(choice)).tile.fate !== "undecided";
  const [frame, hubbleConstant] = [frameOf(toUniverse(one), whole(one)), decimal("hubble", one)];
  return { frame, hubbleConstant, other: { ...beside(frame, hubbleConstant, two, whole(two)), ...namesOf(two) } };
}

test("the axis has a time, and no label touches another", () =>
  fc.assert(fc.property(universe, fc.boolean(), width, fc.integer({ min: 60, max: 80 }), (one, whole, wide, hubbleConstant) => {
    const labels = axisLabels(frameOf(one, whole), hubbleConstant, wide).toSorted((a, b) => a.from - b.from);
    expect(labels.some(({ text }) => /^[+−][\d,.]+( .+ years)?$/.test(text))).toBe(true);
    labels.forEach(({ from, to }, i) => {
      expect(from).toBeGreaterThanOrEqual(i > 0 ? (labels[i - 1]?.to ?? 0) + 10 : 0);
      expect(to).toBeLessThanOrEqual(wide);
    });
  }), { numRuns: 500 }));

/**
 * From where to where a curve goes up and down in each pixel, counted from the top of its part of the page. Only what is on the chart
 * counts, and there is nothing if the curve isn't there.
 */
function stretchesOf({ points, at }: Curve, { since, until }: Frame, { from, to }: Graph, wide: number, high: number, below: number) {
  const [first, last] = [points[0]?.time ?? NaN, points.at(-1)?.time ?? NaN];
  const times = Array.from({ length: wide + 1 }, (_, place) => since + (place / wide) * (until - since));
  const heights = times.map((time) => at(Math.min(last, Math.max(first, time))) ?? NaN)
    .map((value) => high - below - ((value - from) / (to - from)) * (high - 10 - below));
  return heights.slice(1).map((two, place) => {
    const one = heights[place] ?? NaN;
    const [up, down] = [Math.max(10, Math.min(one, two)), Math.min(high - below, Math.max(one, two))];
    return up <= down && (times[place + 1] ?? NaN) >= first && (times[place] ?? NaN) <= last ? [up, down] as const : undefined;
  });
}

// Above each chart are 10 pixels. Below the sizes are 30 for the times, and below the rates 10.
test.each<[string, (shown: { frame: Frame; hubbleConstant: number; other?: Compared }) => Graph, [number, number], number]>([
  ["size", ({ frame, other }) => sizesOf(frame, other), [200, 350], 30],
  ["expansion rate", ({ frame, hubbleConstant, other }) => ratesOf(frame, hubbleConstant, other), [120, 120], 10],
])("in the chart of the %s, no curve runs through the name of a line, and no name touches another", (_, graphOf, [min, max], below) =>
  fc.assert(fc.property(choice, choice, fc.boolean(), width, fc.integer({ min, max }), (one, two, alone, wide, high) => {
    const { other, ...first } = shown(one, two);
    const { frame } = first;
    const graph = graphOf(alone ? first : { ...first, other });
    const lines = linesOf(frame, graph, { width: wide, height: high, below });
    expect(lines.length).toBeGreaterThan(0);
    const curves = (graph.other ? [graph.curve, graph.other] : [graph.curve])
      .map((curve) => stretchesOf(curve, frame, graph, wide, high, below));
    for (const { text, from, to, top } of lines) {
      for (let place = from; place < from + 6 * text.length; place++) {
        for (const curve of curves) {
          const [up, down] = curve[place] ?? [NaN, NaN];
          expect(down > top + 1 && up < top + 14 ? `${text} at ${from} is crossed at ${place}` : "free").toBe("free");
        }
      }
      const near = lines.filter((line) => line.from < to && from < line.to && Math.abs(line.top - top) < 13);
      expect(near.map(({ text }) => text)).toEqual([text]);
    }
  }), { numRuns: 200 }));

test("a label that has no room at the left keeps clear of the markers on both curves", () => {
  // On a narrow phone, the curves begin above the line for 50.
  const [planck, heavy] = ["Planck 2018", "Six times the matter"].map((name) => NAMED.find((one) => one.name === name)?.choice);
  if (!planck || !heavy) throw new Error("These universes are missing");
  const { frame, hubbleConstant, other } = shown(heavy, planck);
  const graph = ratesOf(frame, hubbleConstant, other);
  const label = linesOf(frame, graph, { width: 288, height: 120, below: 10 }).find(({ text }) => text === "50");
  if (!label) throw new Error("The label is missing");
  expect(label.from).toBeGreaterThan(288 / 3);
  // The marker on a curve is a ring, and the one on the grey curve is a dot.
  for (const [curve, radius] of [[graph.curve, 10], [graph.other ?? graph.curve, 5]] as const) {
    for (const stretch of stretchesOf(curve, frame, graph, 288, 120, 10).slice(Math.floor(label.from), Math.ceil(label.to))) {
      const [up, down] = stretch ?? [NaN, NaN];
      expect(down + radius <= label.top || up - radius >= label.top + 15).toBe(true);
    }
  }
});

test("where “today’s size” has no room beside two curves, the label is shorter", () => {
  const { frame, other } = shown({ radiation: 8, matter: 29_632_741, lambda: -10, hubble: 6885 },
    { radiation: 978, matter: 12_421_126, lambda: -8_669_211, hubble: 8216 });
  const labels = (width: number) => linesOf(frame, sizesOf(frame, other), { width, height: 349, below: 30 }).map(({ text }) => text);
  expect(labels(281)).toEqual(["0.5 ×", "1 ×"]);
  expect(labels(700)).toEqual(["0.5 ×", "today’s size"]);
});

test("the name of the grey curve touches no curve, no line and no number, stays in the chart, and is nearer to its own curve", async () => {
  let missing = 0;
  await fc.assert(fc.property(choice, choice, width, fc.integer({ min: 200, max: 350 }), (one, two, wide, high) => {
    fc.pre(!same(one, two));
    const { frame, other } = shown(one, two);
    const graph = sizesOf(frame, other);
    const box = { width: wide, height: high, below: 30 };
    const lines = linesOf(frame, graph, box);
    const place = nameBeside(other.name, frame, graph, box, lines);
    if (!place) missing++;
    if (!place) return;
    const { left, top } = place;
    const [right, bottom] = [left + widthOf(other.name), top + 13];
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(wide);
    expect(top).toBeGreaterThanOrEqual(-8);
    expect(bottom).toBeLessThan(high - 30);
    expect(lines.filter((line) => line.from < right && left < line.to && line.top < bottom && top < line.top + 15)).toEqual([]);
    for (const { value } of lines) {
      const y = high - 30 - (value / graph.to) * (high - 40);
      expect(y < top || y > bottom).toBe(true);
    }
    /** How far a curve is from the name */
    const away = (curve: Curve | undefined) => Math.min(...stretchesOf(curve ?? graph.curve, frame, graph, wide, high, 30)
      .map((stretch, place) => (stretch
        ? Math.hypot(Math.max(left - place - 1, 0, place - right), Math.max(top - stretch[1], 0, stretch[0] - bottom)) : Infinity)));
    const [grey, chosen] = [away(graph.other), away(graph.curve)];
    expect(grey).toBeGreaterThan(1);
    expect(chosen).toBeGreaterThan(grey);
  }), { numRuns: 2000 });
  // The text above the chart has the name too. So it may be missing where the curves lie on each other, or where there is no room.
  expect(missing).toBeLessThan(150);
}, 60_000);

test.each([0.05, 0.3, 0.7, 0.95, 1.05, 1.5, 2])("with %d matter in flat space, every digit in the tip and the table is right", (matter) => {
  const [lambda, hubbleConstant] = [1 - matter, 70];
  const frame = frameOf({ radiation: 0, matter, lambda }, true);
  // The formulas of V16 in docs/science.md
  const right = (time: number) => {
    const root = Math.sqrt(Math.abs(lambda));
    const x = 1.5 * root * (time - frame.since);
    const size = Math.cbrt((matter / Math.abs(lambda)) * (lambda > 0 ? Math.sinh(x) : Math.sin(x)) ** 2);
    // So that it is 1 today
    const rate = Number((root / (lambda > 0 ? Math.tanh(x) : Math.tan(x))).toPrecision(12));
    return [multiple(size), perMegaparsec(rate, hubbleConstant)];
  };
  for (let i = 1; i < 700; i++) {
    const time = frame.since + (i / 700) * (frame.until - frame.since);
    const tip = renderToStaticMarkup(createElement(Tip, { frame, time, hubbleConstant, chart: "size" }));
    expect(/<strong>([\d.]+) × .*<strong>([−\d.,]+) km/.exec(tip)?.slice(1)).toEqual(right(time));
  }
  const table = renderToStaticMarkup(createElement(ChartTable, { frame, hubbleConstant }));
  const rows = [...table.matchAll(/<td>(in )?([\d.]+) (m|b)illion years(?: ago)?<\/td><td>([\d.]+)<\/td><td>([−\d.,]+)<\/td><td><\/td>/g)];
  expect(rows.length).toBeGreaterThan(5);
  for (const [, ahead, number, unit, ...numbers] of rows) {
    const billions = Number(number) / (unit === "m" ? 1000 : 1);
    expect(numbers).toEqual(right(((ahead ? 1 : -1) * billions) / inBillionYears(1, hubbleConstant)));
  }
});

test("where the expansion rate never changes, each row of the table has the same", () => {
  const frame = frameOf({ radiation: 0, matter: 0, lambda: 1 }, true);
  const table = renderToStaticMarkup(createElement(ChartTable, { frame, hubbleConstant: 70 }));
  const rates = [...table.matchAll(/<tr><td>[^<]*<\/td><td>[^<]*<\/td><td>([^<]*)<\/td>/g)].map(([, rate]) => rate);
  expect(rates.length).toBeGreaterThan(5);
  expect([...new Set(rates)]).toEqual(["70.00"]);
});

test("the table has the smallest size of a universe without a Big Bang, if the charts go that far back", () => {
  const rows = (lambda: number) => {
    const frame = frameOf({ radiation: 0, matter: 0, lambda }, true);
    const table = renderToStaticMarkup(createElement(ChartTable, { frame, hubbleConstant: 70 }));
    expect([...table.matchAll(/<th scope="col">([^<]*)</g)].map(([, heading]) => heading)).toEqual(
      ["Time", "Size, compared with today", "Expansion rate, in km/s per megaparsec", "Event"]);
    return [...table.matchAll(/<td>([^<]*)<\/td><td>([^<]*)<\/td><td>([^<]*)<\/td><td>Smallest size<\/td>/g)].map(([, ...row]) => row);
  };
  // With dark energy alone, the size is √((Λ − 1)/Λ) cosh(√Λ t), if t is the time since it was smallest.
  const ago = (Math.acosh(Math.SQRT2) / Math.SQRT2) * inBillionYears(1, 70);
  expect(rows(2)).toEqual([[`${ago.toFixed(2)} billion years ago`, Math.SQRT1_2.toFixed(3), "0"]]);
  // These two were smallest 1.78 and 1.503 Hubble times ago, and the charts begin 1.5 ago.
  for (const lambda of [1.1, 1.168]) expect(rows(lambda)).toEqual([]);
});

test("at the Big Bang and at the Big Crunch, there is no number for the expansion rate", () => {
  const frame = frameOf({ radiation: 0, matter: 2, lambda: 0 }, true);
  const table = renderToStaticMarkup(createElement(ChartTable, { frame, hubbleConstant: 70 }));
  // Each row has the time, the size, the rate and the event.
  const events = [...table.matchAll(/<td>([^<]*)<\/td><td>([−\d.a-z ]+)<\/td><td>([A-Z][^<]*)<\/td>/g)]
    .map(([, size, rate, event]) => [event, size, rate]);
  expect(events).toEqual([["Big Bang", "0", "no limit"], ["Today", "1", "70.00"], ["Largest size", "2", "0"], ["Big Crunch", "0", "no limit"]]);
  for (const time of [frame.since, frame.until]) {
    const tip = renderToStaticMarkup(createElement(Tip, { frame, time, hubbleConstant: 70, chart: "size" }));
    expect(tip).toMatch(/^<strong>0 × today’s size<\/strong><span>/);
  }
});
