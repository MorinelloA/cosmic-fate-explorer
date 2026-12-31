import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { bounced, fate } from "../src/model/universe.ts";
import { type AgeMap, type Plane, wholeNumbers } from "./ages.ts";
import { cutUp, type Place } from "./cuts.ts";
import { backHints, type Box, foreverHints } from "./hints.ts";
import { ask } from "./kernel.ts";
import type { FateMap } from "./map.ts";
import { stopOf, type TurnaroundMap } from "./turnarounds.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
const map: FateMap = read("map");
const ages: AgeMap = read("age-map");
const turnarounds: TurnaroundMap = read("turnaround-map");

/** The step of the sliders on the page, in whole numbers of 1/10,000. All tiles with ages or turnarounds begin and end there. */
const STEP = 50;
const steps = (from: number, to: number) => Array.from({ length: (to - from) / STEP }, (_, i) => from + i * STEP);
/** The squares between the steps that a tile consists of */
const squares = ({ matter, lambda }: Place) => steps(...matter).flatMap((m) => steps(...lambda).map((l) => `${m} ${l}`));
/** The places of the sliders in some tiles. The upper end of Λ isn't in them. */
const places = (tiles: readonly Place[]) =>
  new Set(tiles.flatMap(({ matter: [from, to], lambda }) => squares({ matter: [from, to + STEP], lambda })));

describe("the published files", () => {
  test.each(["map", "ages", "age-map", "turnaround-map", "presets"])("%s.json keeps to its schema", (name) => {
    const validate = new Ajv2020({ allowUnionTypes: true }).compile(read(`${name}.schema`));
    expect(validate(read(name)), JSON.stringify(validate.errors)).toBe(true);
  });

  test("at most 0.2% of the map is undecided", () => {
    const undecided = map.boxes.filter((box) => box.fate === "undecided")
      .reduce((sum, { matter, lambda }) => sum + (matter[1] - matter[0]) * (lambda[1] - lambda[0]), 0);
    expect(undecided).toBeLessThan(0.002 * (map.matter[1] - map.matter[0]) * (map.lambda[1] - map.lambda[0]));
  });

  test("the preview sees the same fate as the kernel", () => {
    const share = fc.double({ min: 0, max: 0.999999, noNaN: true });
    const within = ([low, high]: readonly [number, number], part: number) => (low + part * (high - low)) / map.unit;
    return fc.assert(fc.property(fc.constantFrom(...map.boxes), share, share, share, (box, x, y, z) => {
      const universe = { radiation: within(map.radiation, x), matter: within(box.matter, y), lambda: within(box.lambda, z) };
      expect(box.fate === "undecided" || box.fate === fate(universe)).toBe(true);
    }), { numRuns: 20_000 });
  });

  test("every preset has its age", () => {
    const names = (list: { name: string }[]) => list.map(({ name }) => name);
    expect(names(read("ages").ages)).toEqual(names(read("presets").presets));
  });

  test.each([["ages", ages], ["turnarounds", turnarounds]])("no two tiles with %s overlap", (_, { tiles }) => {
    const all = tiles.flatMap(squares);
    expect(new Set(all).size).toBe(all.length);
  });

  test("the two sums of a tile are at most 0.3% apart, and its two sizes at most 5%", () => {
    const far = ages.tiles.filter(({ matter, lambda, low, high }) => {
      const sum = ([one, r, m, l]: Plane, corner: readonly number[]) =>
        [one * ages.unit, ...[r, m, l].map((times, i) => times * (corner[i] ?? NaN))].reduce((a, b) => a + b);
      // The quotient of two such sums is largest at a corner of the tile.
      const corners = ages.radiation.flatMap((r) => matter.flatMap((m) => lambda.map((l) => [r, m, l])));
      return !corners.every((corner) => sum(low, corner) > 0 && 1000 * sum(high, corner) <= 1003 * sum(low, corner));
    });
    expect(far).toEqual([]);
    expect(turnarounds.tiles.filter(({ low, high }) => 100 * high > 105 * low)).toEqual([]);
  });

  test("few places of the sliders have an age or a turnaround that isn't proved: at most 1.5% and 3% of them", () => {
    const universe = (place: string) => {
      const [m = NaN, l = NaN] = place.split(" ").map(Number);
      return { radiation: 0, matter: m / 10_000, lambda: l / 10_000 };
    };
    const all = squares({ matter: [0, 30_000 + STEP], lambda: [-10_000, 30_000] });
    const born = all.filter((place) => universe(place).matter > 0 && !bounced(universe(place)));
    const turning = all.filter((place) => fate(universe(place)) === "turns_back");
    const without = (some: string[], tiles: readonly Place[]) => {
      const known = places(tiles);
      return some.filter((place) => !known.has(place)).length / some.length;
    };
    expect(without(born, ages.tiles)).toBeLessThan(0.015);
    expect(without(turning, turnarounds.tiles)).toBeLessThan(0.03);
  });
});

