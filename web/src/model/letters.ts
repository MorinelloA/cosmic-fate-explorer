/**
 * Sets the verdict on the time axis of the chart below it: the larger the universe at the time of a letter, the wider the letter.
 */
export const NARROWEST = 50;
export const WIDEST = 150;
/** A letter is measured at every tenth percent of the font's width axis. */
export const STEPS: readonly number[] = Array.from({ length: 11 }, (_, i) => NARROWEST + i * 10);
/** The space that a letter takes at each of STEPS, in units of the font size */
export type Letter = readonly number[];

export interface Line {
  /** For each letter its value on the font's width axis */
  readonly widths: readonly number[];
  /** For each letter the place of its middle, from 0 at the beginning of the line to 1 at its end */
  readonly middles: readonly number[];
  /** What is left between two letters, in units of the font size. It isn't 0 if the letters can't fill the line. */
  readonly gap: number;
}

function space(letter: Letter, width: number): number {
  const place = (width - NARROWEST) / 10;
  const step = Math.min(Math.floor(place), STEPS.length - 2);
  const [here = 0, next = 0] = letter.slice(step);
  return here + (next - here) * (place - step);
}

/** `length` is that of the line, in units of the font size. `sizeAt` gives the size of the universe, from 0 to 1, along the line. */
export function setLine(letters: readonly Letter[], length: number, sizeAt: (place: number) => number): Line {
  const all = (widths: readonly number[]) => letters.reduce((sum, letter, i) => sum + space(letter, widths[i] ?? 0), 0);
  let middles = letters.map((_, i) => (i + 0.5) / letters.length);
  let widths: number[] = [];
  // The width of a letter depends on its place, and the places depend on the widths. So this goes back and forth.
  for (let round = 0; round < 20; round++) {
    const sizes = middles.map(sizeAt);
    const from = (least: number) =>
      sizes.map((size) => Math.min(WIDEST, Math.max(NARROWEST, least + size * (WIDEST - NARROWEST))));
    let [low, high] = [2 * NARROWEST - WIDEST, WIDEST];
    for (let i = 0; i < 20; i++) {
      const middle = (low + high) / 2;
      if (all(from(middle)) > length) high = middle;
      else low = middle;
    }
    widths = from(low);
    const gap = (length - all(widths)) / (letters.length - 1);
    let end = -gap;
    const next = letters.map((letter, i) => {
      const own = space(letter, widths[i] ?? 0);
      end += gap + own;
      return (end - own / 2) / length;
    });
    middles = middles.map((middle, i) => (middle + (next[i] ?? 0)) / 2);
  }
  return { widths, middles, gap: (length - all(widths)) / (letters.length - 1) };
}
