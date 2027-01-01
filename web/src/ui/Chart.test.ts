import * as fc from "fast-check";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { type Frame, frameOf, inBillionYears, multiple, perMegaparsec, within } from "../model/frame.ts";
import { type Graph, ratesOf, sizesOf } from "../model/graph.ts";
import { history } from "../model/history.ts";
import { axisLabels, ChartTable, linesOf, Tip } from "./Chart.tsx";

const planck = history({ radiation: 0.0000922, matter: 0.3153, lambda: 0.6846078 }, -1.5, 25);
/** The page counts densities in ten-millionths. */
const density = (min: number, max: number) => fc.integer({ min: min * 1e7, max: max * 1e7 }).map((number) => number / 1e7);
const universe = fc.record({ radiation: density(0, 0.0001), matter: density(0, 3), lambda: density(-1, 3) });
const width = fc.integer({ min: 280, max: 760 });

test("the axis has a time, and no label touches another", () =>
  fc.assert(fc.property(universe, fc.boolean(), width, fc.integer({ min: 60, max: 80 }), (one, whole, wide, hubbleConstant) => {
    const labels = axisLabels(frameOf(one, whole), hubbleConstant, wide).toSorted((a, b) => a.from - b.from);
    expect(labels.some(({ text }) => /^[+−][\d,.]+( .+ years)?$/.test(text))).toBe(true);
    labels.forEach(({ from, to }, i) => {
      expect(from).toBeGreaterThanOrEqual(i > 0 ? (labels[i - 1]?.to ?? 0) + 10 : 0);
      expect(to).toBeLessThanOrEqual(wide);
    });
  }), { numRuns: 500 }));

test("the other curve goes on to the edge of the chart", () =>
  fc.assert(fc.property(universe, fc.boolean(), (one, whole) => {
    const frame = frameOf(one, whole);
    const last = within(frame, planck).moments.at(-1);
    expect(last && (last.time > frame.until || last.size > 1.1 * frame.tallest)).toBe(true);
  }), { numRuns: 200 }));

// Above each chart are 10 pixels. Below the sizes are 30 for the times, and below the rates 10.
test.each<[string, (frame: Frame) => Graph, [number, number], number]>([
  ["size", (frame) => sizesOf(frame, { name: "Planck", history: within(frame, planck) }), [200, 350], 30],
  ["expansion rate", (frame) => ratesOf(frame, 67.36), [120, 120], 10],
])("in the chart of the %s, no curve runs through the name of a line, and no name touches another", (_, graphOf, [min, max], below) =>
  fc.assert(fc.property(universe, fc.boolean(), width, fc.integer({ min, max }), (one, whole, wide, high) => {
    const frame = frameOf(one, whole);
    const graph = graphOf(frame);
    const lines = linesOf(frame, graph, { width: wide, height: high, below });
    expect(lines.length).toBeGreaterThan(0);
    const pixels = (high - 10 - below) / (graph.to - graph.from);
    for (const { text, from, to, top } of lines) {
      for (let place = from; place <= from + 6 * text.length; place += 0.5) {
        for (const { at } of graph.other ? [graph.curve, graph.other] : [graph.curve]) {
          const y = high - below - ((at(frame.since + (place / wide) * (frame.until - frame.since)) ?? 0) - graph.from) * pixels;
          expect(y > top + 1 && y < top + 14 ? `${text} at ${from} is crossed at ${place}` : "free").toBe("free");
        }
      }
      const near = lines.filter((line) => line.from < to && from < line.to && Math.abs(line.top - top) < 13);
      expect(near.map(({ text }) => text)).toEqual([text]);
    }
    // The last one is “Six times the matter” on a phone. There, the curve leaves little room for the names of the rates.
  }), { numRuns: 200, examples: [[{ radiation: 0.0000922, matter: 2, lambda: 0 }, true, 288, min]] }));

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
    const tip = renderToStaticMarkup(createElement(Tip, { frame, time, hubbleConstant }));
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
  const events = [...table.matchAll(/<td>([^<]*)<\/td><td>([−\d.a-z ]+)<\/td><td>([A-Z][^<]*)<\/td>/g)].map(([, size, rate, event]) => [event, size, rate]);
  expect(events).toEqual([["Big Bang", "0", "no limit"], ["Today", "1", "70.00"], ["Largest size", "2", "0"], ["Big Crunch", "0", "no limit"]]);
  for (const time of [frame.since, frame.until]) {
    const tip = renderToStaticMarkup(createElement(Tip, { frame, time, hubbleConstant: 70 }));
    expect(tip).toMatch(/^<strong>0 × today’s size<\/strong><span>/);
  }
});
