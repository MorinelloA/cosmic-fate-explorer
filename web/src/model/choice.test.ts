import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { between, type Choice, decimal, fromLink, RANGES, same, sameTime, toLink, toUniverse, wholeNumber } from "./choice.ts";
import { inBillionYears } from "./frame.ts";

const number = ([min, max]: readonly [number, number]) => fc.integer({ min, max });
const anyChoice: fc.Arbitrary<Choice> = fc.record({
  matter: number(RANGES.matter),
  lambda: number(RANGES.lambda),
  radiation: number(RANGES.radiation),
  hubble: number(RANGES.hubble),
});

test("a link leads back to exactly the same universe and moment", () =>
  fc.assert(fc.property(anyChoice, fc.integer({ min: -1e7, max: 1e7 }), (choice, moment) => {
    expect(fromLink(toLink(choice, moment))).toEqual({ choice, moment });
  })));

describe("the universe to compare with, in a link", () => {
  const link = "matter=0.3&lambda=0.7&radiation=0&hubble=70";
  const choice = { matter: 3_000_000, lambda: 7_000_000, radiation: 0, hubble: 7000 };
  const other = { matter: 20_000_000, lambda: -1, radiation: 922, hubble: 6736 };
  const its = ["other-matter=2", "other-lambda=-0.0000001", "other-radiation=0.0000922", "other-hubble=67.36"];

  test("is missing if it isn’t a special one, so that links from before there was any still are the same", () => {
    expect(toLink(choice, 0)).toBe(link);
    expect(fromLink(link)).toEqual({ choice, moment: 0, other: undefined });
  });

  test("stands behind the moment, with the same names", () => {
    expect(toLink(choice, 500, other)).toBe([link, "moment=0.5", ...its].join("&"));
    expect(toLink(choice, 0, other)).toBe([link, ...its].join("&"));
  });

  test("leads back to exactly the same two universes, and the same moment", () =>
    fc.assert(fc.property(anyChoice, anyChoice, fc.integer({ min: -1e7, max: 1e7 }), (one, two, moment) => {
      expect(fromLink(toLink(one, moment, two))).toEqual({ choice: one, moment, other: two });
    })));

  test("is refused if one of its numbers is missing or wrong", () => {
    expect(fromLink([link, ...its].join("&"))).toEqual({ choice, moment: 0, other });
    its.forEach((part, i) => {
      expect(fromLink([link, ...its.toSpliced(i, 1)].join("&"))).toBeUndefined();
      expect(fromLink([link, part].join("&"))).toBeUndefined();
      for (const wrong of ["", "101", "x", "1e1"]) {
        expect(fromLink([link, ...its.with(i, `${part.split("=")[0]}=${wrong}`)].join("&"))).toBeUndefined();
      }
    });
  });
});

describe("the same time in a universe with another Hubble constant", () => {
  const years = (moment: number, choice: Choice) => inBillionYears(moment / 1000, decimal("hubble", choice));

  test("is the same in years, as exactly as a moment can be", () =>
    fc.assert(fc.property(anyChoice, anyChoice, fc.integer({ min: -5e6, max: 5e6 }), (from, to, moment) => {
      const there = sameTime(moment, from, to);
      expect(Number.isInteger(there)).toBe(true);
      expect(Math.abs(years(there, to) - years(moment, from))).toBeLessThanOrEqual(0.5001 * years(1, to));
    })));

  test("is today if it was today, and never one that a link can’t have", () =>
    fc.assert(fc.property(anyChoice, anyChoice, fc.constantFrom(-1e7, -9e6, 0, 9e6, 1e7), (from, to, moment) => {
      const there = sameTime(moment, from, to);
      if (moment === 0) expect(there).toBe(0);
      expect(fromLink(toLink(to, there, from))).toEqual({ choice: to, moment: there, other: from });
    })));
});

describe("the moment in a link", () => {
  const link = "matter=0.3&lambda=0.7&radiation=0&hubble=70";
  const choice = { matter: 3_000_000, lambda: 7_000_000, radiation: 0, hubble: 7000 };

  test("is missing if it is today, so that links from before there were any moments still are the same", () => {
    expect(toLink(choice, 0)).toBe(link);
    expect(fromLink(link)).toEqual({ choice, moment: 0 });
  });

  test.each([["0.5", 500], ["-0.35", -350], ["12", 12_000], ["-0", 0], ["10000", 10_000_000]])("%s is exact", (text, moment) =>
    expect(fromLink(`${link}&moment=${text}`)).toEqual({ choice, moment }));

  test.each(["", "0.1234", "10000.001", "-10001", "x", "1e3", "NaN"])("%s is refused", (text) =>
    expect(fromLink(`${link}&moment=${text}`)).toBeUndefined());
});

describe("a number in a link", () => {
  test.each([
    ["0.3153", 3_153_000],
    ["2.9999999", 29_999_999],
    ["-1", -10_000_000],
    ["0.0000001", 1],
    ["-0", 0],
  ])("%s is exact", (text, whole) => expect(wholeNumber("lambda", text)).toBe(whole));

  test.each(["", "3", "-1.0000001", "0.12345678", "1e-3", ".5", "5.", " 1", "0x1", "NaN", "Infinity"])("%s is refused", (text) =>
    expect(wholeNumber("lambda", text)).toBeUndefined());
});

test.each(["", "matter=0.3", "matter=0.3&lambda=0.7&radiation=0.01&hubble=70", "matter=a&lambda=0&radiation=0&hubble=70"])(
  "the link %s is refused", (link) => expect(fromLink(link)).toBeUndefined());

test("the way from one universe to another begins and ends exactly there", () =>
  fc.assert(fc.property(anyChoice, anyChoice, (from, to) => {
    expect(same(between(from, to, 0), from)).toBe(true);
    expect(same(between(from, to, 1), to)).toBe(true);
  })));

test("densities are fractions of the critical density", () =>
  expect(toUniverse({ matter: 3_000_000, lambda: -5_000_000, radiation: 922, hubble: 6736 }))
    .toEqual({ matter: 0.3, lambda: -0.5, radiation: 0.0000922 }));
