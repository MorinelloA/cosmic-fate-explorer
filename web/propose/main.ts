/**
 * Asks the kernel for everything that the page shows as proved, and writes it to the folder `data`.
 *
 *     node propose/main.ts KERNEL [OPTION ...]
 *
 * KERNEL and its options start the kernel's command-line program.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { drawAges, findAges } from "./ages.ts";
import { drawMap } from "./map.ts";
import { drawTurnarounds } from "./turnarounds.ts";

const file = (path: string) => new URL(`../../${path}`, import.meta.url);
const read = (path: string) => readFileSync(file(path), "utf8");

/** What each result rests on: the tier of the model, the prover, and the contracts of the kernel that somebody reviewed. */
const origin = {
  tier: "A",
  rattle: /RATTLE_COMMIT=(\w+)/.exec(read("toolchain/Dockerfile"))?.[1],
  contracts: createHash("sha256").update(read("kernel/reviewed/contracts.txt")).digest("hex"),
};

/** One line for each entry of the list `rows`, so that a change to one of them is a change to one line. */
function write(name: string, head: object, rows: string, entries: readonly object[]): void {
  const lines = Object.entries({ ...origin, ...head }).map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},\n`);
  const list = entries.map((entry) => `    ${JSON.stringify(entry)}`).join(",\n");
  writeFileSync(file(`data/${name}`), `{\n${lines.join("")}  ${JSON.stringify(rows)}: [\n${list}\n  ]\n}\n`);
}

const kernel = process.argv.slice(2);
if (kernel.length === 0) throw new Error("How do I start the kernel? node propose/main.ts KERNEL [OPTION ...]");

const { boxes, ...map } = drawMap(kernel);
write("map.json", map, "boxes", boxes);
const { presets } = JSON.parse(read("data/presets.json"));
const ages = findAges(kernel, presets);
write("ages.json", {}, "ages", ages);
const { tiles: ageTiles, ...ageMap } = drawAges(kernel);
write("age-map.json", ageMap, "tiles", ageTiles);
const { tiles: turnaroundTiles, ...turnaroundMap } = drawTurnarounds(kernel);
write("turnaround-map.json", turnaroundMap, "tiles", turnaroundTiles);

const whole = (map.matter[1] - map.matter[0]) * (map.lambda[1] - map.lambda[0]);
for (const fate of ["expands_forever", "turns_back", "undecided"]) {
  const those = boxes.filter((box) => box.fate === fate);
  const area = those.reduce((sum, { matter, lambda }) => sum + (matter[1] - matter[0]) * (lambda[1] - lambda[0]), 0);
  console.log(`${fate}: ${those.length} boxes, ${((100 * area) / whole).toFixed(4)}% of the map`);
}
for (const { name, low, high } of ages) console.log(`${name}: ${low} to ${high} billionths of a Hubble time`);
console.log(`${ageTiles.length} tiles with ages, and ${turnaroundTiles.length} with turnarounds`);
