/**
 * The universe that a visitor has chosen, and the link to it, to a moment in it, and to another one to compare it with.
 *
 * Its numbers are whole numbers, so that nothing is rounded where one of them is compared with the edge of a tile.
 */
import { PER_HUBBLE_TIME } from "./moment.ts";
import type { Universe } from "./universe.ts";

/** Densities count ten-millionths of the critical density, and the Hubble constant counts hundredths. */
const SCALES = { matter: 10_000_000, lambda: 10_000_000, radiation: 10_000_000, hubble: 100 } as const;

export type Quantity = keyof typeof SCALES;
export type Choice = Readonly<Record<Quantity, number>>;

/** The smallest and the largest number for each. The map ends just below Λ = 3. */
export const RANGES: Readonly<Record<Quantity, readonly [number, number]>> = {
  matter: [0, 30_000_000],
  lambda: [-10_000_000, 29_999_999],
  radiation: [0, 1000],
  hubble: [5000, 10_000],
};
const QUANTITIES = Object.keys(SCALES) as Quantity[];
/** The first and the last moment for a link, 10,000 Hubble times from today. No universe with a proved end lasts longer. */
const MOMENTS = [-10_000 * PER_HUBBLE_TIME, 10_000 * PER_HUBBLE_TIME] as const;

export const decimal = (quantity: Quantity, choice: Choice): number => choice[quantity] / SCALES[quantity];

export const toUniverse = (choice: Choice): Universe => ({
  radiation: decimal("radiation", choice),
  matter: decimal("matter", choice),
  lambda: decimal("lambda", choice),
});

/** The whole number behind a decimal like "-0.25", or nothing if it has too many places or lies outside of the range */
function read(text: string, scale: number, [low, high]: readonly [number, number]): number | undefined {
  if (!/^-?\d+(\.\d+)?$/.test(text)) return undefined;
  const number = Math.round(Number(text) * scale);
  const exact = (text.split(".")[1]?.length ?? 0) <= Math.log10(scale);
  // Adding 0 turns -0 into 0.
  return exact && number >= low && number <= high ? number + 0 : undefined;
}

export const wholeNumber = (quantity: Quantity, text: string): number | undefined => read(text, SCALES[quantity], RANGES[quantity]);

/** What the densities leave of 1, which is the curvature of space. Without rounding, so flat space has exactly 0 */
export const rest = ({ radiation, matter, lambda }: Choice): number => (SCALES.matter - radiation - matter - lambda) / SCALES.matter;

/** Written out, since a number like 0.0000001 would turn into 1e-7 */
const write = (number: number, scale: number): string => (number / scale).toFixed(Math.log10(scale)).replace(/\.?0+$/, "");

export const written = (quantity: Quantity, choice: Choice): string => write(choice[quantity], SCALES[quantity]);

/** In a link, this stands before the names of the numbers of the universe to compare with. */
const OTHER = "other-";

/**
 * What stands behind the question mark of a link. It has all four numbers, and the moment if it isn't today, and the numbers of the
 * universe to compare with if it isn't the one that the page begins with. So whoever opens it sees the same page.
 */
export function toLink(choice: Choice, moment: number, other?: Choice): string {
  const numbers = (one: Choice, before = "") => QUANTITIES.map((quantity) => [before + quantity, written(quantity, one)]);
  return new URLSearchParams([
    ...numbers(choice),
    ...(moment === 0 ? [] : [["moment", write(moment, PER_HUBBLE_TIME)]]),
    ...(other ? numbers(other, OTHER) : []),
  ]).toString();
}

/** What a link leads to. Without a moment that is today, and `other` is missing if the link has no universe to compare with. */
export interface Link {
  readonly choice: Choice;
  readonly moment: number;
  readonly other: Choice | undefined;
}

/** What a link leads to, or nothing if there is anything wrong with it */
export function fromLink(link: string): Link | undefined {
  const given = new URLSearchParams(link);
  const universe = (before = ""): Choice | undefined => {
    const numbers = QUANTITIES.map((quantity) => [quantity, wholeNumber(quantity, given.get(before + quantity) ?? "")] as const);
    return numbers.some(([, number]) => number === undefined) ? undefined : (Object.fromEntries(numbers) as Choice);
  };
  const [choice, other] = [universe(), universe(OTHER)];
  const moment = read(given.get("moment") ?? "0", PER_HUBBLE_TIME, MOMENTS);
  const broken = !other && QUANTITIES.some((quantity) => given.has(OTHER + quantity));
  return choice && moment !== undefined && !broken ? { choice, moment, other } : undefined;
}

/** The moment that is as many years from today in another universe. Its Hubble times aren't as long, if its Hubble constant differs. */
export const sameTime = (moment: number, from: Choice, to: Choice): number =>
  // Adding 0 turns -0 into 0.
  Math.min(MOMENTS[1], Math.max(MOMENTS[0], Math.round((moment * to.hubble) / from.hubble))) + 0;

export const same = (a: Choice, b: Choice, but?: Quantity): boolean =>
  QUANTITIES.every((quantity) => quantity === but || a[quantity] === b[quantity]);

/** A part of the way from one universe to another, for the marker on the map */
export const between = (from: Choice, to: Choice, part: number): Choice =>
  Object.fromEntries(QUANTITIES.map((q) => [q, Math.round(from[q] + (to[q] - from[q]) * part)])) as Choice;
