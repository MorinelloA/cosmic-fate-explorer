import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { type Choice, RANGES, toUniverse, wholeNumber } from "../model/choice.ts";
import { frameOf } from "../model/frame.ts";
import { conditionsAt } from "../model/moment.ts";
import { Panel } from "./Moment.tsx";

const universe = (matter: string, lambda: string, radiation = "0.0000922"): Choice => ({
  matter: wholeNumber("matter", matter) ?? NaN, lambda: wholeNumber("lambda", lambda) ?? NaN,
  radiation: wholeNumber("radiation", radiation) ?? NaN, hubble: 6736,
});

/** The first paragraph of the panel, and what stands behind each name */
function panel(choice: Choice, moment: number, undecided = false) {
  const now = conditionsAt(toUniverse(choice), frameOf(toUniverse(choice), !undecided), moment);
  if (!now) throw new Error("this universe doesn't have that moment");
  const made = renderToStaticMarkup(<Panel choice={choice} now={now} undecided={undecided} />);
  const numbers = [...made.matchAll(/<dt>(.+?)<\/dt><dd>(.+?)<\/dd>/g)].map(([, name = "", value = ""]) => [name, value] as const);
  return { text: /<p>(.+?)<\/p>/.exec(made)?.[1] ?? "", numbers: Object.fromEntries(numbers) };
}

/** What the panel says about the speed, without the times before it */
const speed = (choice: Choice, moment: number) => panel(choice, moment).text.split("This model universe ")[1];
const FALLS = "Its expansion rate falls all the same, because it is a speed per distance, and the distances grow by a larger percentage "
  + "than the speeds.";

test.each([
  // In Planck's model the growth speeds up since (0.3153 / (2 · 0.6846078))^(1/3) = 0.613 of today's size, 6.1 billion years ago.
  ["Planck’s model 8 billion years ago", "0.3153", "0.6846078", -550, "grows, but more and more slowly."],
  ["Planck’s model 5 billion years ago", "0.3153", "0.6846078", -345, `grows faster and faster. ${FALLS}`],
  ["matter alone, on the way out", "2", "0", 1000, "grows, but more and more slowly."],
  ["matter alone, on the way back", "2", "0", 5000, "shrinks faster and faster."],
  ["much dark energy, before the smallest size", "0.3", "2", -1300, "shrinks, but more and more slowly."],
  // Here the rate rises. It is 0 at the smallest size.
  ["much dark energy, after it", "0.3", "2", -500, "grows faster and faster."],
])("the panel says how the speed changes: %s", (_, matter, lambda, moment, words) => {
  expect(speed(universe(matter, lambda), moment)).toBe(words);
});

test("the panel explains a rate that falls although the growth doesn’t slow down, and says nothing of the kind elsewhere", () => {
  // With nothing but Λ in flat space, the rate stays the same.
  for (const moment of [-1500, -700, 0, 300, 1500]) expect(speed(universe("0", "1", "0"), moment)).toBe("grows faster and faster.");
  // Anywhere else, two moments show how the rate and the speed a' change.
  const number = (name: "matter" | "lambda" | "radiation") => fc.integer({ min: RANGES[name][0], max: RANGES[name][1] });
  const choices = fc.record({ matter: number("matter"), lambda: number("lambda"), radiation: number("radiation"), hubble: fc.constant(6736) });
  const seen = { explained: 0, rises: 0, others: 0 };
  fc.assert(fc.property(choices, fc.integer({ min: -1000, max: 3000 }), (choice, moment) => {
    const at = (moment: number) => conditionsAt(toUniverse(choice), frameOf(toUniverse(choice), true), moment);
    const [before, now, after] = [at(moment - 1), at(moment), at(moment + 1)];
    fc.pre(before !== undefined && now !== undefined && after !== undefined);
    const [rate, faster] = [after.rate - before.rate, after.rate * after.size - before.rate * before.size];
    fc.pre(Math.min(Math.abs(rate), Math.abs(faster), Math.abs(now.rate)) > 1e-7);
    const expected = now.rate > 0 && faster > 0 && rate < 0;
    seen[expected ? "explained" : now.rate > 0 && faster > 0 ? "rises" : "others"]++;
    expect(panel(choice, moment).text.includes(FALLS)).toBe(expected);
  }), { numRuns: 2000 });
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(50);
});

