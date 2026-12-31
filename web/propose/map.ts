import { ask } from "./kernel.ts";
import { backHints, type Box, foreverHints } from "./hints.ts";

/** How often a square of the first grid, one density wide, may be cut in four. */
const DEPTH = 8;
const UNIT = 10_000 * 2 ** DEPTH;
const RADIATION = [0, UNIT / 10_000] as const;
const MATTER = [0, 3 * UNIT] as const;
const LAMBDA = [-UNIT, 3 * UNIT] as const;

export interface MapBox {
  readonly matter: readonly [number, number];
  readonly lambda: readonly [number, number];
  /** The kernel's function that said yes, or neither of them */
  readonly fate: "expands_forever" | "turns_back" | "undecided";
  /** The hint with which it did */
  readonly hint?: readonly number[];
}

export interface FateMap {
  readonly unit: number;
  readonly radiation: readonly [number, number];
  readonly matter: readonly [number, number];
  readonly lambda: readonly [number, number];
  readonly boxes: readonly MapBox[];
}

/** The question about a box, as the kernel's command-line program reads it */
export const question = (fate: string, box: Box, hint: readonly number[]): string =>
  [fate, box.unit, ...box.radiation, ...box.matter, ...box.lambda, ...hint].join(" ");

/** Cuts the map in ever smaller boxes, until the kernel knows the fate of each or it has been cut `DEPTH` times. */
export function drawMap(kernel: readonly string[]): FateMap {
  const boxes: MapBox[] = [];
  let open: Pick<MapBox, "matter" | "lambda">[] = [];
  for (let m = MATTER[0]; m < MATTER[1]; m += UNIT) {
    for (let l = LAMBDA[0]; l < LAMBDA[1]; l += UNIT) open.push({ matter: [m, m + UNIT], lambda: [l, l + UNIT] });
  }
  for (let depth = 0; open.length > 0; depth++) {
    const tries = open.flatMap((place) => {
      const box = { unit: UNIT, radiation: RADIATION, ...place };
      return [
        ...foreverHints(box).map((hint) => ({ place, fate: "expands_forever" as const, hint, box })),
        ...backHints(box).map((hint) => ({ place, fate: "turns_back" as const, hint, box })),
      ];
    });
    const answers = ask(kernel, tries.map(({ fate, box, hint }) => question(fate, box, hint)));
    const settled = new Map<object, MapBox>();
    tries.forEach(({ place, fate, hint }, i) => {
      if (answers[i] === "yes" && !settled.has(place)) settled.set(place, { ...place, fate, hint });
    });
    boxes.push(...settled.values());
    const rest = open.filter((place) => !settled.has(place));
    if (depth === DEPTH) boxes.push(...rest.map((place) => ({ ...place, fate: "undecided" as const })));
    open = depth === DEPTH ? [] : rest.flatMap(quarters);
  }
  return {
    unit: UNIT,
    radiation: RADIATION,
    matter: MATTER,
    lambda: LAMBDA,
    boxes: boxes.sort((a, b) => a.matter[0] - b.matter[0] || a.lambda[0] - b.lambda[0]),
  };
}

function quarters({ matter: [m1, m2], lambda: [l1, l2] }: Pick<MapBox, "matter" | "lambda">) {
  const [m, l] = [(m1 + m2) / 2, (l1 + l2) / 2];
  return ([[m1, m], [m, m2]] as const).flatMap((matter) => ([[l1, l], [l, l2]] as const).map((lambda) => ({ matter, lambda })));
}
