import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from "react";
import { type Choice, decimal, type Quantity, RANGES, rest, same, toLink, toUniverse, wholeNumber, written } from "./model/choice.ts";
import { frameOf, short, within } from "./model/frame.ts";
import { history } from "./model/history.ts";
import { conditionsAt, nearestMoment, PER_HUBBLE_TIME, stepAt, stepsOf } from "./model/moment.ts";
import { map, presets, type Tile, tiles, verdictOn } from "./model/results.ts";
import { Age, presetOf } from "./ui/Age.tsx";
import { Claim } from "./ui/Badge.tsx";
import { Charts, ChartTable, unitOf } from "./ui/Chart.tsx";
import { Doc, REPOSITORY } from "./ui/Doc.tsx";
import { FateExplained, fateTitle, Ranges } from "./ui/Fate.tsx";
import { FateMap, nearest, STEP } from "./ui/FateMap.tsx";
import { useBounds, useChoice } from "./ui/hooks.ts";
import { Moment, Temperature } from "./ui/Moment.tsx";
import { Verdict, WORDS } from "./ui/Verdict.tsx";
import { NoTurnaround, RateAndFate, Turnaround, Why } from "./ui/Why.tsx";

const [planck] = presets;
if (!planck) throw new Error("data/presets.json is empty");
const BASELINE = planck.choice;
/** Its curve, until it is a billion times as large as today. No other curve on the page gets that high. */
const PLANCK = history(toUniverse(BASELINE), -1.5, 25);

/** Universes that nobody has measured. Each shows something else. */
const EXAMPLES = [
  ["No dark energy", "0.3", "0"],
  ["Six times the matter", "2", "0"],
  ["Dark energy that pulls", "0.3", "-0.5"],
  ["No Big Bang", "0.3", "2"],
  ["On the border", "1", "0"],
].map(([name = "", matter = "", lambda = ""]) => ({
  name,
  choice: { ...BASELINE, matter: wholeNumber("matter", matter) ?? 0, lambda: wholeNumber("lambda", lambda) ?? 0 },
}));

/** A density, not rounded: the proof is about exactly this number. */
const density = (quantity: Quantity, choice: Choice): string => written(quantity, choice).replace("-", "−");

/** Who this is about. The verdict goes on with the sentence. */
function subject(choice: Choice): ReactNode {
  const preset = presetOf(choice);
  if (preset === planck) return "A model of our universe, with the numbers from the satellite Planck,";
  if (preset) return "A model of our universe, with numbers from Planck’s data and the positions of galaxies,";
  return <>A universe with {density("matter", choice)} matter and {density("lambda", choice)} dark energy</>;
}

const decided = tiles.filter((tile) => tile.fate !== "undecided");
const area = ({ matter, lambda }: Pick<typeof map, "matter" | "lambda">) => (matter[1] - matter[0]) * (lambda[1] - lambda[0]);
const undecidedShare = 1 - decided.reduce((sum, tile) => sum + area(tile), 0) / area(map);

