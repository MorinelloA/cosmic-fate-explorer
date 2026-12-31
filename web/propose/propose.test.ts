import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { fate } from "../src/model/universe.ts";
import { wholeNumbers } from "./ages.ts";
import { backHints, type Box, foreverHints } from "./hints.ts";
import { ask } from "./kernel.ts";
import type { FateMap } from "./map.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
const map: FateMap = read("map");

describe("the published files", () => {
  test.each(["map", "ages", "presets"])("%s.json keeps to its schema", (name) => {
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
    const [{ presets }, { ages }] = [read("presets"), read("ages")];
    expect(ages.map(({ name }: { name: string }) => name)).toEqual(presets.map(({ name }: { name: string }) => name));
  });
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
