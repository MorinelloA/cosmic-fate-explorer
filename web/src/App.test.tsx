import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Choice } from "./model/choice.ts";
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
const { RANGES, same, sameTime, toLink, toUniverse, wholeNumber, written } = await import("./model/choice.ts");
const { frameOf, multiple, years } = await import("./model/frame.ts");
const { nearestMoment, stepsOf } = await import("./model/moment.ts");
const { presets, tiles, verdictOn } = await import("./model/results.ts");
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
const number = ([min, max]: readonly [number, number]) => fc.oneof(fc.constantFrom(min, max), fc.integer({ min, max }));
const choice = fc.record({
  matter: number(RANGES.matter), lambda: number(RANGES.lambda), radiation: number(RANGES.radiation), hubble: number(RANGES.hubble),
});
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

  test("the page says it of the universe to compare with too", () => {
    const grey = "The grey curves show the other fate.";
    // Planck’s model itself has none beside it.
    const links = ["", "?matter=2&lambda=0&radiation=0&hubble=70"];
    expect(links.map((link) => page(link).includes(grey))).toEqual([false, false]);
    wrong = true;
    expect(links.map((link) => page(link).includes(grey))).toEqual([false, true]);
  });
});

test("the page calls the numbers Planck’s only if they all are", () => {
  const planck = "A model of our universe, with the numbers from the satellite Planck,";
  const densities = "matter=0.3153&lambda=0.6846078&radiation=0.0000922";
  const more = "matter=0.3111&lambda=0.6888086&radiation=0.0000914";
  const subjects = (link: string) =>
    [...page(link).matchAll(/class="(?:subject|key other)">(A model .*?),(?:<| expands forever)/g)].map(([, words]) => words);
  expect(page()).toContain(planck);
  expect(subjects(`?${densities}&hubble=73.5`)).toEqual([
    "A model of our universe, with Planck’s numbers except for the Hubble constant",
    "A model of our universe, with the numbers from the satellite Planck",
  ]);
  const own = "A model of our universe, with numbers from Planck’s data and the positions of galaxies";
  expect(subjects(`?${more}&hubble=73.5&other-${more.replaceAll("&", "&other-")}&other-hubble=67.66`))
    .toEqual([`${own}, except for the Hubble constant`, own]);
});

test.each([["universe that isn’t on the map", "matter=5&lambda=0&radiation=0&hubble=70"],
  ["time that can’t be right", "matter=2&lambda=0&radiation=0&hubble=70&moment=soon"]])(
  "a link with a %s leads to Planck’s model today, with a notice", (_, link) => {
    expect(page()).not.toContain("This link has");
    expect(page(`?${link}`)).toMatch(/This link has .* numbers from the satellite Planck.*Time<span aria-hidden="true">: today</);
  });

describe("no label says more than it may", () => {
  const labels = (link: string) => Object.fromEntries([...page(link).matchAll(
    /<span>(\w+)<\/span> <span class="tier">Tier A<\/span><span class="visually-hidden">: about ([^<]*)</g)].map(([, word, of]) => [of, word]));
  const always = {
    "the map": "Proved", "the curves and the numbers that go with them": "Tested", "the reason": "Tested",
    "the background light": "Assumption", "the two densities": "Assumption", "the Hubble constant": "Assumption",
  };
  const beside = (fate: "Proved" | "Undecided") => ({ "the fate of the grey one": fate, "the numbers of the grey one": "Tested" });
  const back = { "the verdict": "Proved", "the proof": "Proved", "the age": "Tested" };

  // The proved bounds for whole tiles arrive later, in files of their own. Until then, the page calculates an age itself.
  test.each([
    ["Planck’s model", "", { "the verdict": "Proved", "the proof": "Proved", "the bounds of the age": "Proved", "the age in years": "Tested",
      "the age that Planck’s team gives": "Assumption" }],
    ["one that turns back", "?matter=2&lambda=0&radiation=0.0000922&hubble=67.36", { ...back, ...beside("Proved") }],
    ["one that is too close to call", "?matter=1&lambda=0&radiation=0.0000922&hubble=67.36", { "the verdict": "Undecided",
      "the proof": "Undecided", "the age": "Tested", ...beside("Proved") }],
    ["one beside another that is too close to call", "?matter=2&lambda=0&radiation=0.0000922&hubble=67.36&other-matter=1"
      + "&other-lambda=0&other-radiation=0.0000922&other-hubble=60", { ...back, ...beside("Undecided") }],
    ["one that is its own grey one", "?matter=2&lambda=0&radiation=0.0000922&hubble=67.36&other-matter=2&other-lambda=0"
      + "&other-radiation=0.0000922&other-hubble=67.36", back],
  ])("%s", (_, link, others) => expect(labels(link)).toEqual({ ...always, ...others }));
});

