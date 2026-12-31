import { type Choice, decimal, same } from "../model/choice.ts";
import { type Frame, inBillionYears, short, years } from "../model/frame.ts";
import { type Preset, presets } from "../model/results.ts";
import { Claim } from "./Badge.tsx";
import { Doc } from "./Doc.tsx";
import { Accepted, integer } from "./Fate.tsx";

/** The preset with the same densities. The Hubble constant only says how long a year is. */
export const presetOf = (choice: Choice): Preset | undefined => presets.find((preset) => same(preset.choice, choice, "hubble"));

/** The claim about the age of a preset as AnTT reads it */
export function ageTheorem({ number, question, low, high }: Preset["age"]): string {
  const [, unit, radiation, matter, lambda] = question.split(" ");
  return `age_${number} : AgeBetween ${unit} ${radiation} ${matter} (${integer(Number(lambda))}) ${low} ${high}`;
}

const inHubbleTimes = (time: number): string => `${short(time)} Hubble time${short(time) === "1" ? "" : "s"}`;

// Bounds are rounded away from each other, so that they stay bounds.
const outwards = (low: number, high: number, places: number): [string, string] => {
  const power = 10 ** places;
  return [(Math.floor(low * power) / power).toFixed(places), (Math.ceil(high * power) / power).toFixed(places)];
};

export function Age({ choice, frame: { history } }: { readonly choice: Choice; readonly frame: Frame }) {
  const hubbleConstant = decimal("hubble", choice);
  const preset = presetOf(choice);
  if (preset) {
    const [low, high] = outwards(preset.age.low / 1e9, preset.age.high / 1e9, 5);
    const inYears = [preset.age.low, preset.age.high].map((bound) => inBillionYears(bound / 1e9, hubbleConstant));
    const [from, to] = outwards(inYears[0] ?? 0, inYears[1] ?? 0, 3);
    return (
      <>
        <Claim kind="proved" of="the bounds of the age" title={`The age lies between ${low} and ${high} Hubble times`}
          content={<><strong>{low} to {high}</strong> Hubble times.</>}>
          <p>That is the time that this one universe took to grow from size 0 to its size today. The kernel adds it up in strips,
            each once a little too small and once a little too large. So the true age lies between the two sums. Then the proof
            checker adds them up once more, without the kernel.</p>
          <Accepted answered="answered" line={`${preset.age.question} = ${preset.age.low} ${preset.age.high}`} claim={ageTheorem(preset.age)} />
          <p>The two numbers are billionths of a Hubble time, the unit in which today’s rate of expansion is 1. They show how
            exactly the kernel calculates, and not how exactly anybody knows the age of our universe. <Doc page="docs/claims.md">Each
            word of the claim, with examples</Doc></p>
        </Claim>
        <Claim kind="tested" of="the age in years" title="From Hubble times to years"
          content={<>With the Hubble constant below, that is <strong>{from} to {to} billion years</strong>.</>}>
          <p>A Hubble time is as long as the universe would need to grow to its present size at today’s rate. That is a measured
            number, and the kernel never sees it.</p>
        </Claim>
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
      <p>The kernel can prove bounds for the age of a universe. So far it has done that for the two that Planck’s team fitted to
        our universe.</p>
    </Claim>
  );
}