export function App() {
  const { choice, moment, invalid, choose, travel, visit } = useChoice(BASELINE);
  const bounds = useBounds();
  const universe = useMemo(() => toUniverse(choice), [choice]);
  const { tile, agrees } = useMemo(() => verdictOn(choice, universe), [choice, universe]);
  const frame = useMemo(() => frameOf(universe, tile.fate !== "undecided"), [universe, tile.fate]);
  const other = useMemo(() => ({ name: "Planck’s model", history: within(frame, PLANCK) }), [frame]);
  const hubbleConstant = decimal("hubble", choice);
  const preset = presetOf(choice);
  const steps = stepsOf(frame);
  const now = conditionsAt(universe, frame, nearestMoment(moment, steps));
  const undecided = tile.fate === "undecided";

  return (
    <>
      <header className="top">
        <strong>Cosmic Fate Explorer</strong>
        <nav aria-label="About this page">
          <a href="#proofs">What is proved here</a>
          <a href={REPOSITORY}>Source code</a>
        </nav>
      </header>
      <main>
        <section className="stage" aria-labelledby="question">
          <div className="outcome">
            <h1 id="question">How does a universe end?</h1>
            <p className="lead">Choose how much matter and dark energy it has. Nearly every answer comes with a proof.</p>
            {invalid && <p className="notice" role="alert">This link has a universe that isn’t on the map, or a time that can’t be right. So
              here is Planck’s model instead.</p>}
            <Claim kind={tile.fate === "undecided" ? "undecided" : "proved"} of="the verdict" title={fateTitle(tile)} className="answer"
              content={
                <>
                  <p className="subject">{subject(choice)}</p>
                  <Verdict fate={tile.fate} frame={frame} />
                </>
              }
              after={
                <span className="scope">
                  {tile.fate === "undecided"
                    ? "Its place on the map is on the border between the two fates, or right beside it."
                    : "for every universe in the highlighted tile of the map."}
                  {tile.fate === "turns_back" && " Each of them ends in a Big Crunch."}
                  {preset && " This is about a model. No measurement can prove that our own universe grows forever."}
                </span>
              }>
              <FateExplained tile={tile} />
            </Claim>
            {!agrees && <Disagreement />}
            <Claim kind="tested" of="the curves and the numbers that go with them" title="How the universe changes over time" className="over-time"
              content={
                <>
                  <p>The size of the universe over {unitOf(frame, hubbleConstant)}s of years, <span className="key grows">growing</span>
                    {frame.shrinks && <> and <span className="key shrinks">shrinking</span></>}. The letters above it stand on the same
                    axis: the wider a letter, the larger the universe at that time. Pick a moment on either curve, or with the slider
                    below them.</p>
                  <Charts frame={frame} hubbleConstant={hubbleConstant} other={preset === planck ? undefined : other} now={now?.time}
                    onVisit={(time) => visit(stepAt(time * PER_HUBBLE_TIME, steps))}>
                    <RateAndFate fate={tile.fate} />
                  </Charts>
                  {now && <Moment choice={choice} steps={steps} now={now} undecided={undecided} onVisit={visit} />}
                  <ChartTable frame={frame} hubbleConstant={hubbleConstant} />
                </>
              }>
              <p>Both curves follow from the same equation as the proofs, but this page only calculates them. “Size” means the
                distance between two galaxies, compared with today. It isn’t a diameter, since a universe may well be infinite.</p>
              <p>The other numbers follow from the size. At twice the size, matter has eight times as much room, so its density is an
                eighth. That of radiation is a sixteenth, since its waves are stretched too. Dark energy keeps its density.</p>
              <p>The expansion rate says how fast a distance of one megaparsec grows. That is 3.26 million light-years. Two galaxies can
                move apart faster and faster while this rate falls, because they are more and more megaparsecs apart.</p>
              <p>At the Big Bang and at the Big Crunch the rate has no limit. So its curve leaves the chart near them, and there an
                arrow takes the place of the marker. If a universe turns back only after a very long time, even today’s rate is above
                the chart. Otherwise nobody could see when the rate reaches 0.</p>
            </Claim>
            {now?.temperature !== undefined && <Temperature />}
          </div>

          <div>
            <Plane choice={choice} tile={tile} onChoose={choose} />
            <Starts choice={choice} onTravel={travel} />
            <CopyLink choice={choice} moment={moment} />
          </div>
        </section>

        <section className="facts" aria-label="More about this universe">
          <div>
            <h2>Why it {tile.fate === "undecided" ? "is so close" : WORDS[tile.fate]}</h2>
            <Claim kind="tested" of="the reason" title="Where these numbers come from"
              content={<Why universe={universe} frame={frame} fate={tile.fate} hubbleConstant={hubbleConstant} />}>
              <p>The fate itself is proved where the map has a tile. The sizes and times in this explanation aren’t.</p>
              {tile.fate === "turns_back" && <NoTurnaround choice={choice} bounds={bounds} />}
            </Claim>
            {tile.fate === "turns_back" && <Turnaround choice={choice} bounds={bounds} />}
          </div>
          <div>
            <h2>How old it is</h2>
            <Age choice={choice} frame={frame} bounds={bounds} />
            <Claim kind="assumption" of="the Hubble constant" title="How fast the universe grows today"
              content={
                <>
                  <Slider name="hubble" label="Hubble constant" unit="km/s per megaparsec" step={10} low={6000} high={8000}
                    choice={choice} onChoose={choose} />
                  <p>That is how fast the universe grows today. The fate doesn’t depend on it, only the time in years.</p>
                </>
              }>
              <p>Planck’s team derived 67.36 ± 0.54 from the background radiation. Distances to stars, supernovae and galaxies
                give 73.50 ± 0.81. In December 2026, nobody knows for certain why the two differ. The slider covers
                both. <Doc page="docs/science.md">Sources</Doc></p>
            </Claim>
          </div>
          <div id="proofs">
            <h2>What is proved here</h2>
            <Claim kind={tile.fate === "undecided" ? "undecided" : "proved"} of="the proof" title={fateTitle(tile)}
              content={tile.fate === "undecided"
                ? <p>The map has no proof of how this universe ends. With a little more or less dark energy, it has one again.</p>
                : <p>Not only that this one {WORDS[tile.fate]}, but <em>every</em> universe with <Ranges tile={tile} />. No
                    computer can try them all. But it can check a proof about all of them.</p>}>
              <FateExplained tile={tile} />
            </Claim>
            {preset
              ? <p>Nobody can prove that our own universe grows forever. If its dark energy ever sank below zero, even slightly, and
                  stayed there, the universe would turn back one day. No measurement can rule that out.</p>
              : <p>A proof is about the model. Whether a real universe follows it is another question, and one for telescopes.</p>}
          </div>
        </section>

        <section className="reading">
          <div>
            <h2>How to read the map</h2>
            <p>Every point is a universe. Further to the right it has more matter, and further up more dark energy. The unit is
              today’s critical density: with that much of everything together now, space is flat.</p>
            <p>Red universes grow forever, and blue ones turn back. The colours come from light. On its way through a growing
              universe it is stretched, and gets redder. In a shrinking one it is squeezed, and gets bluer.</p>
          </div>
          <div>
            <h2>Tiles and gaps</h2>
            <Claim kind="proved" of="the map" title="The tiles of the map"
              content={<>Each of the {decided.length.toLocaleString("en")} tiles is a theorem about all universes in it. Towards the
                border between the fates they get smaller and smaller. Right along it there is a gap, {short(100 * undecidedShare)}% of
                the map. There the map has no proof of either fate.</>}>
              <p>An ordinary program divided the map into tiles, and guessed a hint for each. Nobody has to trust it. The kernel, a small
                proved program, said yes to every tile. Then AnTT, the proof checker, confirmed each one again, as a theorem of its own.
                For each change, a check makes sure that the tiles and the gap cover the whole map.</p>
              <p>The proved ages, and the sizes at which universes turn back, have tiles of their own, which the map doesn’t show.</p>
            </Claim>
          </div>
          <div>
            <h2>See for yourself</h2>
            <ul>
              <li><Doc page="docs/claims.md">What the kernel claims</Doc>, word by word and with examples</li>
              <li><Doc page="TRUST.md">What you have to trust</Doc> all the same</li>
              <li><Doc page="docs/science.md">The equations</Doc>, where they come from, and what we compared</li>
              <li><Doc page="README.md">How to repeat everything</Doc> on your own computer</li>
            </ul>
          </div>
        </section>
      </main>
      <footer>
        <p>This is a demonstration of what can be proved about a model of the universe. If a result turns out to be wrong, it is
          withdrawn in public: <Doc page="RETRACTIONS.md">retractions</Doc>. The code is free, under the Apache License 2.0. The fonts and
          React have <a href="./licenses.txt">licences of their own</a>.</p>
      </footer>
      <Announcement choice={choice} text={`${WORDS[tile.fate]}.`} />
    </>
  );
}

