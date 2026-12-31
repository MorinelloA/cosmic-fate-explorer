import * as fc from "fast-check";
import { expect, test } from "vitest";
import { frameOf, within } from "../model/frame.ts";
import { history, sizeAt } from "../model/history.ts";
import { axisLabels, linesOf } from "./Chart.tsx";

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
