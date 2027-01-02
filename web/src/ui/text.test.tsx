import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Bounds } from "../model/bounds.ts";
import type { Choice } from "../model/choice.ts";
import type { Universe } from "../model/universe.ts";
import type { Claim } from "./Badge.tsx";
import type { Shown } from "./text.ts";

/** What the page hands over for the text, and the file with the bounds, if it has arrived */
let shown: Shown | undefined;
let arrived: Bounds | undefined;
/** Whether the page's own calculation is made to give the wrong fate */
let wrong = false;
vi.mock(import("../model/universe.ts"), async (original) => {
  const real = await original();
  const swapped = { expands_forever: "turns_back", turns_back: "expands_forever", neither: "neither" } as const;
  return { ...real, fate: (universe: Universe) => (wrong ? swapped[real.fate(universe)] : real.fate(universe)) };
});
vi.mock(import("./hooks.ts"), async (original) => ({ ...(await original()), useBounds: () => arrived }));
vi.mock(import("./Share.tsx"), () => ({
  Share: (props: Shown) => {
    shown = props;
    return <></>;
  },
}));
// Here all windows behind the labels are open, so that nothing on the page is missing.
vi.mock(import("./Badge.tsx"), async (original) => ({
  ...(await original()),
  Claim: ({ kind, content, after, children }: Parameters<typeof Claim>[0]) =>
    <div data-claim={kind}>{content} {after} {children}</div>,
}));
const { App } = await import("../App.tsx");
const { loadBounds } = await import("../model/bounds.ts");
const { RANGES, same, toLink, wholeNumber, written } = await import("../model/choice.ts");
const { map, tiles } = await import("../model/results.ts");
const { BASELINE, NAMED } = await import("./Subject.tsx");
const { textOf } = await import("./text.ts");
const bounds = await loadBounds();

const PAGE = "https://example.org/page/";
const COMMIT = "0123456789abcdef0123456789abcdef01234567";

/** The page with a link, and the text that it offers then */
function open(link = "", commit = COMMIT): { html: string; text: string } {
  vi.stubGlobal("location", { search: link && `?${link}`, origin: "", pathname: "", hash: "" });
  const html = renderToStaticMarkup(<App />);
  if (!shown) throw new Error("the page has nothing for the text");
  return { html, text: textOf(shown, PAGE, commit) };
}
beforeEach(() => {
  [shown, arrived, wrong] = [undefined, bounds, false];
});

const universe = (matter: string, lambda: string, radiation = "0.0000922", hubble = "67.36"): Choice => ({
  matter: wholeNumber("matter", matter) ?? NaN, lambda: wholeNumber("lambda", lambda) ?? NaN,
  radiation: wholeNumber("radiation", radiation) ?? NaN, hubble: wholeNumber("hubble", hubble) ?? NaN,
});
const number = ([min, max]: readonly [number, number]) => fc.oneof(fc.constantFrom(min, max), fc.integer({ min, max }));
/** Any universe on the map. Often it has a name, and sometimes its fate isn't proved. */
const choice: fc.Arbitrary<Choice> = fc.oneof({ weight: 5, arbitrary: fc.record({
  matter: number(RANGES.matter), lambda: number(RANGES.lambda), radiation: number(RANGES.radiation), hubble: number(RANGES.hubble),
}) }, { weight: 2, arbitrary: fc.constantFrom(...NAMED.map(({ choice }) => choice)) }, {
  weight: 2, arbitrary: fc.tuple(fc.constantFrom(...tiles.filter(({ fate }) => fate === "undecided")), fc.nat(999), fc.nat(999)).map(
    ([{ matter, lambda }, x, y]) => {
      const within = ([low, high]: readonly [number, number], part: number) => Math.round(((low + (high - low) * part) * 1e7) / map.unit);
      return { ...universe("0", "0"), matter: within(matter, x / 1000), lambda: within(lambda, y / 1000) };
    }),
});
const moment = fc.oneof(fc.constant(0), fc.integer({ min: -1500, max: 6000 }));

const plain = (html: string) => html.replaceAll(/<[^>]*>/g, " ").replaceAll(/\s+/g, " ")
  .replaceAll("&amp;", "&").replaceAll("&#x27;", "'").replaceAll("&quot;", "\"").replaceAll("&gt;", ">").replaceAll("&lt;", "<");
