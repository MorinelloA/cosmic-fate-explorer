import * as fc from "fast-check";
import { expect, test } from "vitest";
import { type Letter, NARROWEST, setLine, STEPS, WIDEST } from "./letters.ts";

/** Letters that get wider with the width axis, as those of a font do */
const letter: fc.Arbitrary<Letter> = fc.tuple(fc.double({ min: 0.1, max: 0.5, noNaN: true }), fc.double({ min: 0.2, max: 1, noNaN: true }))
  .map(([narrow, more]) => STEPS.map((_, i) => narrow + (more * i) / (STEPS.length - 1)));
const space = (some: Letter, width: number): number => {
  const [narrow = 0, wide = 0] = [some[0], some.at(-1)];
  return narrow + ((width - NARROWEST) / (WIDEST - NARROWEST)) * (wide - narrow);
};

test("the letters fill the line exactly, in their order, and are wider where the universe is larger", () =>
  fc.assert(fc.property(fc.array(letter, { minLength: 5, maxLength: 20 }), fc.double({ min: 0.1, max: 0.9, noNaN: true }), fc.boolean(),
    (letters, fill, grows) => {
      const [least, most] = [NARROWEST, WIDEST].map((width) => letters.reduce((sum, some) => sum + space(some, width), 0)) as [number, number];
      const length = least + fill * (most - least);
      const { widths, middles, gap } = setLine(letters, length, (place) => (grows ? place : 1 - place));
      const all = letters.reduce((sum, some, i) => sum + space(some, widths[i] ?? 0), 0);
      expect(all + gap * (letters.length - 1)).toBeCloseTo(length, 9);
      expect(gap).toBeGreaterThan(-1e-9);
      expect(gap).toBeLessThan(1e-3);
      widths.forEach((width, i) => {
        expect(width).toBeGreaterThanOrEqual(NARROWEST);
        expect(width).toBeLessThanOrEqual(WIDEST);
        const [before, previous] = [widths[i - 1], middles[i - 1]];
        if (before === undefined || previous === undefined) return;
        expect(middles[i]).toBeGreaterThan(previous);
        expect(grows ? width - before : before - width).toBeGreaterThan(-1e-6);
      });
    })));

test("if even the widest letters can’t fill the line, there is space between them", () => {
  const letters = Array.from({ length: 5 }, () => STEPS.map((width) => width / 100));
  const { widths, gap } = setLine(letters, 11.5, () => 1);
  expect(widths).toEqual(Array(5).fill(WIDEST));
  expect(gap).toBeCloseTo(1, 9);
});