/** The proof counts, even if this should ever happen. */
export const Disagreement = () =>
  <p className="notice" role="alert">The curves below show the other fate. They come from an ordinary calculation, and this one must be
    wrong: the verdict above is proved.</p>;

/** For people who hear the page: the verdict, once the sliders have come to rest */
function Announcement({ choice, text }: { readonly choice: Choice; readonly text: string }) {
  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    const wait = setTimeout(() => {
      setSpoken(`A universe with ${density("matter", choice)} matter and ${density("lambda", choice)} dark energy ${text}`);
    }, 700);
    return () => clearTimeout(wait);
  }, [choice, text]);
  return <p className="visually-hidden" role="status">{spoken}</p>;
}

interface Control {
  readonly choice: Choice;
  readonly onChoose: (choice: Choice) => void;
}

/** The map between its two sliders */
function Plane({ choice, tile, onChoose }: Control & { readonly tile: Tile }) {
  const preset = presetOf(choice);
  return (
    <Claim kind="assumption" of="the two densities" title="Where the numbers come from" className="plane"
      content={
        <>
          <Slider name="lambda" label="Dark energy (Λ)" choice={choice} onChoose={onChoose} upright marks={[-1, 0, 1, 2, 3]} />
          <FateMap choice={choice} tile={tile} measured={BASELINE} onChoose={(matter, lambda) => onChoose({ ...choice, matter, lambda })} />
          <Slider name="matter" label="Matter" choice={choice} onChoose={onChoose} marks={[0, 1, 2, 3]} />
        </>
      }>
      {preset
        ? <p>They were measured: {preset.source}. <a href={preset.link}>The paper</a></p>
        : <p>You chose them, or picked an example.</p>}
      <p>“Dark energy” here is a cosmological constant, Λ. That is the simplest kind: it stays the same while the universe grows. In
        December 2026, some measurements hint that the real one changes. <Doc page="docs/science.md">More about that</Doc></p>
      <p>Matter is the ordinary kind and the dark kind together. The density of the radiation is {density("radiation", choice)}. What
        is missing from 1, or is too much, is the curvature of space: {short(rest(choice)).replace("-", "−")} here.</p>
    </Claim>
  );
}