describe("between the two curves, the page says what the expansion rate has to do with the fate", () => {
  const sentence = (link: string) => /<p>And this is its expansion rate (.*?)<\/p>/.exec(page(link))?.[1]?.replace(/\s+/g, " ");
  const rule = "at the same times, in km/s per megaparsec. If that reaches 0 after today, the universe turns back, and if not, it grows forever. ";

  test.each([
    ["turns back", 2, 0, "Here it does, and that follows from the proof. When it does is only calculated."],
    ["turns back", 0.3, -0.5, "Here it does, and that follows from the proof. When it does is only calculated."],
    ["expands forever", 0.3153, 0.6846078, "Here it never does, and that follows from the proof, also for the time after this chart."],
    // Long ago, this one shrank, and its rate was 0 when it was smallest.
    ["expands forever", 0.3, 2, "Here it never does, and that follows from the proof, also for the time after this chart."],
    ["is too close to call", 1, 0, "Here the map has no proof of either."],
  ])("one that %s, with matter %d and dark energy %d", (fate, matter, lambda, end) => {
    const link = `?matter=${matter}&lambda=${lambda}&radiation=0.0000922&hubble=67.36`;
    expect(page(link)).toContain(`<span class="visually-hidden">${fate}</span>`);
    expect(sentence(link)).toBe(rule + end);
  });
});

