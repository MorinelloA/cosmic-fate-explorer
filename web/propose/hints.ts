/**
 * Looks for hints with which the kernel can see the fate of a box of universes. A bad hint costs an answer and nothing else,
 * so this code isn't trusted, and it may round as it likes.
 *
 * It uses only basic arithmetic and square roots, which every machine rounds alike. So the results can be repeated exactly.
 */
import { acceleration, curvature, slowestSize, type Universe } from "../src/model/universe.ts";

/** A box of universes, in whole numbers of 1/`unit`. The upper end of Λ isn't part of it. */
export interface Box {
  readonly unit: number;
  readonly radiation: readonly [number, number];
  readonly matter: readonly [number, number];
  readonly lambda: readonly [number, number];
}

/** How many binary digits of a size to try after the point. Few of them make a hint that is easy to read. */
const DIGITS = [0, 1, 2, 3, 5, 8, 12, 15];
const U16 = 2 ** 16;
const U32 = 2 ** 32;

const roundedDown = (x: number, digits: number): number => Math.floor(x * 2 ** digits) / 2 ** digits;

/** The size at which the growth stops slowing down and begins to speed up. Λ has to be above zero. */
function balancedSize(universe: Universe): number {
  let [low, high] = [0, 1];
  while (acceleration(universe, high) < 0) high *= 2;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (acceleration(universe, middle) < 0) low = middle;
    else high = middle;
  }
  return low;
}

/** Hints `[c, e, d]` for `expands_forever`, the simplest first. */
export function foreverHints({ unit, radiation, matter, lambda }: Box): number[][] {
  // The universe in the box that is closest to turning back
  const universe = { radiation: radiation[1] / unit, matter: matter[1] / unit, lambda: lambda[0] / unit };
  if (universe.lambda < 0) return [];
  const hints = [[0, 0, 1]];
  // If it speeds up already, or if space is open or flat, the kernel needs no hint. With no Λ, there is no better one.
  if (acceleration(universe, 1) >= 0 || curvature(universe) >= 0 || universe.lambda === 0) return hints;
  const size = balancedSize(universe);
  for (const digits of DIGITS) {
    const c = roundedDown(size, digits);
    if (c === 0) continue;
    const e = roundedDown(universe.radiation / (universe.lambda * c * c), digits);
    let d = 1;
    while (!Number.isInteger(c * d) || !Number.isInteger(e * d * d)) d *= 2;
    if (c * d < U16 && d < U16 && e * d * d < U32) hints.push([c * d, e * d * d, d]);
  }
  return different(hints);
}

/** Hints `[p, q]` for `turns_back`, the simplest first. */
export function backHints({ unit, radiation, matter, lambda }: Box): number[][] {
  if (lambda[1] <= 0 && radiation[1] + matter[1] <= unit) return [[1, 1]];
  // The universe in the box whose expansion would speed up again at the smallest size
  const universe = { radiation: radiation[1] / unit, matter: matter[1] / unit, lambda: lambda[1] / unit };
  const slowest = slowestSize(universe);
  if (slowest === Infinity) return lambda[1] < 0 ? Array.from({ length: 15 }, (_, n) => [2 ** (n + 1), 1]) : [];
  const hints = DIGITS.flatMap((digits) => [3, 6, 10, 16].map((n) => {
    const size = roundedDown(slowest * (1 - 2 ** -n), digits);
    let q = 1;
    while (!Number.isInteger(size * q)) q *= 2;
    return [size * q, q];
  }));
  return different(hints.filter(([p = 0]) => p > 0 && p < U16));
}

const different = (hints: number[][]): number[][] =>
  hints.filter((hint, i) => i === hints.findIndex((other) => other.join() === hint.join()));
