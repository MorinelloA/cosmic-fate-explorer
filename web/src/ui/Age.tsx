import type { ReactNode } from "react";
import { type Bounds, heightOf, type Plane, tileWith } from "../model/bounds.ts";
import { type Choice, decimal, same } from "../model/choice.ts";
import { type Frame, inBillionYears, short, years } from "../model/frame.ts";
import type { History } from "../model/history.ts";
import { type Preset, presets } from "../model/results.ts";
import { Claim } from "./Badge.tsx";
import { Doc } from "./Doc.tsx";
import { Accepted, asked, integer, placed, type Proof, rangesOf } from "./Fate.tsx";

/** The preset with the same densities. The Hubble constant only says how long a year is. */
export const presetOf = (choice: Choice): Preset | undefined => presets.find((preset) => same(preset.choice, choice, "hubble"));

type AgeTile = NonNullable<ReturnType<typeof tileWith<Bounds["ages"]["tiles"][number]>>>;

/** The claim about the age of a preset as AnTT reads it */
export function ageTheorem({ number, question, low, high }: Preset["age"]): string {
  const [, unit, radiation, matter, lambda] = question.split(" ");
  return `age_${number} : AgeBetween ${unit} ${radiation} ${matter} (${integer(Number(lambda))}) ${low} ${high}`;
}

/** The claim about the ages in a tile */
export const tileTheorem = ({ ages }: Bounds, tile: AgeTile): string =>
  `tile_${tile.number} : Everywhere (AgeNear ${[tile.low, tile.high].map((plane) => `(${plane.map(integer).join(", ")})`).join(" ")}) ` +
  placed(ages, tile);

// Bounds are rounded away from each other, so that they stay bounds.
const outwards = (low: number, high: number, places: number): [string, string] => {
  const power = 10 ** places;
  return [(Math.floor(low * power) / power).toFixed(places), (Math.ceil(high * power) / power).toFixed(places)];
};

/** A plane in words */
const sumOf = ([one, ...others]: Plane): string => {
  const millionths = (n: number) => (Math.abs(n) / 1e6).toFixed(6);
  return (one < 0 ? "−" : "") + millionths(one) + others.map((n, i) =>
    ` ${n < 0 ? "−" : "+"} ${millionths(n)} × ${["radiation", "matter", "dark energy"][i]}`).join("");
};

/** Two bounds for an age, in Hubble times and in billion years */
export interface AgeBounds extends Proof {
  readonly hubbleTimes: readonly [string, string];
  readonly billionYears: readonly [string, string];
  /** Which universes the proof is about, and the two sums for their ages, unless it is about this one alone */
  readonly all?: { readonly ranges: string; readonly least: string; readonly most: string };
}

/** What the kernel has proved about the age of a universe, if anything. Only the preset with the same densities needs no file. */
export function provedAge(choice: Choice, bounds: Bounds | undefined): AgeBounds | undefined {
  const hubbleConstant = decimal("hubble", choice);
  const between = (low: number, high: number, places: number) => ({
    hubbleTimes: outwards(low, high, places),
    billionYears: outwards(inBillionYears(low, hubbleConstant), inBillionYears(high, hubbleConstant), places - 2),
  });
  const age = presetOf(choice)?.age;
  if (age) {
    const { question, low, high } = age;
    return { ...between(low / 1e9, high / 1e9, 5), question, answer: `${low} ${high}`, theorem: ageTheorem(age) };
  }
  const tile = bounds && tileWith(bounds.ages, choice);
  return tile && {
    ...between(heightOf(tile.low, choice), heightOf(tile.high, choice), 4),
    all: { ranges: rangesOf(tile, bounds.ages), least: sumOf(tile.low), most: sumOf(tile.high) },
    question: asked("ages", bounds.ages, tile, [bounds.ages.strips]), answer: [...tile.low, ...tile.high].join(" "),
    theorem: tileTheorem(bounds, tile),
  };
}

/** What a Hubble time is, and how long it is with a Hubble constant */
export const hubbleTime = (hubbleConstant: number, which: string): string =>
  `A Hubble time is the age that a universe would have if it had always grown at today’s speed. With ${which}, that is ${
    inBillionYears(1, hubbleConstant).toFixed(3)} billion years.`;

/** Two proved bounds, with their proof, and what they are in years */
function Proved({ age, long, children }: { readonly age: AgeBounds; readonly long: string; readonly children: ReactNode }) {
  const [from, to] = age.hubbleTimes;
  return (
    <>
      <Claim kind="proved" of="the bounds of the age" title={`The age lies between ${from} and ${to} Hubble times`}
        content={<><strong>{from} to {to}</strong> Hubble times.</>}>
        {children}
      </Claim>
      <Claim kind="tested" of="the age in years" title="From Hubble times to years"
        content={<>{long} So this universe is <strong>{age.billionYears.join(" to ")} billion years</strong> old.</>}>
        <p>How long a Hubble time is depends on the Hubble constant. That has to be measured, and the kernel never sees it.</p>
      </Claim>
    </>
  );
}