test("where nothing pushes or pulls, or both alike, the speed is steady at that moment", () => {
  expect(speed(universe("0", "0", "0"), -400)).toBe(`grows at a steady speed. ${FALLS}`);
  expect(speed(universe("0.4", "0.2", "0"), 0)).toBe(`grows at a steady speed. ${FALLS}`);
  expect(speed(universe("0.4", "0.2", "0"), 10)).toBe(`grows faster and faster. ${FALLS}`);
});

test("the panel counts the time since the Big Bang and until the Big Crunch, where there is one", () => {
  // Planck's age of 13.795 billion years, less 0.36 Hubble times of 14.516 billion years
  expect(panel(universe("0.3153", "0.6846078"), -360).text).toMatch(/^8\.57 billion years after the Big Bang\. This/);
  // Matter alone, twice as much as in flat space: 2π Hubble times in all, and today π/2 − 1 are over.
  const [, since, left] = /^([\d.]+) billion years after the Big Bang, and ([\d.]+) billion years before the Big Crunch\. This/
    .exec(panel(universe("2", "0", "0"), 3000).text) ?? [];
  expect(Number(since)).toBeCloseTo((Math.PI / 2 + 2) * 14.516, 1);
  expect(Number(left)).toBeCloseTo((1.5 * Math.PI - 2) * 14.516, 1);
  // Today's age stands further down, with a proof.
  expect(panel(universe("2", "0", "0"), 0).text).toMatch(/^82\.9 billion years before the Big Crunch\. This/);
  expect(panel(universe("0.3", "2"), -1300).text).toMatch(/^This/);
});

test("all numbers belong to the same moment, and to the chosen Hubble constant", () => {
  // Matter and radiation in closed space, on the way back. [8] in docs/science.md has formulas for the size and the time over η.
  // They give the size 1.13164, 0.77408 times today's rate, and 5.57076 of 6.28224 Hubble times of 19.5558 billion years.
  const { text, numbers } = panel({ ...universe("2", "0", "0.0001"), hubble: 5000 }, 5000);
  expect(text).toMatch(/^109 billion years after the Big Bang, and 13\.9 billion years before the Big Crunch\. This/);
  expect(numbers).toEqual({
    "Size": "1.132 × today’s size", "Expansion rate": "−38.7 km/s per megaparsec", "Background light": "2.41 kelvin",
    "Matter": "1.38", "Radiation": "0.000061", "Dark energy": "0",
  });
});

test("the numbers have three digits, apart from a size above 1 and from dark energy", () => {
  // Here the size is 1 − cos θ, the time since the Big Bang is θ − sin θ, and the rate is sin θ divided by the size squared.
  expect(panel(universe("2", "-0.0000001", "0"), 5300).numbers).toEqual({
    "Size": "0.827 × today’s size", "Expansion rate": "−96.9 km/s per megaparsec", "Background light": "none",
    "Matter": "3.53", "Radiation": "0", "Dark energy": "−0.0000001",
  });
  // Planck's model is 2.431 times as large after one Hubble time, and 3.124 times after 1.3 of them.
  expect(panel(universe("0.3153", "0.6846078"), 1000).numbers).toMatchObject({ "Radiation": "0.00000264", "Dark energy": "0.6846078" });
  expect(panel(universe("0.3153", "0.6846078"), 1300).numbers).toMatchObject({ "Radiation": "less than a millionth" });
});

test("near the border, the panel says that its numbers for the future may be wrong", () => {
  const warning = "So close to the border between the two fates, the numbers for moments after today may be wrong.";
  expect(panel(universe("1", "0"), 100, true).text).toContain(warning);
  expect(panel(universe("1", "0"), 100).text).not.toContain(warning);
});
