/**
 * What the page says about a universe, as plain text to keep or to send: each result with its label, what stands behind the proofs,
 * and the commands that repeat all of it. The numbers come from the functions that the page uses itself.
 */
import type { Bounds } from "../model/bounds.ts";
import { type Choice, decimal, same } from "../model/choice.ts";
import type { Frame } from "../model/frame.ts";
import type { Conditions } from "../model/moment.ts";
import type { Other } from "../model/other.ts";
import { origin, type Verdict } from "../model/results.ts";
import { ageOf, hubbleTime, noAge, presetOf, provedAge } from "./Age.tsx";
import { LOOKS, type Provenance, TIER_A } from "./Badge.tsx";
import { when } from "./Chart.tsx";
import { lifeOf, thenOf } from "./Compare.tsx";
import { addressOf, COMMIT, REPOSITORY } from "./Doc.tsx";
import { type Proof, proofOf, RATTLE, rangesOf, undecided } from "./Fate.tsx";
import { LIGHT, numbersOf, storyOf } from "./Moment.tsx";
import { ATOMS, density, namesOf, subject, UNIT } from "./Subject.tsx";
import { WORDS } from "./Verdict.tsx";
import { provedTurnaround, stopOf } from "./Why.tsx";

/** What the page shows right now */
export interface Shown {
  readonly choice: Choice;
  readonly verdict: Verdict;
  readonly frame: Frame;
  readonly bounds: Bounds | undefined;
  /** The chosen moment */
  readonly now: Conditions | undefined;
  /** The universe of the grey curves, unless it is the chosen one itself */
  readonly beside: { readonly choice: Choice; readonly verdict: Verdict; readonly other: Other } | undefined;
  /** What stands behind the question mark of the link */
  readonly link: string;
}

/** A result with its label. If it is proved, its proof comes with it, and what that is about. */
interface Line {
  readonly kind: Provenance;
  readonly words: string;
  readonly behind?: { readonly about: string; readonly proof: Proof };
}
const proved = (words: string, about: string, proof: Proof): Line => ({ kind: "proved", words, behind: { about, proof } });
const tested = (words: string): Line => ({ kind: "tested", words });
const assumed = (words: string): Line => ({ kind: "assumption", words });

/** The four numbers that a universe begins with, and where they come from. The radiation isn’t in the table of Planck’s team. */
function numbersFrom(choice: Choice, unit: string): Line[] {
  const [preset, chosen] = [presetOf(choice), "chosen, not measured."];
  return [
    assumed(`Today it has ${density("matter", choice)} matter, ${density("lambda", choice)} dark energy and ${
      density("radiation", choice)} radiation. The unit is ${unit}. ${preset
      ? "The radiation is the background light and three kinds of neutrinos. Matter and dark energy were measured: "
        + `${preset.source}. ${preset.link}`
      : `They were ${chosen}`}`),
    assumed(`Its Hubble constant is ${decimal("hubble", choice).toFixed(2)} km/s per megaparsec. That is its expansion rate today. It was ${
      preset && same(preset.choice, choice) ? "measured too, and is from the same paper." : chosen}`),
  ];
}

function fateOf(which: string, choice: Choice, { tile }: Verdict): Line {
  const [verdict, proof] = [`${subject(choice)} ${WORDS[tile.fate]}.`, proofOf(tile)];
  if (!proof) return { kind: "undecided", words: `${verdict} ${undecided(tile)}` };
  const end = tile.fate === "turns_back"
    ? " Each of them stops growing one day, and ends in a Big Crunch: within a limited time, it gets as small as you like." : "";
  return proved(`${verdict} So does every universe with ${rangesOf(tile)}.${end}`, `The fate of ${which} universe:`, proof);
}

function agesOf({ choice, frame: { history }, bounds }: Shown): Line[] {
  const [hubbleConstant, preset, age] = [decimal("hubble", choice), presetOf(choice), provedAge(choice, bounds)];
  const long = hubbleTime(hubbleConstant, "this Hubble constant");
  if (age) {
    const about = age.all ? `Its age. Every universe with ${age.all.ranges} is at least ${age.all.least} Hubble times old, and at most ${
      age.all.most}. The page puts the densities of this universe into these two sums, and rounds outwards. That step is tested, not `
      + "proved. The answer has the sums in millionths:" : "Its age, in billionths of a Hubble time:";
    return [
      proved(`It is ${age.hubbleTimes.join(" to ")} Hubble times old.`, about, age),
      tested(`${long} So this universe is ${age.billionYears.join(" to ")} billion years old.`),
      ...(preset && same(preset.choice, choice) ? [assumed(`Planck’s team gives ${preset.publishedAge} billion years. The ± stands for `
        + "the errors of the measurement. The bounds above only show how exactly we calculate.")] : []),
    ];
  }
  if (history.age === undefined) return [tested(noAge(history))];
  const [inYears, inHubbleTimes] = ageOf(history.age, hubbleConstant);
  return [tested(`It is ${inYears} old, or ${inHubbleTimes}. ${long}`)];
}