/** Universes to start from */
const Starts = ({ choice, onTravel }: { readonly choice: Choice; readonly onTravel: (choice: Choice) => void }) => (
  <section className="starts" aria-labelledby="starts">
    <h2 id="starts">Start from</h2>
    {[...presets, ...EXAMPLES].map(({ name, choice: start }) => (
      <button key={name} type="button" className="button" aria-pressed={same(start, choice, "hubble")} onClick={() => onTravel(start)}>
        {name}
      </button>
    ))}
  </section>
);

/** A link that leads back to this universe and this moment */
function CopyLink({ choice, moment }: { readonly choice: Choice; readonly moment: number }) {
  const [copied, setCopied] = useState("");
  const copy = async () => {
    const link = `${location.origin}${location.pathname}?${toLink(choice, moment)}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied("Copied");
    } catch {
      setCopied(link);
    }
    setTimeout(() => setCopied(""), 4000);
  };
  return (
    <p className="share">
      <button type="button" className="button" onClick={copy}>Copy a link to this universe</button> <span role="status">{copied}</span>
    </p>
  );
}

/** A slider with its name and its number. An upright one stands beside the map, with its thumb level with the marker. */
function Slider({ name, label, unit, upright = false, marks = [], step = STEP, low, high, choice, onChoose }: Control & {
  readonly name: "matter" | "lambda" | "hubble";
  readonly label: string;
  readonly unit?: string;
  readonly upright?: boolean;
  readonly marks?: readonly number[];
  readonly step?: number;
  readonly low?: number;
  readonly high?: number;
}) {
  const [from, to] = [low ?? RANGES[name][0], high ?? RANGES[name][1]];
  const shown = name === "hubble" ? decimal(name, choice).toFixed(2) : density(name, choice);
  const value = step === STEP ? nearest(choice[name], RANGES[name]) : Math.round(choice[name] / step) * step;
  return (
    <div className={`slider ${name}`}>
      <label htmlFor={name}>{label} <span aria-hidden="true">{shown}{unit && ` ${unit}`}</span></label>
      <div className="track">
        <input id={name} type="range" className={upright ? "upright" : ""} min={from} max={step === STEP ? nearest(to, RANGES[name]) : to}
          step={step} value={value} aria-valuetext={`${shown} ${unit ?? "of the critical density"}`}
          onChange={(event) => onChoose({ ...choice, [name]: Number(event.target.value) })} />
        {marks.map((mark) => (
          <span key={mark} aria-hidden="true" style={{ "--at": (mark - (marks[0] ?? 0)) / ((marks.at(-1) ?? 1) - (marks[0] ?? 0)) } as CSSProperties}>
            {String(mark).replace("-", "−")}
          </span>
        ))}
      </div>
    </div>
  );
}
