import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Choice, RANGES, toUniverse } from "./choice.ts";
import { history } from "./history.ts";
import { map, presets, type Tile, tiles, verdictOn } from "./results.ts";

const verdict = (choice: Choice, all?: readonly Tile[]) => verdictOn(choice, toUniverse(choice), all);
const at = (matter: number, lambda: number): Choice => ({ matter: matter * 1e7, lambda: lambda * 1e7, radiation: 922, hubble: 6736 });

test("both models of Planck’s team expand forever", () => {
  expect(presets).toHaveLength(2);
  for (const { choice } of presets) expect(verdict(choice)).toMatchObject({ tile: { fate: "expands_forever" }, agrees: true });
});

test("V8: the ages that the page calculates for them lie between the proved bounds", () => {
  for (const { choice, age } of presets) {
    const calculated = history(toUniverse(choice), 0, 0).age;
    expect(calculated).toBeGreaterThan(age.low / 1e9);
    expect(calculated).toBeLessThan(age.high / 1e9);
  }
});

test("V8: the page’s calculation agrees with every theorem of the map, wherever the sliders are", () => {
  const { matter, lambda, radiation } = RANGES;
  const any = ([min, max]: readonly [number, number]) => fc.integer({ min, max });
  return fc.assert(fc.property(any(matter), any(lambda), any(radiation), (m, l, r) => {
    const choice = { matter: m, lambda: l, radiation: r, hubble: 7000 };
    const { tile, agrees } = verdict(choice);
    expect(agrees).toBe(true);
    const inside = (number: number, [low, high]: readonly [number, number]) => number * map.unit >= low * 1e7 && number * map.unit <= high * 1e7;
    expect(inside(m, tile.matter) && inside(l, tile.lambda) && l * map.unit !== tile.lambda[1] * 1e7).toBe(true);
  }), { numRuns: 5000 });
});

describe("on an edge", () => {
  const { unit } = map;
  const tile = (number: number, lambda: readonly [number, number], fate: Tile["fate"], matter: readonly [number, number] = [0, unit]): Tile =>
    ({ number, matter, lambda, fate, hint: [] });

  test("the upper end of Λ belongs to the tile above", () => {
    const two = [tile(0, [-unit, 0], "turns_back"), tile(1, [0, unit], "undecided")];
    expect(verdict(at(0.5, 0), two).tile.number).toBe(1);
    expect(verdict({ ...at(0.5, 0), lambda: -1 }, two).tile.number).toBe(0);
    expect(verdict(at(0.5, -1), two).tile.number).toBe(0);
  });

  test("a theorem goes before a tile without one", () => {
    const two = [tile(0, [0, unit], "undecided"), tile(1, [0, unit], "expands_forever", [unit, 2 * unit])];
    expect(verdict(at(1, 0.5), two).tile.number).toBe(1);
  });
});

test("a proof counts more than the page’s calculation", () => {
  const { choice } = presets[0] ?? { choice: at(0.3, 0.7) };
  const wrong = tiles.map((tile): Tile => ({ ...tile, fate: "turns_back" }));
  expect(verdict(choice, wrong)).toMatchObject({ tile: { fate: "turns_back" }, agrees: false });
});

test("nothing is said about universes outside of the map", () => {
  expect(() => verdict({ ...at(0.3, 0.7), radiation: 1001 })).toThrow(RangeError);
  expect(() => verdict(at(3.1, 0))).toThrow(RangeError);
  expect(() => verdict(at(1, 3))).toThrow(RangeError);
});
