import { type Choice, decimal, same } from "../model/choice.ts";
import { inBillionYears, multiple, years } from "../model/frame.ts";
import { type Other, stateOf } from "../model/other.ts";
import type { Verdict } from "../model/results.ts";
import { Claim } from "./Badge.tsx";
import { rateIn, when } from "./Chart.tsx";
import { FateExplained, fateTitle } from "./Fate.tsx";
import { NAMED, namesOf, subject } from "./Subject.tsx";
import { WORDS } from "./Verdict.tsx";

interface Beside {
  readonly other: Other;
  /** A moment, in Hubble times of the chosen universe from today */
  readonly time: number;
  /** The one of the chosen universe */
  readonly hubbleConstant: number;
  readonly undecided: boolean;
}

/** When the universe of the grey curves begins, and when it ends. Without a proof, nobody knows whether it does. */
export const lifeOf = ({ other: { history: { age, still, end }, hubbleConstant: its }, undecided }: Beside): string => age === undefined
  ? `${still === undefined ? "It had no Big Bang." : "This page can’t tell whether it had a Big Bang."} Its Hubble constant is ${its.toFixed(2)}.`
  : `With a Hubble constant of ${its.toFixed(2)}, its Big Bang was ${when(-age, its)}`
    + `${end !== undefined && !undecided ? `, and its Big Crunch comes ${when(end, its)}` : ""}.`;

/** What that universe is like at a moment: its numbers, or the reason why it has none */
export function thenOf({ other, time, hubbleConstant, undecided }: Beside) {
  const [state, moment] = [stateOf(other, time), when(time, hubbleConstant)];
  const begin = time === 0 ? "Today" : `At the same moment, ${moment}`;
  if (state) {
    const numbers = [["Size", `${multiple(state.size)} × today’s size`], ["Expansion rate", rateIn(state, other.hubbleConstant)]] as const;
    const end = undecided && time > 0 ? "So close to the border between the two fates, the numbers for moments after today may be wrong." : "";
    return { begin, numbers, end };
  }
  const missing = time < 0 ? other.history.still === undefined ? `${begin}, it hadn’t begun yet.`
    : "So close to the border between a Big Bang and none, this page can’t follow it that far back."
    : undecided ? "So close to the border between the two fates, this page only follows it for the next "
      + `${years(inBillionYears(other.until / other.pace, hubbleConstant))}.`
      : `${begin}, it is already over.`;
  return { missing };
}

/** What the grey curves show at a moment */
export function Numbers(beside: Beside) {
  const { other: { history: { age, end }, since, until }, undecided } = beside;
  const crunch = undecided ? undefined : end;
  // The charts show the years of the chosen universe.
  const [before, after] = [age !== undefined && -age < since, crunch !== undefined && crunch > until];
  const then = thenOf(beside);
  return (
    <>
      <p>{lifeOf(beside)}
        {before && after ? " Both are outside of these charts. Swap the two to see them."
          : before ? ` ${crunch === undefined ? "That" : "The Big Bang"} is before these charts. Swap the two to see it.`
            : after && " The Big Crunch is after these charts. Swap the two to see it."}</p>
      {then.numbers
        ? <>
            <p>{then.begin}:</p>
            <dl className="numbers">{then.numbers.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
            {then.end && <p>{then.end}</p>}
          </>
        : <p>{then.missing}</p>}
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
              <p>These numbers come from the same calculation as those of the chosen universe. The Hubble constant is the
                expansion rate today, so it decides how many years everything takes. Each of the two has its own.</p>
            </Claim>
          </>}
    </section>
  );
}
