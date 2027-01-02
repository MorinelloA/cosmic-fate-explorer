import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { type Choice, decimal, toUniverse } from "../model/choice.ts";
import { type Frame, frameOf, multiple, perMegaparsec, years } from "../model/frame.ts";
import { beside } from "../model/other.ts";
import { ChartTable, type Compared, Tip } from "./Chart.tsx";
import { Numbers } from "./Compare.tsx";
import { NAMED, namesOf } from "./Subject.tsx";

/** Flat space with matter and dark energy, and without radiation */
const flat = (matter: number, hubble: number): Choice =>
  ({ matter: Math.round(matter * 1e7), lambda: 1e7 - Math.round(matter * 1e7), radiation: 0, hubble: Math.round(hubble * 100) });

/** The same by the formulas of V16 in docs/science.md. All times are in billion years from today, and rates in km/s per megaparsec. */
function formulas(matter: number, hubble: number) {
  const [lambda, root] = [1 - matter, Math.sqrt(Math.abs(1 - matter))];
  const perYear = (1.5 * root * hubble) / 977.7922216807891;
  const now = lambda > 0 ? Math.asinh(Math.sqrt(lambda / matter)) : Math.asin(Math.sqrt(-lambda / matter));
  return {
    age: now / perYear,
    end: lambda > 0 ? undefined : (Math.PI - now) / perYear,
    largest: lambda > 0 ? undefined : (Math.PI / 2 - now) / perYear,
    at(time: number) {
      const x = now + time * perYear;
      if (x < 0 || (lambda < 0 && x > Math.PI)) return undefined;
      const size = Math.cbrt((matter / Math.abs(lambda)) * (lambda > 0 ? Math.sinh(x) : Math.sin(x)) ** 2);
      // Rounding leaves a little too much or too little, where it is the Hubble constant itself.
      const rate = Number((root / (lambda > 0 ? Math.tanh(x) : Math.tan(x))).toPrecision(12));
      return { size: multiple(size), rate: perMegaparsec(rate, hubble) };
    },
  };
}

/** The second universe on the charts of the first one */
function pair(one: Choice, two: Choice): { frame: Frame; hubbleConstant: number; other: Compared } {
  const [frame, hubbleConstant] = [frameOf(toUniverse(one), true), decimal("hubble", one)];
  return { frame, hubbleConstant, other: { ...beside(frame, hubbleConstant, two, true), name: "another universe", called: "another universe" } };
}
const billions = (time: number, hubbleConstant: number) => (time * 977.7922216807891) / hubbleConstant;

/** What the page says if the Big Bang or the Big Crunch of the grey one isn't on the charts of the other one */
function outside(before: boolean, after: boolean, crunch: boolean): string {
  if (before && after) return " Both are outside of these charts. Swap the two to see them.";
  if (before) return ` ${crunch ? "The Big Bang" : "That"} is before these charts. Swap the two to see it.`;
  return after ? " The Big Crunch is after these charts. Swap the two to see it." : "";
}

test("a universe has a name only if all its numbers are the same, and in a sentence that stands in quotation marks", () => {
  expect(NAMED.map(({ choice }) => namesOf(choice).called)).toEqual(["Planck’s model", "“Planck 2018 and galaxies”", "“No dark energy”",
    "“A lot of matter”", "“Dark energy that pulls”", "“No Big Bang”", "“On the border”"]);
  for (const { choice } of NAMED) {
    for (const part of ["matter", "lambda", "radiation", "hubble"] as const) {
      expect(namesOf({ ...choice, [part]: choice[part] + 1 })).toEqual({ name: "another universe", called: "another universe" });
    }
  }
});

test("of a grey universe right on the border between a Big Bang and none, the page doesn’t say whether it had one", () => {
  // The first one is 10.3 Hubble times old, and its Hubble times are twice as long.
  const [old, still] = [{ matter: 1, lambda: 10_000_406, radiation: 0, hubble: 5000 }, { matter: 5_000_000, lambda: 20_000_000, radiation: 0, hubble: 10_000 }];
  const { hubbleConstant, other } = pair(old, still);
  const at = (time: number) =>
    renderToStaticMarkup(<Numbers other={other} time={time} hubbleConstant={hubbleConstant} undecided={false} />)
      .replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const begin = "This page can’t tell whether it had a Big Bang. Its Hubble constant is 100.00.";
  expect(at(0)).toContain(`${begin} Today: Size 1 × today’s size`);
  expect(at(-1)).toContain(`${begin} At the same moment, 19.6 billion years ago: Size 0.5`);
  expect(at(-9)).toBe(`${begin} So close to the border between a Big Bang and none, this page can’t follow it that far back.`);
});

test("a grey universe with nothing but dark energy in flat space has always been there", () => {
  const [old, alone] = [{ matter: 1, lambda: 10_000_406, radiation: 0, hubble: 5000 }, { matter: 0, lambda: 10_000_000, radiation: 0, hubble: 10_000 }];
  const { hubbleConstant, other } = pair(old, alone);
  // This is 18 of its Hubble times ago, and its size changes like e^t.
  const html = renderToStaticMarkup(<Numbers other={other} time={-9} hubbleConstant={hubbleConstant} undecided={false} />);
  expect(html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()).toBe("It had no Big Bang. Its Hubble constant is 100.00. At the same moment, "
    + `176 billion years ago: Size ${multiple(Math.exp(-18))} × today’s size Expansion rate 100.00 km/s per megaparsec`);
});