/** When a universe turns back and ends, if it is proved that it does */
function endOf({ choice, verdict: { tile }, frame: { history }, bounds }: Shown): Line[] {
  if (tile.fate !== "turns_back") return [];
  const [hubbleConstant, size] = [decimal("hubble", choice), provedTurnaround(choice, bounds)];
  const [stop, end] = [stopOf(history, hubbleConstant), history.end];
  return [
    ...(size ? [proved(`It turns back at ${size.from} to ${size.to} times today’s size.`,
      `The size at which it turns back, in thousandths of today’s. This is about every universe with ${size.ranges}. `
        + "The question ends with the two sizes, and they are in the theorem too:", size.proof)] : []),
    ...(stop && end !== undefined ? [tested(`${stop} The Big Crunch comes ${when(end, hubbleConstant)}.`)] : []),
  ];
}

const DENSITIES = ["Matter", "Radiation", "Dark energy"];

/** The chosen moment. Today has the numbers of the sliders once more. */
function momentOf({ choice, verdict: { tile }, now }: Shown): Line[] {
  if (!now || now.time === 0) return [];
  const seen = { choice, now, undecided: tile.fate === "undecided" };
  return [
    tested(storyOf(seen)),
    ...numbersOf(seen).map(([name, value]) => tested(`${name}: ${value}${DENSITIES.includes(name) ? " of today’s critical density" : ""}`)),
    ...(now.temperature === undefined ? [] : [assumed(LIGHT)]),
  ];
}

/** The universe to compare with, at the same moment */
function besideOf({ choice, now, beside }: Shown): Line[] {
  if (!beside) return [];
  const undecided = beside.verdict.tile.fate === "undecided";
  const seen = { other: beside.other, time: now?.time ?? 0, hubbleConstant: decimal("hubble", choice), undecided };
  const then = thenOf(seen);
  return [
    ...numbersFrom(beside.choice, "its own critical density today"),
    fateOf("the other", beside.choice, beside.verdict),
    tested(lifeOf(seen)),
    ...(seen.time === 0 ? [] : then.numbers ? then.numbers.map(([name, value]) => tested(`${name} at the same moment: ${value}`))
      : [tested(then.missing)]),
    ...(then.end ? [tested(then.end)] : []),
  ];
}

/** For each kind of theorem, the published file with its numbers, and the line of the first entry in there */
const DATA = { box: ["map", 10], age: ["ages", 6], tile: ["age-map", 11], turn: ["turnaround-map", 10] } as const;

/** Where the numbers of a theorem stand. Its name has its kind and the number of its entry, counted from 0, as in box_867. */
function sourceOf({ proof: { theorem } }: { readonly proof: Proof }): string {
  const [kind, number] = theorem.split(/[_ ]/, 2) as [keyof typeof DATA, string];
  const [file, first] = DATA[kind];
  return `${kind}_${number} in line ${first + Number(number)} of data/${file}.json`;
}

const code = (...lines: readonly string[]): string => lines.map((line) => `    ${line}`).join("\n");
const list = (lines: readonly string[]): string => lines.map((line) => `- ${line}`).join("\n");
const results = (lines: readonly Line[]): string => list(lines.map(({ kind, words }) => `[${LOOKS[kind].word}, Tier A] ${words}`));