describe("two universes side by side", () => {
  const fates = "expands forever|turns back|is too close to call";
  const plain = (html: string) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ");
  /** The part of a page between two others */
  const part = (html: string, from: string, to: string) => html.split(from)[1]?.split(to)[0] ?? "";
  /** What a page says about the universe of the grey curves */
  function grey(html: string) {
    const section = part(html, '<section class="compare"', "</section>");
    const [fate = "", numbers = ""] = section.split('data-claim="').slice(1);
    return {
      fate: [/^\w+/.exec(fate)?.[0], new RegExp(`(${fates})\\.`).exec(plain(fate))?.[1]],
      begin: /its Big Bang was (.*? ago)/.exec(plain(numbers))?.[1],
      end: /its Big Crunch comes (in .*? years)/.exec(plain(numbers))?.[1],
      state: [...numbers.matchAll(/<dd>([^<]*)<\/dd>/g)].map(([, value]) => value),
      place: /<span class="compared" style="([^"]*)"/.exec(html)?.[1],
    };
  }
  /** The same about the chosen one. When it begins and ends stands in the table. */
  function chosen(html: string) {
    const when = (event: string) => new RegExp(`<td>([^<]*)</td><td>0</td><td>no limit</td><td>${event}</td>`)
      .exec(part(html, "<caption>This universe</caption>", "</table>"))?.[1];
    return {
      fate: [/class="claim answer" data-claim="(\w+)"/.exec(html)?.[1], new RegExp(`<span class="visually-hidden">(${fates})</span>`).exec(html)?.[1]],
      begin: when("Big Bang"),
      end: when("Big Crunch"),
      state: [...part(html, '<div class="moment">', "</dl>").matchAll(/<dd>([^<]*)<\/dd>/g)].slice(0, 2).map(([, value]) => value),
      place: /<span class="marker" style="([^"]*)"/.exec(html)?.[1],
    };
  }

  test.each(["50", "60", "73.5", "100"])("Planck’s Big Bang stays 13.8 billion years ago, if the chosen one has the Hubble constant %s", (hubble) => {
    const html = page(`?matter=0.05&lambda=0.9&radiation=0.0000922&hubble=${hubble}`);
    expect(grey(html).begin).toBe("13.8 billion years ago");
    expect(part(html, "<caption>In grey: Planck’s model</caption>", "</table>"))
      .toContain("<td>13.8 billion years ago</td><td>0</td><td>no limit</td><td>Big Bang</td>");
  });

  test("the list has the name of the grey one, or says that it is another universe", () => {
    const options = (link: string) => [...part(page(link), "<select", "</select>").matchAll(/<option([^>]*)>([^<]*)</g)]
      .map(([, set, name]) => `${set?.includes("selected") ? "*" : ""}${name}`);
    const names = ["Planck 2018 and galaxies", "No dark energy", "A lot of matter", "Dark energy that pulls", "No Big Bang",
      "On the border"];
    expect(options("?matter=2&lambda=0&radiation=0&hubble=70")).toEqual(["*Planck 2018", ...names]);
    const one = "?matter=2&lambda=0&radiation=0&hubble=70&other-matter=0.3&other-lambda=0.7&other-radiation=0&other-hubble=70";
    expect(options(one)).toEqual(["Planck 2018", ...names, "*Another universe"]);
  });

  test("the text above the charts says which is the grey one", () => {
    const named = (link: string) => /, next to ([^.]*)\. The letters/.exec(plain(page(link)))?.[1];
    const one = "?matter=0.05&lambda=0.9&radiation=0&hubble=70";
    expect(named(one)).toBe("Planck’s model");
    expect(named(`${one}&other-matter=0.3&other-lambda=0&other-radiation=0.0000922&other-hubble=67.36`)).toBe("“No dark energy”");
    expect(named(`${one}&other-matter=0.5&other-lambda=0&other-radiation=0&other-hubble=50`)).toBe("another universe");
    expect(named("")).toBeUndefined();
  });

  test("where the map has no proof about the grey one, the page follows it for one and a half of its Hubble times, and warns", () => {
    const words = (moment: string) => {
      const html = page("?matter=2&lambda=0&radiation=0.0000922&hubble=67.36&other-matter=1&other-lambda=0&other-radiation=0.0000922"
        + `&other-hubble=60&moment=${moment}`);
      const numbers = part(html, '<section class="compare"', "</section>").split('data-claim="tested"')[1] ?? "";
      return [...numbers.matchAll(/<p>(.*?)<\/p>/g)].map(([, words]) => words);
    };
    const begin = "With a Hubble constant of 60.00, its Big Bang was 10.9 billion years ago. That is before these charts. "
      + "Swap the two to see it.";
    expect(words("-0.5")).toEqual([begin, "At the same moment, 7.26 billion years ago:"]);
    expect(words("0")).toEqual([begin, "Today:"]);
    expect(words("1")).toEqual([begin, "At the same moment, in 14.5 billion years:",
      "So close to the border between the two fates, the numbers for moments after today may be wrong."]);
    expect(words("2")).toEqual([begin,
      "So close to the border between the two fates, this page only follows it for the next 24.4 billion years."]);
  });

  test("the page says the same about each of them, whichever is the grey one", async () => {
    const seen = { expands_forever: 0, turns_back: 0, undecided: 0, ended: 0 };
    // With Hubble constants like these, the same moment is a whole number of thousandths of a Hubble time in both.
    const constant = fc.constantFrom(5000, 6000, 7500, 8000, 10_000);
    const border = choice.map((one) => ({ ...one, matter: 10_000_000, lambda: 0 }));
    const one = fc.tuple(fc.oneof({ weight: 9, arbitrary: choice }, { weight: 1, arbitrary: border }), constant)
      .map(([one, hubble]) => ({ ...one, hubble }));
    /** Its fate, and whether its slider for the time has a moment */
    const about = (choice: Choice) => {
      const { fate } = verdictOn(choice, toUniverse(choice)).tile;
      const steps = stepsOf(frameOf(toUniverse(choice), fate !== "undecided"));
      return { fate, has: (moment: number) => nearestMoment(moment, steps) === moment };
    };
    await fc.assert(fc.property(one, one, fc.nat({ max: 1000 }), (one, two, n) => {
      fc.pre(!same(one, two));
      // At any moment that both sliders have, all the numbers are the same. Today is always one.
      const [its, others] = [about(one), about(two)];
      const moments = Array.from({ length: 461 }, (_, i) => 20 * (i - 60) * (one.hubble / 1000))
        .filter((moment) => its.has(moment) && others.has(sameTime(moment, one, two)));
      const moment = moments[n % moments.length] ?? NaN;
      const there = sameTime(moment, one, two);
      const [before, after] = [page(`?${toLink(one, moment, two)}`), page(`?${toLink(two, there, one)}`)];
      const shown = (html: string) => {
        const [now, other] = [chosen(html), grey(html)];
        return { now, other };
      };
      const [a, b] = [shown(before), shown(after)];
      for (const [grey, chosen, { fate }] of [[a.other, b.now, others], [b.other, a.now, its]] as const) {
        expect(grey.fate).toEqual(chosen.fate);
        expect(grey.begin).toBe(chosen.begin);
        expect(grey.end).toBe(chosen.end);
        expect(grey.state).toHaveLength(2);
        expect(grey.state).toEqual(chosen.state);
        seen[fate]++;
        // On the map, a cross marks the grey one, and a ring the chosen one.
        expect(grey.place).toMatch(/^left:[\d.]+%;bottom:[\d.]+%$/);
        expect(grey.place).toBe(chosen.place);
        if (grey.end) seen.ended++;
      }
    }), { numRuns: 300 });
    // On average, 60 of the 600 are on the border, and more than 200 of each other kind.
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(10);
  });
});

