import { ask } from "./kernel.ts";

/** The most that the kernel takes. More strips bring the two bounds closer together. */
const STRIPS = 65_535;

/** Densities as decimals, such as "0.3153", because those are exact. */
export interface Preset {
  readonly name: string;
  readonly radiation: string;
  readonly matter: string;
  readonly lambda: string;
}

/** An age between `low` and `high` billionths of a Hubble time, and the question that the kernel answered with them. */
export interface Age {
  readonly name: string;
  readonly question: string;
  readonly low: number;
  readonly high: number;
}

/** Decimals as whole numbers of 1/`unit`, with the smallest power of ten that does for all of them */
export function wholeNumbers(decimals: readonly string[]): { unit: number; numbers: number[] } {
  const parts = decimals.map((decimal) => /^(-?\d+)(?:\.(\d+))?$/.exec(decimal));
  const places = Math.max(...parts.map((part) => part?.[2]?.length ?? 0));
  const numbers = parts.map((part, i) => {
    if (!part) throw new Error(`This isn't a decimal number: ${decimals[i]}`);
    return Number(part[1] + (part[2] ?? "").padEnd(places, "0"));
  });
  return { unit: 10 ** places, numbers };
}

export function findAges(kernel: readonly string[], presets: readonly Preset[]): Age[] {
  const questions = presets.map(({ radiation, matter, lambda }) => {
    const { unit, numbers } = wholeNumbers([radiation, matter, lambda]);
    return ["age", unit, ...numbers, STRIPS].join(" ");
  });
  const answers = ask(kernel, questions);
  return presets.map(({ name }, i) => {
    const [low = NaN, high = NaN] = (answers[i] ?? "").split(" ").map(Number);
    if (!(low <= high)) throw new Error(`The kernel has no age for ${name}: ${answers[i]}`);
    return { name, question: questions[i] ?? "", low, high };
  });
}