/** Everything that stands on the page with one of the labels */
function labelled(html: string, label: string): string {
  return [...html.matchAll(new RegExp(`<div data-claim="${label.toLowerCase()}">`, "g"))].map(({ index }) => {
    let depth = 0;
    for (const { 1: end, index: at } of html.slice(index).matchAll(/<(\/?)div\b/g)) {
      depth += end ? -1 : 1;
      if (depth === 0) return plain(html.slice(index, index + at));
    }
    throw new Error("this claim has no end");
  }).join(" ");
}
const numbers = (words: string): string[] => words.replaceAll(/https?:\/\/\S+/g, " ").match(/−?\d+(,\d{3})*(\.\d+)?/g) ?? [];
/** How the two lines about the four numbers of a universe begin. The page shows those of a grey one only in the link. */
const beginning = (one: Choice): string[] => [
  `Today it has ${["matter", "lambda", "radiation"].map((name) => written(name as keyof Choice, one).replace("-", "−")).join(" matter, ")
    .replace(/ matter, (?=\S+$)/, " dark energy and ")} radiation. `,
  `Its Hubble constant is ${(one.hubble / 100).toFixed(2)} km/s per megaparsec. `,
];
/** The parts of a text, by their headings */
const parts = (text: string) => Object.fromEntries(text.split("\n## ").slice(1).map((part) => {
  const [heading = "", ...lines] = part.split("\n");
  return [heading, lines.filter((line) => line !== "")];
}));
/** The results in a text, each with its label */
const results = (text: string) => Object.entries(parts(text))
  .filter(([heading]) => /^(This universe|Compared with)/.test(heading)).flatMap(([, lines]) => lines)
  .map((line) => /^- \[(Proved|Tested|Assumption|Undecided), Tier A\] (.+)$/.exec(line)?.slice(1) ?? ["without a label", line]);
/** Lines of code: questions with their answers, theorems and commands */
const code = (text: string) => text.split("\n").filter((line) => line.startsWith("    ")).map((line) => line.slice(4));

test("behind the two densities, the page says what flat space is, and why there are two numbers of atoms", () => {
  const words = plain(open(toLink(universe("0.3", "0.5"), 0)).html);
  expect(words).toContain("In flat space, the angles of every triangle add up to 180 degrees, as at school. What is missing from 1, or is "
    + "too much, is the curvature of space: 0.2 here. The critical density depends on how fast a universe grows. For ours, two measurements "
    + "of that differ. That is why there are “5 or 6” atoms. The formula ");
});

