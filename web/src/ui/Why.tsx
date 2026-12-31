import type { ReactNode } from "react";
import { type Frame, short } from "../model/frame.ts";
import { timeOf } from "../model/history.ts";
import type { Tile } from "../model/results.ts";
import { acceleration, takeover, type Universe } from "../model/universe.ts";
import { when } from "./Chart.tsx";

/** The reason for a fate in words. The numbers come from the page's own calculation. */
export function Why({ universe, frame: { history }, fate, hubbleConstant }: {
  readonly universe: Universe;
  readonly frame: Frame;
  readonly fate: Tile["fate"];
  readonly hubbleConstant: number;
}): ReactNode {
  const { radiation, matter, lambda } = universe;
  const { turnaround, bounce } = history;
  const stop = turnaround && <> The growth stops {when(turnaround.time, hubbleConstant)}, at {short(turnaround.size)} times
    today’s size.</>;
  if (radiation + matter === 0 && !bounce) {
    return lambda < 0
      ? <p>There is nothing in this universe but dark energy below zero, and that pulls.{stop}</p>
      : <p>There is nothing in this universe that could slow the growth down{lambda > 0 && ", and dark energy speeds it up"}.</p>;
  }
  const thing = matter > 0 ? "matter" : "radiation";
  const Thing = matter > 0 ? "Matter" : "Radiation";
  if (fate === "undecided") {
    return <p>Here the pull of {thing} is almost exactly as strong as it must be to stop the growth, so the smallest difference
      decides. The curve shows what an ordinary calculation gives. This close to the border, it may be wrong.</p>;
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
        {time !== undefined && <> So it took over {when(time, hubbleConstant)}, and the growth has been speeding up since
        then.</>} Nothing in this model can stop it any more.</p>
    : <p>{Thing} still slows the growth down. But it thins out, and dark energy doesn’t. So that takes
        over{time !== undefined && <> {when(time, hubbleConstant)}</>}, at {short(size)} times today’s size, and from then on the
        growth speeds up.</p>;
}
