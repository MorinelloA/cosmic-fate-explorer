import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { between, type Choice, fromLink, RANGES, same, toLink, toUniverse, wholeNumber } from "./choice.ts";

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
