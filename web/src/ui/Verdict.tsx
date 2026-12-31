import { useRef } from "react";
import type { Frame } from "../model/frame.ts";
import { sizeAt } from "../model/history.ts";
import { type Letter, setLine } from "../model/letters.ts";
import type { Tile } from "../model/results.ts";
import { useLetters, useSize } from "./hooks.ts";

export const WORDS: Readonly<Record<Tile["fate"], string>> = {
  expands_forever: "expands forever",
  turns_back: "turns back",
  undecided: "is too close to call",
};
const CHARACTERS = Object.values(WORDS).join("");

/** Whether a universe grows at some time, in Hubble times from today. If it doesn't, it shrinks. */
export const grows = ({ history }: Frame, time: number): boolean =>
  time >= (history.bounce?.time ?? -Infinity) && time <= (history.turnaround?.time ?? Infinity);

/** The verdict, as wide as the chart. Each letter stands above its time, and is wide where the universe is large. */
export function Verdict({ fate, frame }: { readonly fate: Tile["fate"]; readonly frame: Frame }) {
  const line = useRef<HTMLParagraphElement>(null);
  const { width } = useSize(line);
  const measured = useLetters(CHARACTERS);
  const words = WORDS[fate];
  const letters = [...words].map((letter) => measured?.get(letter)).filter((letter): letter is Letter => letter !== undefined);
  // Another font, in place of a missing one, may not get as narrow.
  const narrowest = letters.reduce((sum, letter) => sum + (letter[0] ?? 0), 0);
  const fontSize = Math.min(width / Math.max(8.4, narrowest), 112);
  const timeAt = (place: number) => frame.since + place * (frame.until - frame.since);
  const set = width > 0 && letters.length === words.length
    ? setLine(letters, width / fontSize, (place) => (sizeAt(frame.history, timeAt(place)) ?? 0) / frame.tallest)
    : undefined;

  return (
    <p ref={line} className="verdict" data-fate={fate} style={{ fontSize }}>
      <span className="visually-hidden">{words}</span>
      <span className={set ? "verdict-font letters" : "verdict-font"} aria-hidden="true">
        {set && [...words].map((letter, i) => (
          <span key={i} className={fate === "undecided" ? "" : grows(frame, timeAt(set.middles[i] ?? 0)) ? "grows" : "shrinks"}
            style={{ fontStretch: `${set.widths[i]?.toFixed(1)}%`, marginInlineEnd: i < words.length - 1 ? `${set.gap}em` : 0 }}>
            {letter}
          </span>
        ))}
      </span>
    </p>
  );
}
