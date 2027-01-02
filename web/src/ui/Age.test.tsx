import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { Choice } from "../model/choice.ts";
import type { Claim } from "./Badge.tsx";

// Here the window behind the label is open.
vi.mock(import("./Badge.tsx"), async (original) => ({
  ...(await original()),
  Claim: ({ title, content, children }: Parameters<typeof Claim>[0]) => <div>{title}: {content} {children}</div>,
}));
const { RANGES, toUniverse } = await import("../model/choice.ts");
const { frameOf } = await import("../model/frame.ts");
const { history } = await import("../model/history.ts");
const { Age } = await import("./Age.tsx");

/** What the page says about an age, and in the window behind that */
const wordsOf = (choice: Choice): string =>
  renderToStaticMarkup(<Age choice={choice} frame={frameOf(toUniverse(choice), true)} bounds={undefined} />).replace(/<[^>]*>/g, "");
const began = (choice: Choice): boolean => history(toUniverse(choice), 0, 0).age !== undefined;

const NONE = "No Big Bang: It has no age, because it had no Big Bang.";
/** The reasons why a universe without a Big Bang can’t be ours: how small it was, or what is in it */
const SIZE = "The background light comes from a time when our universe was about 1,100 times smaller than today. That was measured. This model "
  + "universe was never that small, so it can’t be ours.";
const CONTENTS = "There is nothing but dark energy in this model universe. Ours has matter too, since we are made of it. So this one can’t be "
  + "ours.";
/** What it says instead if it can’t tell whether there was a Big Bang */
const UNCLEAR = /^Whether it had a Big Bang: This page can’t tell whether it had a Big Bang, so it gives no age\. Long ago it nearly stood still, at (\S+) times its present size\. The smallest difference decides what was before that\. With a little less dark energy, there was a Big Bang\. With a little more, there was none\. This universe is too close to the border between the two for this page, which calculates with 16 digits\.$/;

/** The least dark energy with which such a universe had no Big Bang. Right there it was smaller once than with any more of it. */
function least(choice: Choice): number | undefined {
  let [low, high] = RANGES.lambda;
  if (began({ ...choice, lambda: high })) return undefined;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (began({ ...choice, lambda: middle })) low = middle;
    else high = middle;
  }
  return high;
}

test("why a universe without a Big Bang can’t be ours is right for each of them, also for those that were tiny once", async () => {
  // Nothing at all as often as a little, and a little as often as a lot
  const upTo = (most: number) => fc.oneof(fc.constant(0), fc.nat(1000).map((part) => Math.round(most ** (part / 1000))));
  const seen = { size: 0, contents: 0, smallest: 1 };
  await fc.assert(fc.property(upTo(RANGES.matter[1]), upTo(RANGES.radiation[1]), upTo(2e7), (matter, radiation, more) => {
    const some = { matter, radiation, lambda: 0, hubble: 7000 };
    const first = least(some);
    fc.pre(first !== undefined);
    for (const lambda of [first, Math.min(first + more, RANGES.lambda[1])]) {
      const words = wordsOf({ ...some, lambda });
      if (matter + radiation === 0) {
        seen.contents++;
        expect(words.startsWith(NONE)).toBe(true);
        expect(words.endsWith(` ${CONTENTS}`)).toBe(true);
      } else if (!UNCLEAR.test(words)) {
        seen.size++;
        expect(words.startsWith(NONE)).toBe(true);
        expect(words.endsWith(` ${SIZE}`)).toBe(true);
        // The bound from Age.tsx
        const bound = Math.max(Math.cbrt(matter / (2 * lambda)), (radiation / lambda) ** (1 / 4));
        const smallest = Number(/ Before today it was never smaller than (\S+) times its present size, and before that it was larger\. /.exec(words)?.[1]);
        seen.smallest = Math.min(smallest, seen.smallest);
        expect(400 * bound).toBeGreaterThan(1);
        // The page rounds to three digits.
        expect(smallest).toBeGreaterThan(0.995 * bound);
      }
    }
  }), { numRuns: 100, examples: [[0, 0, 0], [0, 0, 1], [1, 0, 0], [10, 0, 0], [0, 1, 0]] });
  // On average, these are 50 and 100 or more.
  expect(Math.min(seen.size, seen.contents)).toBeGreaterThan(8);
  // That one has a ten-millionth of matter, and no radiation.
  expect(seen.smallest).toBeLessThan(0.004);
});

test.each([
  [5_280_945, 20_375_156, 922, "0.506"], [5_000_000, 20_000_000, 0, "0.5"], [10, 10_001_880, 0, "0.00794"], [0, 10_020_010, 10, "0.0316"],
])("with matter %d, dark energy %d and radiation %d, the page says neither that there was a Big Bang nor that there was none", (matter, lambda, radiation, size) => {
  const words = wordsOf({ matter, lambda, radiation, hubble: 6736 });
  expect(UNCLEAR.exec(words)?.[1]).toBe(size);
});

test("with nothing but dark energy, in flat space, a universe gets smaller and smaller without an end", () => {
  expect(wordsOf({ matter: 0, lambda: 10_000_000, radiation: 0, hubble: 6736 }))
    .toBe(`${NONE} Going back in time, it gets smaller and smaller, but it never was at size 0. ${CONTENTS}`);
});
