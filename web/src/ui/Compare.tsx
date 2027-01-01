import { type Choice, decimal, same } from "../model/choice.ts";
import { inBillionYears, multiple, years } from "../model/frame.ts";
import { type Other, stateOf } from "../model/other.ts";
import type { Verdict } from "../model/results.ts";
import { Claim } from "./Badge.tsx";
import { rateIn, when } from "./Chart.tsx";
import { FateExplained, fateTitle } from "./Fate.tsx";
import { NAMED, namesOf, subject } from "./Subject.tsx";
import { WORDS } from "./Verdict.tsx";

/** What the grey curves show at a moment, in Hubble times of the chosen universe from today */
export function Numbers({ other, time, hubbleConstant, undecided }: {
  readonly other: Other;
  readonly time: number;
  readonly hubbleConstant: number;
  readonly undecided: boolean;
}) {
  const { history: { age, end }, since, until, pace, hubbleConstant: its } = other;
  // Without a proof, nobody knows whether there is one.
  const crunch = undecided ? undefined : end;
  // The charts show the years of the chosen universe.
  const [before, after] = [age !== undefined && -age < since, crunch !== undefined && crunch > until];
  const [state, moment] = [stateOf(other, time), when(time, hubbleConstant)];
  return (
    <>
      <p>{age === undefined ? `It had no Big Bang. Its Hubble constant is ${its.toFixed(2)}.`
        : <>With a Hubble constant of {its.toFixed(2)}, its Big Bang was {when(-age, its)}
            {crunch !== undefined && `, and its Big Crunch comes ${when(crunch, its)}`}.</>}
        {before && after ? " Both are outside of these charts. Swap the two to see them."
          : before ? ` ${crunch === undefined ? "That" : "The Big Bang"} is before these charts. Swap the two to see it.`
            : after && " The Big Crunch is after these charts. Swap the two to see it."}</p>
      {state
        ? <>
            <p>{time === 0 ? "Today" : `At the same moment, ${moment}`}:</p>
            <dl className="numbers">
              <div><dt>Size</dt><dd>{multiple(state.size)} × today’s size</dd></div>
              <div><dt>Expansion rate</dt><dd>{rateIn(state, its)}</dd></div>
            </dl>
            {undecided && time > 0 && <p>So close to the border between the two fates, these numbers may be wrong.</p>}
          </>
        : <p>{time < 0 ? <>At the same moment, {moment}, it hadn’t begun yet.</>
            : undecided ? <>So close to the border between the two fates, this page only follows it for the next {
              years(inBillionYears(until / pace, hubbleConstant))}.</>
            : <>At the same moment, {moment}, it is already over.</>}</p>}
    </>
  );
}

/** Which universe is the grey one, how it ends, and what it is like at the chosen moment */
export function Compare({ choice, kept, verdict: { tile, agrees }, other, time, onCompare, onSwap }: {
  readonly choice: Choice;
  /** The universe to compare with */
  readonly kept: Choice;
  readonly verdict: Verdict;
  /** The same on the charts, unless it is the chosen one itself */
  readonly other: Other | undefined;
  readonly time: number;
  /** Without a universe, it is about the chosen one. */
  readonly onCompare: (choice?: Choice) => void;
  readonly onSwap: () => void;
}) {
  const name = NAMED.find((one) => same(one.choice, kept))?.name ?? "";
  const undecided = tile.fate === "undecided";
  return (
    <section className="compare" aria-labelledby="compare">
      <h2 id="compare">Compare with</h2>
      <select className="button" aria-labelledby="compare" value={name}
        onChange={({ target }) => onCompare(NAMED.find((one) => one.name === target.value)?.choice)}>
        {NAMED.map((one) => <option key={one.name}>{one.name}</option>)}
        {!name && <option value="">Another universe</option>}
      </select>
      <button type="button" className="button" aria-pressed={same(kept, choice)} onClick={() => onCompare()}>
        Keep the current universe
      </button>
      {!other
        ? <p>Choose another universe, and this one stays in the charts as a grey curve.</p>
        : <>
            <button type="button" className="button" onClick={onSwap}>Swap the two</button>
            <Claim kind={undecided ? "undecided" : "proved"} of="the fate of the grey one" title={fateTitle(tile)}
              content={<><span className="key other">{subject(kept)} {WORDS[tile.fate]}.</span></>}>
              <FateExplained tile={tile} />
            </Claim>
            {!agrees && <p className="notice" role="alert">The grey curves show the other fate. They come from an ordinary calculation, and
              this one must be wrong: the verdict here is proved.</p>}
            <Claim kind="tested" of="the numbers of the grey one" title={`What the grey curves show: ${namesOf(kept).name}`}
              content={<Numbers other={other} time={time} hubbleConstant={decimal("hubble", choice)} undecided={undecided} />}>
              <p>These numbers come from the same calculation as those of the chosen universe. The Hubble constant says how fast a
                universe grows today, and so how many years everything takes. Each of the two has its own.</p>
            </Claim>
          </>}
    </section>
  );
}
