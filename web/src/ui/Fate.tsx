import { type Grid, map, origin, type Place, type Range, type Tile } from "../model/results.ts";
import { Doc } from "./Doc.tsx";
import { WORDS } from "./Verdict.tsx";

const CLAIMS = { expands_forever: "ExpandsForever", turns_back: "TurnsBack" } as const;

/** A tile in words. The upper end of Λ doesn't belong to it. */
export function rangesOf(tile: Place, grid: Grid = map): string {
  // The edges are multiples of 1/256 or 1/10000, which have exact decimals.
  const ends = (range: Range) => range.map((end) => String(end / grid.unit).replace("-", "−"));
  const [matter, lambda, radiation] = [ends(tile.matter), ends(tile.lambda), ends(grid.radiation)];
  return `matter from ${matter[0]} to ${matter[1]}, dark energy from ${lambda[0]} to just below ${lambda[1]}, `
    + `and radiation from ${radiation[0]} to ${radiation[1]}`;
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

/** What stands behind a result with the label “Proved”: what the kernel answered, and what AnTT accepted */
export interface Proof {
  readonly question: string;
  readonly answer: string;
  readonly theorem: string;
}

/** The proof of a fate, unless the map has none */
export const proofOf = (tile: Tile): Proof | undefined =>
  tile.fate === "undecided" ? undefined : { question: asked(tile.fate, map, tile, tile.hint), answer: "yes", theorem: theorem(tile) };

/** Where Rattle is. The name of a commit comes after it. */
export const RATTLE = "https://github.com/anthropics/rattle/tree/";

export const Accepted = ({ question, answer, theorem }: Proof) => (
  <dl>
    <dt>The kernel, a small proved program, {answer === "yes" ? "said yes to" : "answered"}</dt>
    <dd><code>{answer === "yes" ? question : `${question} = ${answer}`}</code></dd>
    <dt>AnTT, the proof checker, accepted the theorem</dt>
    <dd><code>{theorem}</code></dd>
    <dt>AnTT, and Rattle, which compiled the kernel, come from the commit</dt>
    <dd><code><a href={RATTLE + origin.rattle}>{origin.rattle}</a></code></dd>
  </dl>
);

/** Why the map has no proof for a tile */
export const undecided = (tile: Tile): string => `The kernel couldn’t confirm a fate for all universes with ${rangesOf(tile)}. `
  + "Nearly always, that is because the border between the two fates runs through these.";

/** What stands behind the badge of a verdict */
export function FateExplained({ tile }: { readonly tile: Tile }) {
  const proof = proofOf(tile);
  if (!proof) return <p>{undecided(tile)}</p>;
  return (
    <>
      <p>The proof covers all universes in this tile at once, so each one with {rangesOf(tile)}. These are fractions of the
        critical density.</p>
      {tile.fate === "expands_forever"
        ? <p>“Forever” means: whatever size you name, there is a time when the universe has it. And at every time from today on,
            it has a size.</p>
        : <p>“Turns back” means: within a limited time, the universe comes to a largest size. There it is like a ball at the top
            of its flight: the growth has stopped, and it is pulled back.{" "}
            <Doc page="docs/claims.md#after-the-turnaround-the-big-crunch">Another theorem</Doc> says what comes after that for
            every universe in this tile: it ends in a Big Crunch. That means that it gets as small as you like, within a limited
            time.</p>}
      <Accepted {...proof} />
      <p>An ordinary program found the last numbers of the question, {tile.hint.join(", ")}. They are a hint that the claim
        doesn’t contain, so a wrong one can’t make it false. <Doc page="docs/claims.md">Each word of the claim, with
        examples</Doc></p>
    </>
  );
}

export const fateTitle = (tile: Tile): string =>
  tile.fate === "undecided" ? "The map has no proof for this one" : `Every universe in this tile ${WORDS[tile.fate]}`;