describe("everything about the grey universe is right in every digit, by closed formulas and with two Hubble constants:", () => {
  // The first number of each pair is the matter, and the second one the Hubble constant.
  const cases = [
    [0.3, 70, 0.3, 50], [0.05, 60, 0.3153, 67.36], [0.3, 50, 0.9, 100], [0.3, 80, 1.5, 55], [1.5, 50, 2.5, 100], [2, 100, 0.3, 50],
    [0.3, 100, 1.5, 50], [1.05, 100, 1.5, 55],
  ] as const;

  test.each(cases)("the tip, if matter and Hubble constant are %d and %d, and of the grey one %d and %d", (matter, hubble, others, its) => {
    const [{ frame, hubbleConstant, other }, right] = [pair(flat(matter, hubble), flat(others, its)), formulas(others, its)];
    const seen = { there: 0, missing: 0 };
    for (let i = 1; i < 500; i++) {
      const time = frame.since + (i / 500) * (frame.until - frame.since);
      const state = right.at(billions(time, hubble));
      const grey = (chart: "size" | "rate") => {
        const tip = renderToStaticMarkup(<Tip frame={frame} time={time} hubbleConstant={hubbleConstant} other={other} chart={chart} />);
        return /<span>Grey: (.*?)<\/span>/.exec(tip)?.[1];
      };
      expect([grey("size"), grey("rate")]).toEqual(state ? [`${state.size} ×`, `${state.rate} km/s per megaparsec`] : [undefined, undefined]);
      seen[state ? "there" : "missing"]++;
    }
    expect(seen.there).toBeGreaterThan(50);
    // The grey one is older, or younger.
    expect(seen.missing > 0).toBe(right.age < formulas(matter, hubble).age || (right.end ?? Infinity) < billions(frame.until, hubble));
  });

  test.each(cases)("the table, if matter and Hubble constant are %d and %d, and of the grey one %d and %d", (matter, hubble, others, its) => {
    const [{ frame, hubbleConstant, other }, right] = [pair(flat(matter, hubble), flat(others, its)), formulas(others, its)];
    const html = renderToStaticMarkup(<ChartTable frame={frame} hubbleConstant={hubbleConstant} other={other} />);
    const table = /<caption>In grey: another universe<\/caption>(.*)/.exec(html)?.[1] ?? "";
    const rows = [...table.matchAll(/<td>([^<]*)<\/td><td>([^<]*)<\/td><td>([^<]*)<\/td><td>([^<]*)<\/td>/g)].map(([, ...row]) => row);
    const plain = rows.filter(([,,, event]) => event === "");
    expect(plain.length).toBeGreaterThan(0);
    for (const [time = "", size, rate] of plain) {
      // A round number, as on the axis
      const [, number, unit] = /([\d.]+) (billion|trillion) years/.exec(time) ?? [];
      const state = right.at((time.startsWith("in ") ? 1 : -1) * Number(number) * (unit === "trillion" ? 1000 : 1));
      expect([size, rate]).toEqual([state?.size, state?.rate]);
    }
    const [first, last] = [billions(frame.since, hubble), billions(frame.until, hubble)];
    const events = [
      ...(-right.age > first ? [[`${years(right.age)} ago`, "0", "no limit", "Big Bang"]] : []),
      ["today", "1", its.toFixed(2), "Today"],
      ...(right.largest !== undefined && right.largest < last
        ? [[`in ${years(right.largest)}`, multiple(Math.cbrt(others / (others - 1))), "0", "Largest size"]] : []),
      ...(right.end !== undefined && right.end < last ? [[`in ${years(right.end)}`, "0", "no limit", "Big Crunch"]] : []),
    ];
    expect(rows.filter(([,,, event]) => event !== "")).toEqual(events);
  });

  test.each(cases)("the text, if matter and Hubble constant are %d and %d, and of the grey one %d and %d", (matter, hubble, others, its) => {
    const [{ frame, hubbleConstant, other }, right] = [pair(flat(matter, hubble), flat(others, its)), formulas(others, its)];
    const begin = `<p>With a Hubble constant of ${its.toFixed(2)}, its Big Bang was ${years(right.age)} ago`
      + `${right.end === undefined ? "" : `, and its Big Crunch comes in ${years(right.end)}`}.`
      + `${outside(-right.age < billions(frame.since, hubble), (right.end ?? 0) > billions(frame.until, hubble), right.end !== undefined)}</p>`;
    for (let i = 1; i < 100; i++) {
      const time = frame.since + (i / 100) * (frame.until - frame.since);
      const html = renderToStaticMarkup(<Numbers other={other} time={time} hubbleConstant={hubbleConstant} undecided={false} />);
      const [away, state] = [years(Math.abs(billions(time, hubble))), right.at(billions(time, hubble))];
      const moment = `At the same moment, ${time < 0 ? `${away} ago` : `in ${away}`}`;
      expect(html).toBe(begin + (state
        ? `<p>${time === 0 ? "Today" : moment}:</p><dl class="numbers"><div><dt>Size</dt><dd>${state.size} × today’s size</dd></div>`
          + `<div><dt>Expansion rate</dt><dd>${state.rate} km/s per megaparsec</dd></div></dl>`
        : `<p>${moment}, ${time < 0 ? "it hadn’t begun yet" : "it is already over"}.</p>`));
    }
  });
});
