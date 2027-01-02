import { type Choice, decimal, written } from "../model/choice.ts";
import { inBillionYears, multiple, perMegaparsec, short, years } from "../model/frame.ts";
import { type Conditions, PER_HUBBLE_TIME, stepAt, type Steps, TEMPERATURE } from "../model/moment.ts";
import { Claim } from "./Badge.tsx";
import { when } from "./Chart.tsx";
import { Doc } from "./Doc.tsx";

/** A push speeds up a universe that grows, and slows down one that shrinks. A pull does the opposite. */
function pace({ rate, acceleration }: Conditions): string {
  const growing = rate >= 0;
  const verb = growing ? "grows" : "shrinks";
  if (acceleration === 0) return `${verb} at a steady speed`;
  return (acceleration > 0) === growing ? `${verb} faster and faster` : `${verb}, but more and more slowly`;
}

/**
 * Whether the rate falls although the growth doesn't slow down. That looks like a contradiction, so the page explains it. The rate H is
 * a'/a, so it changes by a''/a − H² at any time. Without matter, radiation and curvature the two are equal, apart from rounding.
 */
const falls = ({ rate, acceleration }: Conditions): boolean => rate > 0 && acceleration >= 0 && acceleration < rate ** 2 * (1 - 1e-9);

/** What the page says about a moment */
interface Seen {
  readonly choice: Choice;
  readonly now: Conditions;
  readonly undecided: boolean;
}

/** When a moment is, and how the speed changes then */
export function storyOf({ choice, now: { time, age, left, ...now }, undecided }: Seen): string {
  const inYears = (time: number) => years(inBillionYears(time, decimal("hubble", choice)));
  // Today's age stands further down, with a proof.
  const since = [
    ...(age !== undefined && time !== 0 ? [`${inYears(age)} after the Big Bang`] : []),
    ...(left !== undefined ? [`${inYears(left)} before the Big Crunch`] : []),
  ].join(", and ");
  const all = { ...now, time, age, left };
  return `${since}${since && ". "}This model universe ${pace(all)}.${falls(all) ? " Its expansion rate falls all the same, because it is a "
    + "speed per distance, and the distances grow by a larger percentage than the speeds." : ""}${undecided
    ? " So close to the border between the two fates, the numbers for moments after today may be wrong." : ""}`;
}

/** The numbers of a moment. For today they are those of the sliders themselves, with all their digits. */
export function numbersOf({ choice, now }: Seen): readonly (readonly [string, string])[] {
  const [hubbleConstant, today, { temperature }] = [decimal("hubble", choice), now.time === 0, now];
  const density = (value: number) => (value > 0 && value < 1e-6 ? "less than a millionth" : short(value));
  return [
    ["Size", `${multiple(now.size)} × today’s size`],
    ["Expansion rate", `${perMegaparsec(now.rate, hubbleConstant)} km/s per megaparsec`],
    ["Background light", temperature === undefined ? "none" : `${today ? temperature : short(temperature)} kelvin`],
    ["Matter", today ? written("matter", choice) : density(now.matter)],
    ["Radiation", today ? written("radiation", choice) : density(now.radiation)],
    ["Dark energy", written("lambda", choice).replace("-", "−")],
  ];
}

export const Panel = (seen: Seen) => (
  <>
    <p>{storyOf(seen)}</p>
    <dl className="numbers">{numbersOf(seen).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    <p className="small">Matter, radiation and dark energy are densities, in the same unit as on the sliders: today’s critical density.</p>
  </>
);

interface Props {
  readonly choice: Choice;
  readonly steps: Steps;
  readonly now: Conditions;
  readonly undecided: boolean;
  readonly onVisit: (moment: number) => void;
}

/** The slider for the time, and what the universe is like then */
export function Moment({ choice, steps, now, undecided, onVisit }: Props) {
  const shown = when(now.time, decimal("hubble", choice));
  return (
    <div className="moment">
      <div className="slider time">
        <div className="track">
          <input id="time" type="range" min={steps.first} max={steps.last} step={steps.step} value={stepAt(now.time * PER_HUBBLE_TIME, steps)}
            aria-valuetext={`${shown}, ${multiple(now.size)} times today’s size`} onChange={(event) => onVisit(Number(event.target.value))} />
        </div>
        <label htmlFor="time">Time<span aria-hidden="true">: {shown}</span></label>
        <button type="button" className="button" aria-pressed={now.time === 0} onClick={() => onVisit(0)}>Today</button>
      </div>
      <Panel choice={choice} now={now} undecided={undecided} />
    </div>
  );
}

export const LIGHT = `Today, the background light has ${TEMPERATURE} kelvin.`;

/** The one number in the panel that has to be measured, besides those of the sliders */
export const Temperature = () => (
  <Claim kind="assumption" of="the background light" title="How warm the background light is"
    content={LIGHT}>
    <p>The temperature of this light was measured in our universe, to within 0.0006 kelvin. It comes from the time when our
      universe first became transparent. This page takes the same number for every universe with radiation, whatever its density.</p>
    <p>A growing universe stretches light, and that cools it down: at twice the size, it has half the
      temperature. <Doc page="docs/science.md">Sources</Doc></p>
  </Claim>
);
