import { type Grid, map, origin, type Place, type Range, type Tile } from "../model/results.ts";
import { Doc } from "./Doc.tsx";
import { WORDS } from "./Verdict.tsx";

const CLAIMS = { expands_forever: "ExpandsForever", turns_back: "TurnsBack" } as const;

/** A tile in words. The upper end of Λ doesn't belong to it. */
export function Ranges({ grid = map, tile }: { readonly grid?: Grid; readonly tile: Place }) {
  // The edges are multiples of 1/256 or 1/10000, which have exact decimals.
  const ends = (range: Range) => range.map((end) => String(end / grid.unit).replace("-", "−"));
  const [matter, lambda, radiation] = [ends(tile.matter), ends(tile.lambda), ends(grid.radiation)];
  return <>matter from {matter[0]} to {matter[1]}, dark energy from {lambda[0]} to just below {lambda[1]}, and radiation
    from {radiation[0]} to {radiation[1]}</>;
}

/** A whole number as AnTT writes it: −1 is `negsuc 0`, −2 is `negsuc 1`, and so on. */
export const integer = (n: number): string => (n < 0 ? `negsuc ${-n - 1}` : `pos ${n}`);

/** The place of a tile as it stands in a theorem */
export const placed = ({ unit, radiation }: Grid, { matter, lambda }: Place): string =>
  `${unit} (${radiation.join(", ")}) (${matter.join(", ")}) (${lambda.map(integer).join(", ")})`;

/** The question to the kernel about a tile */
export const asked = (word: string, { unit, radiation }: Grid, { matter, lambda }: Place, more: readonly number[]): string =>
  [word, unit, ...radiation, ...matter, ...lambda, ...more].join(" ");

/** The claim about a tile of the map as AnTT reads it */
export function theorem(tile: Tile): string {
  if (tile.fate === "undecided") throw new Error("there is no theorem about this tile");
  return `box_${tile.number} : Everywhere ${CLAIMS[tile.fate]} ${placed(map, tile)}`;
}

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
            of its flight: the growth has stopped, and it is pulled back.{" "}
            <Doc page="docs/claims.md#after-the-turnaround-the-big-crunch">Another theorem</Doc> says what comes after that for
            every universe in this tile: it ends in a Big Crunch. That means that it gets as small as you like, within a limited
            time.</p>}
      <Accepted answered="said yes to" line={asked(tile.fate, map, tile, tile.hint)} claim={theorem(tile)} />
      <p>An ordinary program found the last numbers of the question, {tile.hint.join(", ")}. They are a hint that the claim
        doesn’t contain, so a wrong one can’t make it false. <Doc page="docs/claims.md">Each word of the claim, with
        examples</Doc></p>
    </>
  );
}

export const fateTitle = (tile: Tile): string =>
  tile.fate === "undecided" ? "The map has no proof for this one" : `Every universe in this tile ${WORDS[tile.fate]}`;
