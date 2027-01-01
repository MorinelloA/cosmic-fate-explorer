import { type Choice, decimal, written } from "../model/choice.ts";
import { inBillionYears, multiple, short, years } from "../model/frame.ts";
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

/** What the page says about a moment. For today it shows the numbers of the sliders themselves, with all their digits. */
export function Panel({ choice, now, undecided }: { readonly choice: Choice; readonly now: Conditions; readonly undecided: boolean }) {
  const hubbleConstant = decimal("hubble", choice);
  const inYears = (time: number) => years(inBillionYears(time, hubbleConstant));
  const [today, { age, left, temperature }] = [now.time === 0, now];
  // Today's age stands further down, with a proof.
  const after = age !== undefined && !today && `${inYears(age)} after the Big Bang`;
  const before = left !== undefined && `${inYears(left)} before the Big Crunch`;
  const density = (value: number) => (value > 0 && value < 1e-6 ? "less than a millionth" : short(value));
  const rows: [string, string][] = [
    ["Size", `${multiple(now.size)} × today’s size`],
    ["Expansion rate", `${today ? hubbleConstant.toFixed(2) : short(now.rate * hubbleConstant).replace("-", "−")} km/s per megaparsec`],
    ["Background light", temperature === undefined ? "none" : `${today ? temperature : short(temperature)} kelvin`],
    ["Matter", today ? written("matter", choice) : density(now.matter)],
    ["Radiation", today ? written("radiation", choice) : density(now.radiation)],
    ["Dark energy", written("lambda", choice).replace("-", "−")],
  ];
  return (
    <>
      <p>{after}{after && before && ", and "}{before}{(after || before) && ". "}This model universe {pace(now)}.
        {undecided && " So close to the border between the two fates, the numbers for moments after today may be wrong."}</p>
      <dl>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      <p className="small">Matter, radiation and dark energy are densities, in the same unit as on the sliders: today’s critical density.</p>
    </>
  );
}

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

/** The one number in the panel that has to be measured, besides those of the sliders */
export const Temperature = () => (
  <Claim kind="assumption" of="the background light" title="How warm the background light is"
    content={<>Today, the background light has {TEMPERATURE} kelvin.</>}>
    <p>That was measured in our universe, to within 0.0006 kelvin. It is light from the time when our universe first became
      transparent. This page takes the same number for every universe with radiation, whatever its density.</p>
    <p>A growing universe stretches light, and that cools it down: at twice the size, it has half the
      temperature. <Doc page="docs/science.md">Sources</Doc></p>
  </Claim>
);