describe("the slider for the time and the numbers below it", () => {
  const below = (html: string, name: string) => new RegExp(`<dt>${name}</dt><dd>([^<]*)</dd>`).exec(html)?.[1];

  test("agree today with the other sliders, in every digit", () =>
    fc.assert(fc.property(choice, (one) => {
      const html = page(`?${toLink(one, 0)}`);
      const slider = (name: string) => new RegExp(`<label for="${name}">[^<]*<span aria-hidden="true">([^<]*)</span>`).exec(html)?.[1];
      expect(slider("matter")).toMatch(/^\d/);
      expect(below(html, "Matter")).toBe(slider("matter"));
      expect(below(html, "Dark energy")).toBe(slider("lambda"));
      expect(below(html, "Expansion rate")).toBe(slider("hubble"));
      expect(below(html, "Radiation")).toBe(written("radiation", one));
      expect(below(html, "Background light")).toBe(one.radiation > 0 ? "2.7255 kelvin" : "none");
      expect(html).not.toContain("after the Big Bang");
    }), { numRuns: 200 }));

  test.each([
    ["the moment of a link", "5.303", 5300, "in 74.1 billion years, 0.824 times today’s size"],
    ["the last moment, if the universe is over by then", "7", 5700, "in 79.6 billion years, 0.0876 times today’s size"],
    ["the first one, if it hasn’t begun yet", "-1", -560, "7.82 billion years ago, 0.08 times today’s size"],
  ])("show %s", (_, moment, value, spoken) => {
    const html = page(`?matter=2&lambda=0&radiation=0&hubble=70&moment=${moment}`);
    expect(html).toContain(`min="-560" max="5700" step="10" aria-valuetext="${spoken}" value="${value}"`);
    expect(below(html, "Size")).toBe(/, ([\d.]+) times/.exec(spoken)?.[1] + " × today’s size");
  });

  test("speak of the background light only if there is any", () => {
    expect(page()).toContain("Today, the background light has 2.7255 kelvin.");
    const dark = page("?matter=0.3&lambda=0.7&radiation=0&hubble=70");
    expect(below(dark, "Background light")).toBe("none");
    expect(dark).not.toContain("kelvin");
  });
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
    // The slider, the panel, the reason and the table, when the universe is largest
    const html = page("?matter=1.965&lambda=0.005&radiation=0.0000922&hubble=70&moment=2.76");
    expect(html.match(/2\.\d+(?= (times|×) today’s size|<\/td><td>0<\/td><td>Largest size)/g)).toEqual(["2.071", "2.071", "2.071", "2.071"]);
    expect([0.01234, 0.9999, 2, 2.0705, 65.5349, 144.2249].map(multiple)).toEqual(["0.0123", "1", "2", "2.071", "65.535", "144"]);
  });
});