test("each number in the text stands on the page too, with the same label, and so does each question and each theorem", async () => {
  const seen = { Proved: 0, Tested: 0, Assumption: 0, Undecided: 0, moments: 0, others: 0 };
  await fc.assert(fc.property(choice, moment, fc.option(choice, { nil: undefined }), (one, when, two) => {
    const { html, text } = open(toLink(one, when, two));
    const on = { Proved: labelled(html, "Proved"), Tested: labelled(html, "Tested"), Assumption: labelled(html, "Assumption"),
      Undecided: labelled(html, "Undecided") };
    const begin = [one, ...(same(one, two ?? BASELINE) ? [] : [two ?? BASELINE])].flatMap(beginning);
    for (const [label = "", words = ""] of results(text)) {
      expect(Object.keys(on)).toContain(label);
      const kind = label as keyof typeof on;
      seen[kind]++;
      if (label === "Assumption" && /^(Today it has|Its Hubble constant is) /.test(words)) {
        const expected = begin.shift() ?? "nothing more";
        expect(words.slice(0, expected.length)).toBe(expected);
      } else {
        // What one knows about the real universe was measured. So it has no place behind “Tested”.
        if (label === "Tested") expect(words).not.toMatch(/\bour\b/);
        const there = new Set(numbers(on[kind]));
        expect(numbers(words).filter((number) => !there.has(number)), `${label}: ${words}`).toEqual([]);
      }
    }
    expect(begin).toEqual([]);
    for (const line of parts(text)["What stands behind “Proved”"] ?? []) {
      if (line.startsWith("    ")) expect(on.Proved).toContain(line.trim().replace(/ = yes$/, ""));
    }
    seen.moments += Number(/\n## This universe (in|[\d.]+ \w+ years ago)/.test(text));
    seen.others += Number(text.includes("\n## Compared with"));
  }), { numRuns: 500 });
  // So many lines and parts have been compared.
  for (const count of Object.values(seen)) expect(count).toBeGreaterThan(40);
});

describe("every result has the right label, and every proof its question and its theorem:", () => {
  const begin = ["Assumption: Today it has", "Assumption: Its Hubble constant is"];
  const [fate, its] = ["The fate of this universe: ", "The fate of the other universe: "];
  const planck = ["Proved: A model of our universe, with the numbers from the satellite Planck, expands forever. So does every"];
  test.each<[string, Parameters<typeof toLink> | [], readonly string[], readonly string[]]>([
    ["Planck’s model", [], [...begin, ...planck, "Proved: It is 0.95027 to 0.95043 Hubble times old.", "Tested: A Hubble time is",
      "Assumption: Planck’s team gives 13.797 ± 0.023 billion years."], [`${fate}expands_forever`, "Its age: age"]],
    ["one that turns back", [universe("2", "0"), 0], [
      ...begin, "Proved: A universe with 2 matter and 0 dark energy turns back. So does every", "Proved: It is 0.",
      "Tested: A Hubble time is", "Proved: It turns back at ", "Tested: The growth stops in ",
      ...begin, ...planck, "Tested: With a Hubble constant of 67.36, its Big Bang was 13.8 billion years ago.",
    ], [`${fate}turns_back`, "Its age: ages", "The size at which it turns back: turns_between", `${its}expands_forever`]],
    ["Planck’s model beside one that turns back", [BASELINE, 0, universe("2", "0")], [
      ...begin, ...planck, "Proved: It is 0.95027 to 0.95043 Hubble times old.", "Tested: A Hubble time is", "Assumption: Planck’s team gives",
      ...begin, "Proved: A universe with 2 matter and 0 dark energy turns back. So does every",
      "Tested: With a Hubble constant of 67.36, its Big Bang was 8.29 billion years ago, and its Big Crunch comes in 82.9 billion years.",
    ], [`${fate}expands_forever`, "Its age: age", `${its}turns_back`]],
    ["one that is too close to call", [universe("1", "0"), 0], [
      ...begin, "Undecided: A universe with 1 matter and 0 dark energy is too close to call. The kernel", "Proved: It is 0.66",
      "Tested: A Hubble time is", ...begin, ...planck, "Tested: With a Hubble constant of 67.36",
    ], ["Its age: ages", `${its}expands_forever`]],
    ["one beside another that is too close to call", [universe("2", "0"), 100, universe("1", "0", "0.0000922", "60")], [
      ...begin, "Proved: A universe with 2 matter and 0 dark energy turns back.", "Proved: It is 0.", "Tested: A Hubble time is",
      "Proved: It turns back at ", "Tested: The growth stops in ",
      "Tested: 9.74 billion years after the Big Bang, and 81.5 billion years before the Big Crunch. This model universe grows, but more",
      "Tested: Size: ", "Tested: Expansion rate: ", "Tested: Background light: ", "Tested: Matter: ", "Tested: Radiation: ",
      "Tested: Dark energy: 0 of", "Assumption: Today, the background light has 2.7255 kelvin.",
      ...begin, "Undecided: A universe with 1 matter and 0 dark energy is too close to call.",
      "Tested: With a Hubble constant of 60.00, its Big Bang was 10.9 billion years ago.",
      "Tested: Size at the same moment: ", "Tested: Expansion rate at the same moment: ",
      "Tested: So close to the border between the two fates, the numbers for moments after today may be wrong.",
    ], [`${fate}turns_back`, "Its age: ages", "The size at which it turns back: turns_between"]],
    ["one without a Big Bang, long ago", [universe("0.3", "2"), -1000], [
      ...begin, "Proved: A universe with 0.3 matter and 2 dark energy expands forever.", "Tested: It has no age, because it had no Big Bang.",
      "Tested: This model universe shrinks, but more and more slowly.", "Tested: Size: ", "Tested: Expansion rate: −",
      "Tested: Background light: ", "Tested: Matter: ", "Tested: Radiation: ", "Tested: Dark energy: 2 of",
      "Assumption: Today, the background light has",
      ...begin, ...planck, "Tested: With a Hubble constant of 67.36",
      "Tested: At the same moment, 14.5 billion years ago, it hadn’t begun yet.",
    ], [`${fate}expands_forever`, `${its}expands_forever`]],
    ["one that may have had a Big Bang", [universe("0.5280945", "2.0375156"), 0], [
      ...begin, "Proved: A universe with 0.5280945 matter and 2.0375156 dark energy expands forever.",
      "Tested: This page can’t tell whether it had a Big Bang, so it gives no age.", ...begin, ...planck, "Tested: With a Hubble constant of 67.36",
    ], [`${fate}expands_forever`, `${its}expands_forever`]],
    ["one with hardly any matter, for which the kernel has no bounds", [universe("0.0001", "0.5", "0"), 0], [
      ...begin, "Proved: A universe with 0.0001 matter and 0.5 dark energy expands forever.", "Tested: It is ",
      ...begin, ...planck, "Tested: With a Hubble constant of 67.36",
    ], [`${fate}expands_forever`, `${its}expands_forever`]],
  ])("%s", (_, link, expected, questions) => {
    const { text } = open(link.length === 0 ? "" : toLink(...link));
    const found = results(text).map(([label, words]) => `${label}: ${words}`);
    expect(found.map((line, i) => line.slice(0, expected[i]?.length ?? 0))).toEqual(expected);
    for (const line of found.filter((line) => / (turns back|expands forever)\. So does every /.test(line))) {
      expect(/ Each of them stops growing one day, and ends in a Big Crunch: .+\.$/.test(line)).toBe(line.includes(" turns back. "));
    }
    // Without a Big Bang, it could say here how small our universe was once. Nothing here tests that.
    expect(found.filter((line) => line.startsWith("Tested") && /\bour\b/.test(line))).toEqual([]);

    // Before each question stands what it is about, and above all which of the two universes.
    const asked = (parts(text)["What stands behind “Proved”"] ?? []).flatMap((line, i, all) => {
      const question = /^ {4}(.+) = (yes|-?\d+( -?\d+)+)$/.exec(line)?.[1];
      return question ? { question, about: /^[^.,:]+/.exec(all[i - 1] ?? "")?.[0] } : [];
    });
    expect(asked.map(({ question, about }) => `${about}: ${question.split(" ")[0]}`)).toEqual(questions);
    // After it comes its theorem, and further down the command that asks it again.
    const lines = code(text);
    const names = { expands_forever: "box", turns_back: "box", age: "age", ages: "tile", turns_between: "turn" };
    for (const { question } of asked) {
      const at = lines.findIndex((line) => line.startsWith(`${question} = `));
      expect(lines[at + 1]).toMatch(new RegExp(`^${names[question.split(" ")[0] as keyof typeof names]}_\\d+ : `));
      expect(lines).toContain(`docker run --rm cosmic-fate sh -c "echo ${question} | cosmic-fate"`);
    }
    expect(text.includes("#after-the-turnaround-the-big-crunch")).toBe(asked.some(({ question }) => question.startsWith("turns_back")));
  });
});

test("two universes in the same tile of the map have the same proof, and one command for it", () => {
  const [planck, galaxies] = NAMED;
  if (!planck || !galaxies) throw new Error("there are fewer than two universes with a name");
  const { text } = open(toLink(planck.choice, 0, galaxies.choice));
  const question = / {4}(expands_forever .+) = yes\n/.exec(text)?.[1] ?? "none";
  expect(text.split(`    ${question} = yes\n`)).toHaveLength(3);
  expect(code(text).filter((line) => line.startsWith("docker") && line.includes(`echo ${question} |`))).toHaveLength(1);
});

test("the text says in which line of the published data the numbers of each theorem are", () => {
  const found = { matter: 0, age: 0 };
  for (const link of ["", toLink(universe("2", "0"), 0), toLink(universe("2", "0"), 0, universe("3", "0.1"))]) {
    const { text } = open(link);
    const places = [...text.matchAll(/\b([a-z]+_\d+) in line (\d+) of (data\/[a-z-]+\.json)/g)];
    const theorems = code(text).filter((line) => /^[a-z]+_\d+ : /.test(line));
    expect(places.map(([, name]) => name)).toEqual(theorems.map((line) => line.split(" ")[0]));
    for (const [i, [, , line, file]] of places.entries()) {
      const lines = readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8").split("\n");
      const entry = JSON.parse((lines[Number(line) - 1] ?? "").trim().replace(/,$/, ""));
      expect(theorems[i]).toContain(entry.matter ? `(${entry.matter.join(", ")})` : `${entry.low} ${entry.high}`);
      if (entry.lambda) expect(theorems[i]).toContain(entry.lambda.map((n: number) => (n < 0 ? `negsuc ${-n - 1}` : `pos ${n}`)).join(", "));
      found[entry.matter ? "matter" : "age"]++;
    }
  }
  expect(found).toEqual({ matter: 9, age: 1 });
});

test("the text says what was measured and what was chosen", () => {
  const origins = ["Matter and dark energy were measured: Planck Collaboration", "They were chosen, not measured.", "It was measured too",
    "It was chosen, not measured.", "Planck’s team gives"];
  const said = (...link: Parameters<typeof toLink>) =>
    origins.flatMap((words, i) => (parts(open(toLink(...link)).text)["This universe"] ?? []).some((line) => line.includes(words)) ? i : []);
  expect(said(BASELINE, 0)).toEqual([0, 2, 4]);
  // With another Hubble constant, only the densities are those of the team. With other densities, nothing is.
  expect(said({ ...BASELINE, hubble: 7000 }, 0)).toEqual([0, 3]);
  expect(said({ ...BASELINE, matter: BASELINE.matter + 1 }, 0)).toEqual([1, 3]);
});

test("the text says which version of the page it is from, and its commands take the same one", () => {
  const { text } = open();
  expect(text).toContain(`\nIts version: https://github.com/MorinelloA/cosmic-fate-explorer/tree/${COMMIT}\n`);
  expect(code(text)).toContain(`git checkout ${COMMIT}`);
  expect(code(text)).toContain(`docker build --tag cosmic-fate --build-arg COMMIT=${COMMIT} .`);
  // Only the list of withdrawn results has to be the newest one.
  for (const [, commit, file] of text.matchAll(/cosmic-fate-explorer\/(?:blob|tree)\/([^/\s]+)(\S*)/g)) {
    expect(commit).toBe(file === "/RETRACTIONS.md" ? "main" : COMMIT);
  }
  expect(text).toContain("/blob/main/RETRACTIONS.md\n");

  // Whoever builds the page without a commit gets one that doesn't know its own.
  const without = open("", "main").text;
  expect(without).toContain("\nIts version is unknown, since this page was built without one.");
  expect(code(without).filter((line) => /checkout|docker build/.test(line)))
    .toEqual(["git checkout main", "docker build --tag cosmic-fate --build-arg COMMIT=main ."]);
});

test("the text of any other universe says how much matter and dark energy our own has", () => {
  const ours = (link: string) => /has about (\S+) matter and (\S+) dark energy, by/.exec(open(link).text)?.slice(1);
  expect(ours(toLink(universe("2", "0"), 0))).toEqual([BASELINE.matter, BASELINE.lambda].map((density) => (density / 1e7).toFixed(2)));
  expect(ours("")).toBeUndefined();
});

test("the link in the text leads to the same page, also on one’s own computer", () => {
  const link = toLink(universe("2", "0"), -250, universe("0.3", "-0.5", "0", "70"));
  const { text } = open(link);
  expect(text).toContain(`\nThe page: ${PAGE}?${link}\n`);
  expect(text).toContain(` http://localhost:8080/?${link}`);
});

test("the text has only the labels that occur in it, and says what each of them means", () => {
  const explained = (text: string) => (parts(text)["What the words mean"] ?? []).map((line) => /^- (“[\w ]+”|Tier A) /.exec(line)?.[1]);
  const words = ["Tier A", "“Critical density”", "“Dark energy”", "“Size”"];
  expect(explained(open().text)).toEqual(["“Proved”", "“Tested”", "“Assumption”", ...words]);
  expect(explained(open(toLink(universe("1", "0"), 0)).text)).toEqual(["“Proved”", "“Tested”", "“Assumption”", "“Undecided”", ...words]);
});

test("without any proof there is nothing about proofs, and no command for them", () => {
  // That happens only right on the border, and only if the file with the bounds hasn't arrived.
  arrived = undefined;
  const { text } = open(toLink(universe("1", "0"), 0, universe("1", "0")));
  expect(results(text).map(([label]) => label)).not.toContain("Proved");
  expect(Object.keys(parts(text))).toEqual(["This universe", "What the words mean", "How to repeat it"]);
  expect(text).not.toMatch(/“Proved”|AnTT|guard|echo/);
});

test("before the file with the bounds has arrived, the text has the page’s own numbers, and says what is missing", () => {
  arrived = undefined;
  const { text } = open(toLink(universe("2", "0"), 0));
  expect(results(text).filter(([label]) => label === "Proved").map(([, words = ""]) => words.slice(0, 25))).toEqual(
    ["A universe with 2 matter ", "A model of our universe, "]);
  expect(text).toContain("\nThe file with the proved bounds for ages and turnarounds hadn’t arrived yet.");
  arrived = bounds;
  expect(open(toLink(universe("2", "0"), 0)).text).not.toContain("hadn’t arrived");
});

test("if the page’s own calculation gives another fate than the proof, the text says so as the page does", () => {
  const link = toLink(universe("2", "0"), 0);
  const warnings = (text: string) => text.match(/The numbers with “Tested” show the other fate/g)?.length ?? 0;
  expect(warnings(open(link).text)).toBe(0);
  wrong = true;
  expect(warnings(open(link).text)).toBe(2);
});

test.each([
  ["Planck’s model", "text.planck.txt", ""],
  ["a universe that turns back, at another moment, beside one that is too close to call", "text.two.txt",
    toLink(universe("2", "0"), 100, universe("1", "0", "0.0000922", "60"))],
])("the text about %s is word for word the one in %s", (_, file, link) => {
  expect(open(link).text).toBe(readFileSync(new URL(file, import.meta.url), "utf8"));
});
