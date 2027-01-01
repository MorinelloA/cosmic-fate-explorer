import * as fc from "fast-check";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { frameOf, inBillionYears, multiple, within } from "../model/frame.ts";
import { history, sizeAt } from "../model/history.ts";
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

test("the other curve goes on to the edge of the chart, and no curve runs through the name of a line", () =>
  fc.assert(fc.property(universe, fc.boolean(), width, fc.integer({ min: 210, max: 350 }), (one, whole, wide, high) => {
    const frame = frameOf(one, whole);
    const other = within(frame, planck);
    const last = other.moments.at(-1);
    expect(last && (last.time > frame.until || last.size > 1.1 * frame.tallest)).toBe(true);
    const lines = linesOf(frame, other, wide, high);
    expect(lines.length).toBeGreaterThan(0);
    // Above the curves are 10 pixels, and below them 30 for the axis.
    const pixels = (high - 40) / (frame.tallest * 1.02);
    for (const { text, from, top } of lines) {
      for (let place = from; place <= from + 6 * text.length; place += 0.5) {
        for (const curve of [frame.history, other]) {
          const y = high - 30 - (sizeAt(curve, frame.since + (place / wide) * (frame.until - frame.since)) ?? 0) * pixels;
          expect(y > top + 1 && y < top + 14 ? `${text} at ${from} is crossed at ${place}` : "free").toBe("free");
        }
      }
    }
  }), { numRuns: 200 }));

test("the curve looks smooth: its straight lines are less than a tenth of a pixel away from the real one", () =>
  fc.assert(fc.property(fc.oneof(universe, universe.map((one) => ({ ...one, radiation: 0, matter: 0 }))), (one) => {
    const frame = frameOf(one, true);
    const { moments } = frame.history;
    const [x, y] = [760 / (frame.until - frame.since), 310 / frame.tallest];
    const gaps = moments.slice(1).map((to, i) => {
      const from = moments[i] ?? to;
      const [wide, high] = [x * (to.time - from.time), y * (to.size - from.size)];
      // In the middle between the two points, and at right angles to the line
      const above = y * ((sizeAt(frame.history, (from.time + to.time) / 2) ?? 0) - (from.size + to.size) / 2);
      return Math.abs(above * wide) / (Math.hypot(wide, high) || 1);
    });
    expect(Math.max(...gaps)).toBeLessThan(0.1);
  }), { numRuns: 500 }));

test.each([0.05, 0.3, 0.7, 0.95, 1.05, 1.5, 2])("with %d matter in flat space, every digit in the tip and the table is right", (matter) => {
  const [lambda, hubbleConstant] = [1 - matter, 70];
  const frame = frameOf({ radiation: 0, matter, lambda }, true);
  // The formula of V16 in docs/science.md
  const right = (time: number) => {
    const x = 1.5 * Math.sqrt(Math.abs(lambda)) * (time - frame.since);
    return multiple(Math.cbrt((matter / Math.abs(lambda)) * (lambda > 0 ? Math.sinh(x) : Math.sin(x)) ** 2));
  };
  for (let i = 1; i < 700; i++) {
    const time = frame.since + (i / 700) * (frame.until - frame.since);
    const tip = renderToStaticMarkup(createElement(Tip, { frame, time, hubbleConstant }));
    expect(/<strong>([\d.]+) ×/.exec(tip)?.[1]).toBe(right(time));
  }
  const table = renderToStaticMarkup(createElement(ChartTable, { frame, hubbleConstant }));
  const rows = [...table.matchAll(/<td>(in )?([\d.]+) (m|b)illion years(?: ago)?<\/td><td>([\d.]+)<\/td><td><\/td>/g)];
  expect(rows.length).toBeGreaterThan(5);
  for (const [, ahead, number, unit, size] of rows) {
    const billions = Number(number) / (unit === "m" ? 1000 : 1);
    expect(size).toBe(right(((ahead ? 1 : -1) * billions) / inBillionYears(1, hubbleConstant)));
  }
});
