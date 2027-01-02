import type { ReactNode } from "react";
import { type Bounds, tileWith } from "../model/bounds.ts";
import type { Choice } from "../model/choice.ts";
import { type Frame, multiple, short } from "../model/frame.ts";
import { type History, timeOf } from "../model/history.ts";
import type { Tile } from "../model/results.ts";
import { acceleration, takeover, type Universe } from "../model/universe.ts";
import { Claim } from "./Badge.tsx";
import { when } from "./Chart.tsx";
import { Doc } from "./Doc.tsx";
import { Accepted, asked, placed, type Proof, rangesOf } from "./Fate.tsx";

/** When a universe is largest, and how large it is then. Without a turnaround there is nothing to say. */
export const stopOf = ({ turnaround }: History, hubbleConstant: number): string | undefined => turnaround
  && `The growth stops ${when(turnaround.time, hubbleConstant)}, at ${multiple(turnaround.size)} times today’s size.`;

/** The reason for a fate in words. The numbers come from the page's own calculation. */
export function Why({ universe, frame: { history }, fate, hubbleConstant }: {
  readonly universe: Universe;
  readonly frame: Frame;
  readonly fate: Tile["fate"];
  readonly hubbleConstant: number;
}): ReactNode {
  const { radiation, matter, lambda } = universe;
  const { bounce } = history;
  const stop = history.turnaround && ` ${stopOf(history, hubbleConstant)}`;
  if (radiation + matter === 0 && !bounce) {
    return lambda < 0
      ? <p>There is nothing in this universe but dark energy below zero, and that pulls.{stop} It ends in a Big Crunch too, but
          there is nothing in it that could get dense.</p>
      : <p>There is nothing in this universe that could slow the growth down{lambda > 0 && ", and dark energy speeds it up"}.</p>;
  }
  const thing = matter > 0 ? "matter" : "radiation";
  const Thing = matter > 0 ? "Matter" : "Radiation";
  if (fate === "undecided") {
    return <p>Here the pull of {thing} is almost exactly as strong as it must be to stop the growth, so the smallest difference
      decides. The curves show what an ordinary calculation gives. This close to the border, they may be wrong.</p>;
  }
  if (fate === "turns_back") {
    return lambda < 0
      ? <p>Dark energy below zero pulls, as {thing} does. But {thing} thins out while the universe grows, and dark energy
          doesn’t. So in the end the pull wins.{stop}</p>
      : <p>There is so much matter that its pull stops the growth{lambda > 0 && " before dark energy can take over"}.{stop}</p>;
  }
  if (lambda === 0) {
    return <p>{Thing} slows the growth down. But it thins out on the way, and there is too little of it to ever stop it.</p>;
  }
  if (bounce) {
    return <p>Dark energy is so strong here that it has always pushed. First it stopped the universe from
      shrinking, {when(bounce.time, hubbleConstant)}, and it has driven the growth ever since.</p>;
  }
  const size = takeover(universe);
  const time = timeOf(history, size);
  return acceleration(universe, 1) > 0
    ? <p>{Thing} thins out while the universe grows, and dark energy doesn’t.
        {time !== undefined && <> So {when(time, hubbleConstant)} the push of dark energy became stronger than the pull
        of {thing}, and the growth has been speeding up since then.</>} Nothing in this model can stop the growth any more.</p>
    : <p>{Thing} still slows the growth down. But it thins out, and dark energy doesn’t. So the push of dark energy becomes the
        stronger one{time !== undefined && <> {when(time, hubbleConstant)}</>}, at {short(size)} times today’s size. From then on the
        growth speeds up.</p>;
}

/** What the curve of the expansion rate has to do with the proof, and which part of that is only calculated */
export const RateAndFate = ({ fate }: { readonly fate: Tile["fate"] }) => (
  <p>And this is its expansion rate at the same times, in km/s per megaparsec. If that reaches 0 after today, the universe turns
    back, and if not, it grows forever.
    {fate === "turns_back" && " Here it does, and that follows from the proof. When it does is only calculated."}
    {fate === "expands_forever" && " Here it never does, and that follows from the proof, also for the time after this chart."}
    {fate === "undecided" && " Here the map has no proof of either."}</p>
);

type TurnaroundTile = NonNullable<ReturnType<typeof tileWith<Bounds["turnarounds"]["tiles"][number]>>>;

/** The claim about the turnarounds in a tile as AnTT reads it */
export const turnTheorem = ({ turnarounds }: Bounds, tile: TurnaroundTile): string =>
  `turn_${tile.number} : Everywhere (TurnsBetween ${tile.low} ${tile.high}) ${placed(turnarounds, tile)}`;

/** Why there are no proved bounds for the size at which a universe turns back, where there are none */
export function NoTurnaround({ choice, bounds }: { readonly choice: Choice; readonly bounds: Bounds | undefined }) {
  if (bounds && tileWith(bounds.turnarounds, choice)) return null;
  return (
    <p>For nearly every universe on the map that turns back, the kernel has proved bounds for the size at which it does. {bounds
      ? <>There are none for this one. Either universes right next to it turn back at quite different sizes, or it gets more than
          65 times as large as today.</>
      : <>But the file with them hasn’t arrived here.</>}</p>
  );
}

/** What the kernel has proved about the size at which a universe turns back, if anything: two bounds, in multiples of today's size */
export function provedTurnaround(choice: Choice, bounds: Bounds | undefined) {
  const tile = bounds && tileWith(bounds.turnarounds, choice);
  if (!tile) return undefined;
  const proof: Proof = {
    question: asked("turns_between", bounds.turnarounds, tile, [tile.low, tile.high]), answer: "yes", theorem: turnTheorem(bounds, tile),
  };
  return { from: (tile.low / 1000).toFixed(3), to: (tile.high / 1000).toFixed(3), ranges: rangesOf(tile, bounds.turnarounds), proof };
}

/** Two proved bounds for the size at which a universe turns back, if the kernel has some */
export function Turnaround({ choice, bounds }: { readonly choice: Choice; readonly bounds: Bounds | undefined }) {
  const proved = provedTurnaround(choice, bounds);
  if (!proved) return null;
  const { from, to, ranges, proof } = proved;
  return (
    <Claim kind="proved" of="the size at which it turns back" title={`It turns back at ${from} to ${to} times today’s size`}
      content={<>It turns back at <strong>{from} to {to}</strong> times today’s size.</>}>
      <p>The proof covers every universe with {ranges}. All of them turn back, and each does so at {from} to {to} times today’s
        size.</p>
      <Accepted {...proof} />
      <p>The last two numbers of the question are the sizes, in thousandths of today’s. <Doc page="docs/claims.md">Each word of the
        claim, with examples</Doc></p>
    </Claim>
  );
}