test("the reason says when dark energy pushes harder than matter pulls", () => {
  const reason = (matter: string, lambda: string) =>
    />(Matter (?:thins|still) .+?)<\/p>/.exec(page(`?matter=${matter}&lambda=${lambda}&radiation=0&hubble=70`))?.[1];
  // In flat space without radiation, that is at the size (Ωm / 2ΩΛ)^(1/3). The time follows from the formulas of V16 in docs/science.md.
  const time = (matter: number, lambda: number) =>
    (2 / 3 / Math.sqrt(lambda)) * (Math.asinh(Math.SQRT1_2) - Math.asinh(Math.sqrt(lambda / matter))) * (977.7922216807891 / 70);
  expect(reason("0.3", "0.7")).toBe(`Matter thins out while the universe grows, and dark energy doesn’t. So ${years(-time(0.3, 0.7))} ago the `
    + "push of dark energy became stronger than the pull of matter, and the growth has been speeding up since then. Nothing in this model can "
    + "stop the growth any more.");
  expect(reason("0.8", "0.2")).toBe("Matter still slows the growth down. But it thins out, and dark energy doesn’t. So the push of dark "
    + `energy becomes the stronger one in ${years(time(0.8, 0.2))}, at 1.26 times today’s size. From then on the growth speeds up.`);
});

test("the page explains its words where they stand first", () => {
  const words = page().replaceAll(/<[^>]*>/g, " ").replaceAll(/\s+/g, " ");
  const after = (one: string) => words.slice(words.indexOf(one) + one.length);
  expect(after("Tested Tier A : about the curves and the numbers that go with them")).toMatch(
    /^ against published formulas and other software, not against the real sky\. /);
  expect(after("0.95027 to 0.95043")).toMatch(/^ Hubble times\. Proved Tier A : about the bounds of the age A Hubble time is the age that /);
  expect(words).toMatch(new RegExp(" Matter 0\\.3153 [\\d ]+ The unit is today’s critical density: with that much of everything together, space "
    + "is flat\\. In our universe, that is the weight of 5 or 6 hydrogen atoms per cubic metre\\. Assumption "));
});

test("the unit of the densities is as many hydrogen atoms as the page says, by the published numbers", () => {
  // The critical density in kg per cubic metre for a Hubble constant of 100, and the masses of a proton and an electron in kg:
  // tables 2.1 and 1.1 of source 1 in docs/science.md
  const atoms = (hubble: number) => (1.87834e-26 * (hubble / 100) ** 2) / (1.67262192595e-27 + 9.1093837139e-31);
  // Both Hubble constants that were measured in our universe, with the ends of their errors
  const [light, distances] = [[67.36, 0.54], [73.5, 0.81]].map(([middle = 0, error = 0]) =>
    [...new Set([middle - error, middle, middle + error].map((hubble) => atoms(hubble).toFixed(0)))].join(" to "));
  expect(page()).toContain(`In our universe, that is the weight of ${light} or ${distances} hydrogen atoms per cubic metre.`);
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