/** Why the page gives a universe no age */
export function noAge({ bounce, still }: History): string {
  if (still !== undefined) {
    return `This page can’t tell whether it had a Big Bang, so it gives no age. Long ago it nearly stood still, at ${short(still)} times its `
      + "present size. The smallest difference decides what was before that.";
  }
  return "It has no age, because it had no Big Bang. " + (bounce
    ? `Before today it was never smaller than ${short(bounce.size)} times its present size, and before that it was larger.`
    : "Going back in time, it gets smaller and smaller, but it never was at size 0.");
}

/**
 * Why a universe without a Big Bang can’t be ours. Where it is smallest, at the size a, its dark energy is at least m/(2a³) + r/a⁴, for
 * its matter m and its radiation r. Here each of these two is 0 or at least a ten-millionth, and dark energy is below 3. So with matter
 * or radiation, it was never as much as 400 times smaller than today. With neither, it may have been as tiny as you like.
 */
const notOurs = ({ matter, radiation }: Choice): string => matter + radiation > 0
  ? "The background light comes from a time when our universe was about 1,100 times smaller than today. That was measured. This model "
    + "universe was never that small, so it can’t be ours."
  : "There is nothing but dark energy in this model universe. Ours has matter too, since we are made of it. So this one can’t be ours.";

/** The age that the page calculates itself, in years and in Hubble times */
export const ageOf = (age: number, hubbleConstant: number): readonly [string, string] =>
  [years(inBillionYears(age, hubbleConstant)), `${short(age)} Hubble time${short(age) === "1" ? "" : "s"}`];

const WORDS = <Doc page="docs/claims.md">Each word of the claim, with examples</Doc>;

export function Age({ choice, frame: { history }, bounds }: {
  readonly choice: Choice;
  readonly frame: Frame;
  readonly bounds: Bounds | undefined;
}) {
  const [hubbleConstant, preset, age] = [decimal("hubble", choice), presetOf(choice), provedAge(choice, bounds)];
  const long = hubbleTime(hubbleConstant, "the Hubble constant below");
  if (preset && age) {
    return (
      <>
        <Proved age={age} long={long}>
          <p>The age is the time that this one universe took to grow from size 0 to its size today. The kernel adds it up in strips,
            each once a little too small and once a little too large. So the true age lies between the two sums. Then the proof
            checker adds them up once more, without the kernel.</p>
          <Accepted {...age} />
          <p>The two numbers are billionths of a Hubble time, the unit in which today’s rate of expansion is 1. They show how
            exactly the kernel calculates, and not how exactly anybody knows the age of our universe. {WORDS}</p>
        </Proved>
        {same(preset.choice, choice) && (
          <Claim kind="assumption" of="the age that Planck’s team gives" title="How exactly anybody knows the age"
            content={<>Planck’s team gives <strong>{preset.publishedAge} billion years</strong>. The ± stands for the errors of the
              measurement. The bounds above only show how exactly we calculate.</>}>
            <p>The proved bounds hold for exactly these densities. But nobody can measure a density so exactly, and with others the age
              is a little different. If the model is right, the age lies within the ± with a probability of 68%, says the team. <Doc
                page="docs/science.md">Sources</Doc></p>
          </Claim>
        )}
      </>
    );
  }
  if (age?.all) {
    return (
      <Proved age={age} long={long}>
        <p>The age is the time that this universe took to grow from size 0 to its size today. The proof isn’t about this one alone. It
          covers every universe with {age.all.ranges}. The age of each lies between two sums, in Hubble times:</p>
        <dl>
          <dt>It is at least</dt>
          <dd>{age.all.least}</dd>
          <dt>and at most</dt>
          <dd>{age.all.most}</dd>
        </dl>
        <p>The sums come from the kernel. This page only puts the densities of this universe into them.</p>
        <Accepted {...age} />
        <p>The numbers of the sums are millionths there. {WORDS}</p>
      </Proved>
    );
  }
  if (history.still !== undefined) {
    return (
      <Claim kind="tested" of="the missing age" title="Whether it had a Big Bang" content={noAge(history)}>
        <p>With a little less dark energy, there was a Big Bang. With a little more, there was none. This universe is too close to the
          border between the two for this page, which calculates with 16 digits.</p>
      </Claim>
    );
  }
  if (history.age === undefined) {
    return (
      <Claim kind="tested" of="the missing age" title="No Big Bang" content={noAge(history)}>
        <p>{notOurs(choice)}</p>
      </Claim>
    );
  }
  const [inYears, inHubbleTimes] = ageOf(history.age, hubbleConstant);
  return (
    <Claim kind="tested" of="the age" title="How old this universe is"
      content={<><strong>{inYears}</strong>, or {inHubbleTimes}. {long}</>}>
      <p>For nearly every universe on the map that had a Big Bang, the kernel has proved bounds for the age. {bounds
        ? <>There are none for this one. Either it has hardly any matter, or it almost had no Big Bang.</>
        : <>But the file with them hasn’t arrived here.</>}</p>
    </Claim>
  );
}
