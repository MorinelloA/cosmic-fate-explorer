import type { ReactNode } from "react";
import { type Bounds, heightOf, type Plane, tileWith } from "../model/bounds.ts";
import { type Choice, decimal, same } from "../model/choice.ts";
import { type Frame, inBillionYears, short, years } from "../model/frame.ts";
import { type Preset, presets } from "../model/results.ts";
import { Claim } from "./Badge.tsx";
import { Doc } from "./Doc.tsx";
import { Accepted, asked, integer, placed, Ranges } from "./Fate.tsx";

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

const inHubbleTimes = (time: number): string => `${short(time)} Hubble time${short(time) === "1" ? "" : "s"}`;

// Bounds are rounded away from each other, so that they stay bounds.
const outwards = (low: number, high: number, places: number): [string, string] => {
  const power = 10 ** places;
  return [(Math.floor(low * power) / power).toFixed(places), (Math.ceil(high * power) / power).toFixed(places)];
};

/** Two proved bounds in Hubble times, with their proof, and what they are in years */
function Proved({ low, high, places, hubbleConstant, children }: {
  readonly low: number;
  readonly high: number;
  /** How many decimal places to show, and two less for years */
  readonly places: number;
  readonly hubbleConstant: number;
  readonly children: ReactNode;
}) {
  const [from, to] = outwards(low, high, places);
  const inYears = outwards(inBillionYears(low, hubbleConstant), inBillionYears(high, hubbleConstant), places - 2);
  return (
    <>
      <Claim kind="proved" of="the bounds of the age" title={`The age lies between ${from} and ${to} Hubble times`}
        content={<><strong>{from} to {to}</strong> Hubble times.</>}>
        {children}
      </Claim>
      <Claim kind="tested" of="the age in years" title="From Hubble times to years"
        content={<>With the Hubble constant below, that is <strong>{inYears.join(" to ")} billion years</strong>.</>}>
        <p>A Hubble time is as long as the universe would need to grow to its present size at today’s rate. That is a measured
          number, and the kernel never sees it.</p>
      </Claim>
    </>
  );
}

/** A plane in words */
const Sum = ({ plane: [one, ...others] }: { readonly plane: Plane }) => {
  const millionths = (n: number) => (Math.abs(n) / 1e6).toFixed(6);
  return <>{one < 0 && "−"}{millionths(one)}{others.map((n, i) =>
    ` ${n < 0 ? "−" : "+"} ${millionths(n)} × ${["radiation", "matter", "dark energy"][i]}`)}</>;
};

const WORDS = <Doc page="docs/claims.md">Each word of the claim, with examples</Doc>;

export function Age({ choice, frame: { history }, bounds }: {
  readonly choice: Choice;
  readonly frame: Frame;
  readonly bounds: Bounds | undefined;
}) {
  const hubbleConstant = decimal("hubble", choice);
  const preset = presetOf(choice);
  if (preset) {
    const { age } = preset;
    return (
      <>
        <Proved low={age.low / 1e9} high={age.high / 1e9} places={5} hubbleConstant={hubbleConstant}>
          <p>That is the time that this one universe took to grow from size 0 to its size today. The kernel adds it up in strips,
            each once a little too small and once a little too large. So the true age lies between the two sums. Then the proof
            checker adds them up once more, without the kernel.</p>
          <Accepted answered="answered" line={`${age.question} = ${age.low} ${age.high}`} claim={ageTheorem(age)} />
          <p>The two numbers are billionths of a Hubble time, the unit in which today’s rate of expansion is 1. They show how
            exactly the kernel calculates, and not how exactly anybody knows the age of our universe. {WORDS}</p>
        </Proved>
        {same(preset.choice, choice) && (
          <Claim kind="assumption" of="the age that Planck’s team gives" title="How exactly anybody knows the age"
            content={<>Planck’s team gives <strong>{preset.publishedAge} billion years</strong>. The ± stands for the errors of the
              measurement. The bounds above only show how exactly we calculate.</>}>
            <p>The bounds hold for exactly these densities. But nobody can measure them so exactly, and with others the age is a
              little different. If the model is right, the age lies within the ± with a probability of 68%, says the team. <Doc
                page="docs/science.md">Sources</Doc></p>
          </Claim>
        )}
      </>
    );
  }
  const tile = bounds && tileWith(bounds.ages, choice);
  if (tile) {
    return (
      <Proved low={heightOf(tile.low, choice)} high={heightOf(tile.high, choice)} places={4} hubbleConstant={hubbleConstant}>
        <p>That is the time that this universe took to grow from size 0 to its size today. The proof isn’t about this one alone. It
          covers every universe with <Ranges grid={bounds.ages} tile={tile} />. The age of each lies between two sums, in Hubble
          times:</p>
        <dl>
          <dt>It is at least</dt>
          <dd><Sum plane={tile.low} /></dd>
          <dt>and at most</dt>
          <dd><Sum plane={tile.high} /></dd>
        </dl>
        <p>The sums come from the kernel. This page only puts the densities of this universe into them.</p>
        <Accepted answered="answered" line={`${asked("ages", bounds.ages, tile, [bounds.ages.strips])} = ${[...tile.low, ...tile.high].join(" ")}`}
          claim={tileTheorem(bounds, tile)} />
        <p>The numbers of the sums are millionths there. {WORDS}</p>
      </Proved>
    );
  }
  if (history.age === undefined) {
    return (
      <Claim kind="tested" of="the missing age" title="No Big Bang" content={history.bounce
        ? <>It has no age, because it had no Big Bang. Before today it was never smaller than {short(history.bounce.size)} times
            its present size, and before that it was larger. We know that our universe was much smaller than that once.</>
        : <>It has no age, because it had no Big Bang. Going back in time, it gets smaller and smaller, but it never was at
            size 0.</>}>
        <p>The background radiation is light from a time when our universe was about 1,100 times smaller than today. So no
          universe of this kind can be ours.</p>
      </Claim>
    );
  }
  return (
    <Claim kind="tested" of="the age" title="How old this universe is"
      content={<><strong>{years(inBillionYears(history.age, hubbleConstant))}</strong>, or {inHubbleTimes(history.age)}.</>}>
      <p>For nearly every universe on the map that had a Big Bang, the kernel has proved bounds for the age. {bounds
        ? <>There are none for this one. Either it has hardly any matter, or it almost had no Big Bang.</>
        : <>But the file with them hasn’t arrived here.</>}</p>
    </Claim>
  );
}
