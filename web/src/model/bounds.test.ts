import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { heightOf, loadBounds, type Plane, tileWith } from "./bounds.ts";
import { type Choice, RANGES, toUniverse } from "./choice.ts";
import { history } from "./history.ts";
import { verdictOn } from "./results.ts";

const bounds = await loadBounds();
const any = ([min, max]: readonly [number, number]) => fc.integer({ min, max });
const choices: fc.Arbitrary<Choice> =
  fc.record({ matter: any(RANGES.matter), lambda: any(RANGES.lambda), radiation: any(RANGES.radiation), hubble: fc.constant(7000) });

test("V8: the ages and the largest sizes that the page calculates lie between the proved bounds, wherever the sliders are", async () => {
  let [ages, turnarounds] = [0, 0];
  await fc.assert(fc.property(choices, (choice) => {
    const calculated = history(toUniverse(choice), 0, 0);
    const [age, turnaround] = [tileWith(bounds.ages, choice), tileWith(bounds.turnarounds, choice)];
    if (age) {
      ages++;
      expect(calculated.age).toBeGreaterThan(heightOf(age.low, choice));
      expect(calculated.age).toBeLessThan(heightOf(age.high, choice));
    }
    if (turnaround) {
      turnarounds++;
      expect(calculated.turnaround?.size).toBeGreaterThanOrEqual(turnaround.low / 1000);
      expect(calculated.turnaround?.size).toBeLessThanOrEqual(turnaround.high / 1000);
      expect(verdictOn(choice, toUniverse(choice)).tile.fate).not.toBe("expands_forever");
    }
  }), { numRuns: 5000 });
  expect(ages).toBeGreaterThan(3000);
  expect(turnarounds).toBeGreaterThan(1000);
});

describe("a tile", () => {
  const square = (matter: readonly [number, number], lambda: readonly [number, number]) => ({ matter, lambda });
  const drawn = { unit: 10, radiation: [0, 1], tiles: [square([0, 5], [-10, 0]), square([5, 9], [-10, 0]), square([0, 9], [0, 5])] } as const;
  const at = (matter: number, lambda: number, radiation = 0) =>
    tileWith(drawn, { matter: matter * 1e7, lambda: lambda * 1e7, radiation, hubble: 7000 })?.number;

  test("has a universe with it, and its number is its place in the file", () => {
    expect([at(0.2, -0.5), at(0.6, -0.5), at(0.6, 0.2)]).toEqual([0, 1, 2]);
  });
  test("doesn’t have the upper end of Λ, but the other three ends", () => {
    expect([at(0.5, -1), at(0.2, 0), at(0.9, 0), at(0.2, 0.5)]).toEqual([0, 2, 2, undefined]);
  });
  test("has only so much radiation", () => {
    expect([at(0.2, 0, 1_000_000), at(0.2, 0, 1_000_001)]).toEqual([2, undefined]);
  });
});

test("the sum behind an age is exact for every place of the sliders", () => {
  expect(heightOf([1_000_000, -500_000, 0, 250_000], { matter: 7, lambda: -20_000_000, radiation: 1000, hubble: 7000 })).toBe(0.49995);
  const most = ([one, r, m, l]: Plane) => [one * 1e7, r * RANGES.radiation[1], m * RANGES.matter[1], l * RANGES.lambda[1]]
    .reduce((sum, part) => sum + Math.abs(part), 0);
  expect(Math.max(...bounds.ages.tiles.flatMap(({ low, high }) => [most(low), most(high)]))).toBeLessThan(2 ** 53);
});
