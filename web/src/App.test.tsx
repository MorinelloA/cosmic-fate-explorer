import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Universe } from "./model/universe.ts";

/** Whether the page's own calculation is made to give the wrong fate */
let wrong = false;
vi.mock(import("./model/universe.ts"), async (original) => {
  const real = await original();
  const swapped = { expands_forever: "turns_back", turns_back: "expands_forever", neither: "neither" } as const;
  return { ...real, fate: (universe: Universe) => (wrong ? swapped[real.fate(universe)] : real.fate(universe)) };
});
const { App } = await import("./App.tsx");
const { presets, tiles } = await import("./model/results.ts");
const { ageTheorem } = await import("./ui/Age.tsx");
const { theorem } = await import("./ui/Fate.tsx");

const page = (link = "") => {
  vi.stubGlobal("location", { search: link, origin: "", pathname: "", hash: "" });
  return renderToStaticMarkup(<App />);
};
beforeEach(() => {
  wrong = false;
});

describe("if the page’s own calculation gives another fate than the proof", () => {
  test.each([["", "expands forever"], ["?matter=2&lambda=0&radiation=0&hubble=70", "turns back"]])(
    "the proof counts, and the page says so: %s", (link, words) => {
      expect(page(link)).not.toContain("must be");
      wrong = true;
      expect(page(link)).toContain(`<span class="visually-hidden">${words}</span>`);
      expect(page(link)).toContain("this one must be");
    });
});

test("a link that is no universe on the map leads to Planck’s model, with a notice", () => {
  expect(page()).not.toContain("isn’t on the map");
  expect(page("?matter=5&lambda=0&radiation=0&hubble=70")).toContain("isn’t on the map");
});

test("the page shows a theorem as it stands in Rattle.published, which the guard writes in tools/guard/data.py", () => {
  const [expands, back] = [tiles[3], tiles.find((tile) => tile.fate === "turns_back")];
  expect(expands && theorem(expands)).toBe(
    "box_3 : Everywhere ExpandsForever 2560000 (0, 256) (0, 1280000) (pos 1280000, pos 2560000)");
  expect(back && theorem(back)).toMatch(/^box_\d+ : Everywhere TurnsBack 2560000 \(0, 256\) \(\d+, \d+\) \(negsuc \d+, (pos|negsuc) \d+\)$/);
  expect(presets.map(({ age }) => ageTheorem(age))).toEqual([
    "age_0 : AgeBetween 10000000 922 3153000 (pos 6846078) 950273094 950423079",
    "age_1 : AgeBetween 10000000 914 3111000 (pos 6888086) 953864838 954016223"]);
});

describe("a link can lead to a universe", () => {
  const empty = (lambda: string) => page(`?matter=0&lambda=${lambda}&radiation=0&hubble=70`);

  test("with nothing in it, and the page doesn’t speak of radiation", () => {
    expect(empty("0")).toContain("nothing in this universe that could slow the growth down.");
    expect(empty("0")).toContain("or 1 Hubble time.");
    expect(empty("0.5")).toContain("and dark energy speeds it up.");
    expect(empty("-0.5")).toContain("nothing in this universe but dark energy below zero");
    expect(empty("2")).toContain("First it stopped the universe from shrinking");
    for (const lambda of ["-0.5", "0", "0.5", "2"]) expect(empty(lambda)).not.toMatch(/radiation (slows|does|thins)/i);
  });

  test("whose numbers it doesn’t round, since that could hide on which side of a border they are", () => {
    expect(page("?matter=0.3&lambda=2.9999999&radiation=0&hubble=70")).toContain("0.3 matter and 2.9999999 dark energy");
    expect(page("?matter=0.3&lambda=-0.0000001&radiation=0&hubble=70")).toContain("0.3 matter and −0.0000001 dark energy");
  });
});
