/** Cuts the map into tiles for each of which the kernel knows two bounds that are close together. */

/** A part of the map, in whole numbers. The upper end of Λ isn't part of it. */
export interface Place {
  readonly matter: readonly [number, number];
  readonly lambda: readonly [number, number];
}

/** What the kernel knows about a place, and how far apart its two bounds are at most, as a part of the lower one */
export interface Known<Bounds> {
  readonly bounds: Bounds;
  readonly gap: number;
}

export interface Search<Bounds> {
  /** The edges of all tiles are so far apart, or a multiple of it. */
  readonly step: number;
  /** A gap that is small enough */
  readonly close: number;
  /** Whether nothing can be known about a place, however it is cut */
  readonly hopeless: (place: Place) => boolean;
  /** What the kernel knows about each of these places */
  readonly ask: (places: readonly Place[]) => readonly (Known<Bounds> | undefined)[];
}

/** To know nothing is as bad as this gap. */
const NOTHING = 1000;

export function cutUp<Bounds extends object>(map: Place, { step, close, hopeless, ask }: Search<Bounds>): (Place & Bounds)[] {
  const tiles: (Place & Bounds)[] = [];
  let open = [map];
  while (open.length > 0) {
    const cuts = open.map((place) => halvings(place, step).map((halves) => halves.filter((half) => !hopeless(half))));
    const places = cuts.flat(2);
    const answers = ask(places);
    const known = new Map(places.map((place, i) => [place, answers[i]]));
    const cost = (halves: readonly Place[]) => halves.reduce((sum, half) => sum + Math.min(known.get(half)?.gap ?? NOTHING, NOTHING), 0);
    // Of two cuts that are equally good, this takes the first.
    const best = cuts.flatMap((both) => both.toSorted((one, other) => cost(one) - cost(other))[0] ?? []);
    open = best.filter((place) => {
      const answer = known.get(place);
      if (!answer || answer.gap > close) return true;
      tiles.push({ ...place, ...answer.bounds });
      return false;
    });
  }
  return tiles.sort((a, b) => a.matter[0] - b.matter[0] || a.lambda[0] - b.lambda[0]);
}

/** The ways to cut a place in two, the one across its longer side first */
function halvings({ matter, lambda }: Place, step: number): Place[][] {
  const middle = ([from, to]: readonly [number, number]) => from + step * Math.floor((to - from) / step / 2);
  const [m, l] = [middle(matter), middle(lambda)];
  const cuts = [
    { length: matter[1] - matter[0], halves: [{ matter: [matter[0], m], lambda }, { matter: [m, matter[1]], lambda }] as Place[] },
    { length: lambda[1] - lambda[0], halves: [{ matter, lambda: [lambda[0], l] }, { matter, lambda: [l, lambda[1]] }] as Place[] },
  ];
  return cuts.filter(({ length }) => length > step).toSorted((a, b) => b.length - a.length).map(({ halves }) => halves);
}
