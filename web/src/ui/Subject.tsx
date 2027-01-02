/** Universes that have a name, and what the page calls the others */
import { type Choice, type Quantity, same, wholeNumber, written } from "../model/choice.ts";
import { presets } from "../model/results.ts";
import { presetOf } from "./Age.tsx";

const [planck] = presets;
if (!planck) throw new Error("data/presets.json is empty");
/** The universe that the page begins with, and the one to compare others with unless the visitor takes another */
export const BASELINE = planck.choice;

/** Universes that nobody has measured. Each shows something else. */
const EXAMPLES = [
  ["No dark energy", "0.3", "0"],
  ["A lot of matter", "2", "0"],
  ["Dark energy that pulls", "0.3", "-0.5"],
  ["No Big Bang", "0.3", "2"],
  ["On the border", "1", "0"],
].map(([name = "", matter = "", lambda = ""]) => ({
  name,
  choice: { ...BASELINE, matter: wholeNumber("matter", matter) ?? 0, lambda: wholeNumber("lambda", lambda) ?? 0 },
}));

export const NAMED: readonly { readonly name: string; readonly choice: Choice }[] = [...presets, ...EXAMPLES];

/** A name for a curve, by itself and in a sentence. Only a universe with exactly the same numbers has it. */
export function namesOf(choice: Choice): { name: string; called: string } {
  const name = same(choice, BASELINE) ? "Planck’s model" : NAMED.find((one) => same(one.choice, choice))?.name ?? "another universe";
  return { name, called: NAMED.some((one) => one.name === name) ? `“${name}”` : name };
}

/** A density, not rounded: the proof is about exactly this number. */
export const density = (quantity: Quantity, choice: Choice): string => written(quantity, choice).replace("-", "−");

/** What a density of 1 is, and how much that is in our universe. It depends on the Hubble constant, and two measurements of that differ. */
export const UNIT = "today’s critical density: with that much of everything together, space is flat";
export const ATOMS = "the weight of 5 or 6 hydrogen atoms per cubic metre";

/** Who a verdict is about. It goes on with the sentence. The fate doesn’t depend on the Hubble constant, but the years do. */
export function subject(choice: Choice): string {
  const preset = presetOf(choice);
  const all = preset && same(preset.choice, choice);
  if (preset === planck) {
    return `A model of our universe, with ${all ? "the numbers from the satellite Planck" : "Planck’s numbers except for the Hubble constant"},`;
  }
  if (preset) {
    return `A model of our universe, with numbers from Planck’s data and the positions of galaxies,${
      all ? "" : " except for the Hubble constant,"}`;
  }
  return `A universe with ${density("matter", choice)} matter and ${density("lambda", choice)} dark energy`;
}
