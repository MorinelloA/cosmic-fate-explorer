import { map, origin, type Tile } from "../model/results.ts";
import { Doc } from "./Doc.tsx";
import { WORDS } from "./Verdict.tsx";

const CLAIMS = { expands_forever: "ExpandsForever", turns_back: "TurnsBack" } as const;
// The edges are multiples of 1/256, which have exact decimals.
const ends = (range: readonly [number, number]) => range.map((end) => String(end / map.unit).replace("-", "−"));

/** The tile in words. The upper end of Λ doesn't belong to it. */
export function Ranges({ tile }: { readonly tile: Tile }) {
  const [matter, lambda, radiation] = [ends(tile.matter), ends(tile.lambda), ends(map.radiation)];
  return <>matter from {matter[0]} to {matter[1]}, dark energy from {lambda[0]} to just below {lambda[1]}, and radiation
    from {radiation[0]} to {radiation[1]}</>;
}

/** A whole number as AnTT writes it: −1 is `negsuc 0`, −2 is `negsuc 1`, and so on. */
export const integer = (n: number): string => (n < 0 ? `negsuc ${-n - 1}` : `pos ${n}`);

/** The claim about a tile as AnTT reads it */
export function theorem(tile: Tile): string {
  if (tile.fate === "undecided") throw new Error("there is no theorem about this tile");
  return `box_${tile.number} : Everywhere ${CLAIMS[tile.fate]} ${map.unit} (${map.radiation.join(", ")}) ` +
    `(${tile.matter.join(", ")}) (${tile.lambda.map(integer).join(", ")})`;
}

export const question = (tile: Tile): string =>
  [tile.fate, map.unit, ...map.radiation, ...tile.matter, ...tile.lambda, ...tile.hint].join(" ");

/** What the kernel answered and what AnTT accepted, for a result with the label “Proved” */
export const Accepted = ({ answered, line, claim }: { readonly answered: string; readonly line: string; readonly claim: string }) => (
  <dl>
    <dt>The kernel, a small proved program, {answered}</dt>
    <dd><code>{line}</code></dd>
    <dt>AnTT, the proof checker, accepted the theorem</dt>
    <dd><code>{claim}</code></dd>
    <dt>AnTT, and Rattle, which compiled the kernel, come from the commit</dt>
    <dd><code><a href={`https://github.com/anthropics/rattle/tree/${origin.rattle}`}>{origin.rattle}</a></code></dd>
  </dl>
);

/** What stands behind the badge of a verdict */
export function FateExplained({ tile }: { readonly tile: Tile }) {
  if (tile.fate === "undecided") {
    return <p>The kernel couldn’t confirm a fate for all universes with <Ranges tile={tile} />. Nearly always, that is because
      the border between the two fates runs through these.</p>;
  }
  return (
    <>
      <p>The proof covers all of them at once: every universe with <Ranges tile={tile} />. These are fractions of the critical
        density.</p>
      {tile.fate === "expands_forever"
        ? <p>“Forever” means: whatever size you name, there is a time when the universe has it. And at every time from today on,
            it has a size.</p>
        : <p>“Turns back” means: within a limited time, the universe comes to a largest size. There it is like a ball at the top
            of its flight: the growth has stopped, and it is pulled back. The proof ends there. What comes after that
            is calculated.</p>}
      <Accepted answered="said yes to" line={question(tile)} claim={theorem(tile)} />
      <p>An ordinary program found the last numbers of the question, {tile.hint.join(", ")}. They are a hint that the claim
        doesn’t contain, so a wrong one can’t make it false. <Doc page="docs/claims.md">Each word of the claim, with
        examples</Doc></p>
    </>
  );
}

export const fateTitle = (tile: Tile): string =>
  tile.fate === "undecided" ? "Nobody has proved this one" : `Every universe in this tile ${WORDS[tile.fate]}`;