/** The whole text. `page` is the address of the page. A build without a commit has the name of the newest one, `main`. */
export function textOf(shown: Shown, page: string, commit: string = COMMIT): string {
  const { choice, verdict, now, bounds, beside, link } = shown;
  const at = (path: string) => addressOf(path, commit);
  const here = [...numbersFrom(choice, UNIT),
    fateOf("this", choice, verdict), ...agesOf(shown), ...endOf(shown)];
  const [then, other] = [momentOf(shown), besideOf(shown)];
  const all = [...here, ...then, ...other];
  const proofs = all.flatMap(({ behind }) => behind ?? []);
  const wrong = "The numbers with “Tested” show the other fate. They come from an ordinary calculation, and this one must be wrong: the "
    + "verdict is proved.";

  const parts = [
    "# A result from Cosmic Fate Explorer",
    `The page: ${page}?${link}`,
    commit === "main" ? `Its version is unknown, since this page was built without one. The newest is at ${REPOSITORY}`
      : `Its version: ${REPOSITORY}/tree/${commit}`,
    `Before you rely on this result, see whether it has been withdrawn since: ${addressOf("RETRACTIONS.md", "main")}`,
    `All of this is about a model of the universe. Whether the real one follows it is another question, and one for telescopes. ${
      presetOf(choice) ? "No measurement can prove that our own universe grows forever."
        : "If it does, it has about 0.32 matter and 0.68 dark energy, by the measurements of the satellite Planck."}`,

    "## This universe",
    results(here),
    !verdict.agrees && wrong,
    !bounds && "The file with the proved bounds for ages and turnarounds hadn’t arrived yet. So there may be more proofs than here.",
    ...(now && then.length > 0 ? [`## This universe ${when(now.time, decimal("hubble", choice))}`, results(then)] : []),
    ...(beside ? [`## Compared with ${namesOf(beside.choice).called}`, results(other), !beside.verdict.agrees && wrong] : []),

    ...(proofs.length > 0 ? [
      "## What stands behind “Proved”",
      "A small program, the kernel, answered these questions. Then AnTT, the proof checker, accepted each answer as a theorem of its own, "
        + "without the kernel.",
      "A question begins with its unit: if that is 10000, then 3000 stands for 0.3. After it come radiation, matter and dark energy, "
        + `each as ${proofs.some(({ proof }) => proof.question.startsWith("age ")) ? "one number or as " : ""}the two ends of a range. Of `
        + "dark energy, the upper end doesn’t belong to the range. A question about a fate then has a hint, and one about ages the "
        + "number of strips in which the kernel adds up the time. Neither is in the theorem, so a wrong one can’t make it false. In a "
        + "theorem, pos 5 is 5, and negsuc 5 is −6. The numbers of each stand in the published data: "
        + `${[...new Set(proofs.map(sourceOf))].join(", ")}. Each word, with examples: ${at("docs/claims.md")}`,
      ...proofs.flatMap(({ about, proof: { question, answer, theorem } }) => [about, code(`${question} = ${answer}`, theorem)]),
      [verdict, beside?.verdict].some((one) => one?.tile.fate === "turns_back") && "Every universe that turns back ends in a Big Crunch, "
        + "if neither its radiation nor its matter is below 0. That is a theorem of its own, ends_in_a_crunch in "
        + `kernel/lemmas/Crunch.antt: ${at("docs/claims.md#after-the-turnaround-the-big-crunch")}`,
      `AnTT, and Rattle, which compiled the kernel, come from ${RATTLE}${origin.rattle}`,
    ] : []),

    "## What the words mean",
    list([
      ...(Object.keys(LOOKS) as Provenance[]).filter((one) => all.some(({ kind }) => kind === one)).map((kind) =>
        `${LOOKS[kind].meaning}${kind === "proved" ? " AnTT is new, and nobody outside of its project has audited it. It has known faults, "
          + "and some of them can let a false statement through. What we do about those, and what else you have to trust, such as the "
          + `definitions behind the words of a theorem: ${at("TRUST.md")}` : ""}`),
      `${TIER_A} The equations and their sources: ${at("docs/science.md")}`,
      "“Critical density” is what makes space flat, so that the angles of every triangle add up to 180 degrees, as at school. It depends "
        + `on how fast a universe grows. In ours, it is ${ATOMS}. There are two numbers, since two measurements of that speed differ.`,
      "“Dark energy” is a cosmological constant here. It stays the same while the universe grows.",
      "“Size” is the distance between two galaxies, compared with today. It isn’t a diameter, since a universe may well be infinite.",
    ]),

    "## How to repeat it",
    "You need Git, Docker and a processor from Intel or AMD (x86-64). The commands are the same in PowerShell and in a shell on Linux. "
      + "This gets the files:",
    code(`git clone ${REPOSITORY}`, "cd cosmic-fate-explorer", `git checkout ${commit}`),
    ...(proofs.length > 0 ? [
      "With this, AnTT checks every published theorem again, so those above too. It takes a few minutes, after a download of 0.9 GB. "
        + "tools/guard/data.py writes out the theorems with a number in their names, from the files in data/. The check also tries "
        + "planted fakes, and has to catch each of them. At the end, it says “All as it should be.”:",
      code("docker run --rm --network none --volume \"${PWD}:/repo:ro\" \"$(cat toolchain/IMAGE)\" python3 tools/guard proofs"),
    ] : []),
    "This builds the kernel and the page. It takes about a quarter of an hour, at least 16 GB of memory and 20 GB of space:",
    code(`docker build --tag cosmic-fate --build-arg COMMIT=${commit} .`),
    ...(proofs.length > 0 ? [
      "Now you can put the same questions to the kernel. It answers what stands behind the “=” above:",
      // They are asked inside of the container. Windows PowerShell can put an invisible mark in front of what it hands over.
      code(...new Set(proofs.map(({ proof }) => `docker run --rm cosmic-fate sh -c "echo ${proof.question} | cosmic-fate"`))),
    ] : []),
    `And this shows the page on your own computer, until you press Ctrl+C. It is at http://localhost:8080/?${link}`,
    code("docker run --rm --init --publish 127.0.0.1:8080:8080 cosmic-fate"),
  ];
  return `${parts.filter((part) => part !== false).join("\n\n")}\n`;
}