describe("cutting a map into tiles", () => {
  const whole: Place = { matter: [0, 800], lambda: [-400, 400] };
  const width = ({ matter }: Place) => matter[1] - matter[0];

  test("cuts where that helps, and only as often as it has to", () => {
    // Here, the gap grows with the range of matter alone.
    const ask = (all: readonly Place[]) => all.map((place) => ({ bounds: { width: width(place) }, gap: width(place) / 1000 }));
    const tiles = cutUp(whole, { step: STEP, close: 0.1, hopeless: () => false, ask });
    expect(tiles).toEqual(Array.from({ length: 8 }, (_, i) => ({ matter: [100 * i, 100 * i + 100], lambda: [-400, 400], width: 100 })));
  });

  test("leaves out what is hopeless, and what the kernel knows nothing about", () => {
    const asked: Place[] = [];
    const ask = (all: readonly Place[]) => {
      asked.push(...all);
      return all.map((place) => (place.matter[0] < 100 || place.lambda[1] > 200 ? undefined : { bounds: {}, gap: width(place) / 1000 }));
    };
    const hopeless = ({ lambda }: Place) => lambda[0] >= 200;
    const tiles = cutUp(whole, { step: STEP, close: 0.3, hopeless, ask });
    expect(tiles.flatMap(squares).toSorted()).toEqual(squares({ matter: [100, 800], lambda: [-400, 200] }).toSorted());
    expect(asked.filter(hopeless)).toEqual([]);
  });
});

test("the turnaround that the search begins with", () => {
  // Without Λ and radiation, matter m turns back at the size m/(m − 1).
  const stop = (matter: number, lambda = 0) => stopOf({ radiation: 0, matter, lambda });
  expect(stop(2)).toBeCloseTo(2, 12);
  expect(stop(1.25)).toBeCloseTo(5, 12);
  expect([stop(1), stop(0.3, 0.7)]).toEqual([Infinity, Infinity]);
  // The kernel can't write a size of 1001 as a number of thousandths.
  expect(stop(1.001)).toBe(Infinity);
});

describe("hints", () => {
  const box = (matter: [number, number], lambda: [number, number], radiation: [number, number] = [0, 1]): Box =>
    ({ unit: 10_000, radiation, matter, lambda });

  test("are the ones on the page about the claims", () => {
    expect(backHints(box([28_750, 30_000], [0, 1250]))).toContainEqual([59, 32]);
    expect(foreverHints(box([10_000, 20_000], [1000, 10_000], [0, 0]))).toContainEqual([2, 0, 1]);
    expect(foreverHints(box([3000, 3300], [6700, 7000]))).toEqual([[0, 0, 1]]);
  });

  test("to turn back lie between the turnaround and the size at which the expansion would speed up again", () => {
    // With matter 2 and nothing else, those are 2 and 3.
    const sizes = backHints(box([20_000, 20_000], [-10_000, 0], [0, 0])).map(([p = 0, q = 0]) => p / q);
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.every((size) => size >= 2 && size < 3)).toBe(true);
  });

  test("fit into the numbers that the kernel takes", () => {
    const part = (max: number) => fc.integer({ min: 1, max });
    return fc.assert(fc.property(part(30_000), part(30_000), part(40_000), part(40_000), (m, dm, l, dl) => {
      const some = box([m, m + dm], [l - 10_000, l - 10_000 + dl]);
      for (const [hints, limits] of [[foreverHints(some), [16, 32, 16]], [backHints(some), [16, 16]]] as const) {
        for (const hint of hints) {
          expect(hint).toHaveLength(limits.length);
          expect(hint.every((n, i) => Number.isInteger(n) && n >= 0 && n < 2 ** (limits[i] ?? 0))).toBe(true);
          expect(hint.at(-1)).toBeGreaterThan(0);
        }
      }
    }));
  });
});

describe("decimals", () => {
  test("become whole numbers without rounding", () => {
    expect(wholeNumbers(["0.0000922", "0.3153", "-1"])).toEqual({ unit: 10_000_000, numbers: [922, 3_153_000, -10_000_000] });
    expect(wholeNumbers(["-0.5", "2"])).toEqual({ unit: 10, numbers: [-5, 20] });
  });
  test.each(["", "1e3", ".5", "1.", "0x10", "1,5"])("%j is refused", (text) => expect(() => wholeNumbers([text])).toThrow());
});

describe("asking the kernel", () => {
  const program = (code: string) => [process.execPath, "--eval", code];

  test("gives the answers in order", () => {
    expect(ask(program("process.stdin.pipe(process.stdout)"), ["a", "b", "c"])).toEqual(["a", "b", "c"]);
    expect(ask(program("process.exit(1)"), [])).toEqual([]);
  });
  test.each([
    ["one that ends with an error", "console.log('yes\\nyes'); process.exitCode = 1"],
    ["one answer too few", "console.log('yes')"],
    ["one answer too many", "console.log('yes\\nyes\\nyes')"],
    ["an answer that is cut off", "process.stdout.write('yes\\nyes')"],
  ])("refuses %s", (_, code) => expect(() => ask(program(code), ["a", "b"])).toThrow());
  test("refuses a program that isn't there", () => expect(() => ask(["no-such-program"], ["a"])).toThrow());
});
