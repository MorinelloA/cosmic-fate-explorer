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
const { loadBounds, tileWith } = await import("./model/bounds.ts");
const { toUniverse, wholeNumber } = await import("./model/choice.ts");
const { frameOf, largest } = await import("./model/frame.ts");
const { presets, tiles } = await import("./model/results.ts");
const { Age, ageTheorem, tileTheorem } = await import("./ui/Age.tsx");
const { theorem } = await import("./ui/Fate.tsx");
const { NoTurnaround, turnTheorem, Turnaround } = await import("./ui/Why.tsx");
const bounds = await loadBounds();

const page = (link = "") => {
  vi.stubGlobal("location", { search: link, origin: "", pathname: "", hash: "" });
  return renderToStaticMarkup(<App />);
};
const universe = (matter: string, lambda: string) =>
  ({ matter: wholeNumber("matter", matter) ?? NaN, lambda: wholeNumber("lambda", lambda) ?? NaN, radiation: 922, hubble: 7000 });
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
  const choice = universe("0.3", "-0.5");
  const [age, turnaround] = [tileWith(bounds.ages, choice), tileWith(bounds.turnarounds, choice)];
  const plane = String.raw`\(pos \d+, negsuc \d+, negsuc \d+, pos \d+\)`;
  const place = String.raw`10000 \(0, 1\) \(\d+, \d+\) \(negsuc \d+, negsuc \d+\)`;
  expect(age && tileTheorem(bounds, age)).toMatch(new RegExp(`^tile_\\d+ : Everywhere \\(AgeNear ${plane} ${plane}\\) ${place}$`));
  expect(turnaround && turnTheorem(bounds, turnaround)).toMatch(new RegExp(`^turn_\\d+ : Everywhere \\(TurnsBetween \\d+ \\d+\\) ${place}$`));
});

describe("the bounds for whole tiles", () => {
  const age = (matter: string, lambda: string, given: typeof bounds | null = bounds) => {
    const choice = universe(matter, lambda);
    return renderToStaticMarkup(<Age choice={choice} frame={frameOf(toUniverse(choice), true)} bounds={given ?? undefined} />);
  };
  const turnaround = (matter: string, lambda: string) => renderToStaticMarkup(<Turnaround choice={universe(matter, lambda)} bounds={bounds} />);
  const missing = (matter: string, lambda: string, given?: typeof bounds) =>
    renderToStaticMarkup(<NoTurnaround choice={universe(matter, lambda)} bounds={given} />);

  test("are shown rounded away from each other, as proved, and the years as tested", () => {
    const [proved, tested] = age("0.3", "-0.5").split('data-claim="tested"');
    const [, low, high] = /data-claim="proved".*<strong>(0\.\d{4}) to (0\.\d{4})<\/strong> Hubble times/.exec(proved ?? "") ?? [];
    expect(Number(low)).toBeLessThan(Number(high));
    expect(Number(high)).toBeLessThan(1.004 * Number(low));
    expect(tested).toMatch(/<strong>\d+\.\d\d to \d+\.\d\d billion years<\/strong>/);
    expect(turnaround("2", "0")).toMatch(/data-claim="proved".*It turns back at <strong>(1\.9\d\d|2\.000) to 2\.\d{3}<\/strong> times/);
  });

  test("are never rounded towards each other, nor to the nearest number", () => {
    const place = { matter: [0, 30_000], lambda: [-10_000, 30_000] } as const;
    const tile = { ...place, low: [950_470, 0, 0, 0], high: [951_630, 0, 0, 0] } as const;
    const made = age("0.3", "0.7", { ...bounds, ages: { ...bounds.ages, tiles: [tile] } });
    expect(made).toContain("<strong>0.9504 to 0.9517</strong> Hubble times");
    expect(made).toContain("<strong>13.27 to 13.30 billion years</strong>");
    expect(page()).toContain("<strong>0.95027 to 0.95043</strong> Hubble times");
    expect(page()).toContain("<strong>13.794 to 13.797 billion years</strong>");
  });

  test("are missing where the kernel has none, and the page says why", () => {
    expect(age("0", "0.5")).toContain("data-claim=\"tested\"");
    expect(age("0.3", "2")).toContain("no Big Bang");
    expect(turnaround("0.3", "0.7")).toBe("");
    for (const [matter, lambda] of [["0.3", "-0.005"], ["1.005", "0"]] as const) {
      expect(turnaround(matter, lambda)).toBe("");
      expect(missing(matter, lambda, bounds)).toContain("There are none for this one.");
    }
    expect(missing("2", "0", bounds)).toBe("");
  });

  test("aren’t missed before their file has arrived", () => {
    expect(age("0.3", "-0.5", null)).toContain("data-claim=\"tested\"");
    expect(age("0.3", "-0.5", null)).not.toContain("data-claim=\"proved\"");
    expect(missing("2", "0")).toContain("hasn’t arrived here");
  });

  test("have the page’s own number for a turnaround between them, as it is shown", () => {
    // With three digits it was 2.07, and that is below 2.071.
    expect(turnaround("1.965", "0.005")).toContain("<strong>2.071 to 2.147</strong> times");
    expect(page("?matter=1.965&lambda=0.005&radiation=0.0000922&hubble=70").match(/2\.\d+(?= times today’s size|<\/td><td>Largest size)/g))
      .toEqual(["2.071", "2.071"]);
    expect([2, 2.0705, 65.5349, 144.2249].map(largest)).toEqual(["2", "2.071", "65.535", "144"]);
  });
});

describe("a link can lead to a universe", () => {
  const empty = (lambda: string) => page(`?matter=0&lambda=${lambda}&radiation=0&hubble=70`);

  test("with nothing in it, and the page doesn’t speak of radiation", () => {
    expect(empty("0")).toContain("nothing in this universe that could slow the growth down.");
    expect(empty("0")).toContain("or 1 Hubble time.");
    expect(empty("0.5")).toContain("and dark energy speeds it up.");
    expect(empty("-0.5")).toContain("nothing in this universe but dark energy below zero");
    expect(empty("-0.5")).toContain("nothing in it that could get dense");
    expect(empty("2")).toContain("First it stopped the universe from shrinking");
    for (const lambda of ["-0.5", "0", "0.5", "2"]) expect(empty(lambda)).not.toMatch(/radiation (slows|does|thins)/i);
  });

  test("whose numbers it doesn’t round, since that could hide on which side of a border they are", () => {
    expect(page("?matter=0.3&lambda=2.9999999&radiation=0&hubble=70")).toContain("0.3 matter and 2.9999999 dark energy");
    expect(page("?matter=0.3&lambda=-0.0000001&radiation=0&hubble=70")).toContain("0.3 matter and −0.0000001 dark energy");
  });
});
