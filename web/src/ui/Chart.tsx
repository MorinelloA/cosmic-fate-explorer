import { type MouseEvent, type PointerEvent, type ReactNode, useId, useMemo, useRef, useState } from "react";
import { type Frame, inBillionYears, multiple, perMegaparsec, short, ticks, years } from "../model/frame.ts";
import { type Curve, type Graph, type Point, ratesOf, sizesOf } from "../model/graph.ts";
import { type State, stateAt } from "../model/history.ts";
import { type Other, stateOf, type Story } from "../model/other.ts";
import { useSize } from "./hooks.ts";
import { grows } from "./Verdict.tsx";

/** The space above a chart, and below the one of the expansion rate */
const TOP = 10;
/** The space for the times, below the chart of the size */
const AXIS = 30;
/** The height of a label */
const LINE = 15;
/** The height of the name of the other curve, and how far it stays away from that */
const NAME = 13;
const GAP = 5;
/** The width of a tip, or a little more */
const TIP = 220;
/** The radius of the marker on a curve of the chosen universe, and on a grey one */
const RING = 10;
const DOT = 5;
/** The width of a label, or a little more. Digits are wider than letters. */
export const widthOf = (text: string): number => [...text].reduce((sum, letter) => sum + (/[\d+−×]/.test(letter) ? 8.3 : 6.3), 0);

/** A time from today, in words */
export function when(time: number, hubbleConstant: number): string {
  const billions = inBillionYears(Math.abs(time), hubbleConstant);
  return billions < 0.0005 ? "today" : time < 0 ? `${years(billions)} ago` : `in ${years(billions)}`;
}

/** An expansion rate in words. At the Big Bang and at the Big Crunch it has no limit. */
export const rateIn = ({ rate }: State, hubbleConstant: number): string =>
  Number.isFinite(rate) ? `${perMegaparsec(rate, hubbleConstant)} km/s per megaparsec` : "no limit";

/** A universe to compare the chosen one with, and its name, by itself and in a sentence */
export interface Compared extends Other {
  readonly name: string;
  readonly called: string;
}

interface Props {
  readonly frame: Frame;
  readonly hubbleConstant: number;
  /** The universe of the grey curves */
  readonly other?: Compared | undefined;
  /** The moment with the markers, in Hubble times from today */
  readonly now: number | undefined;
  /** Somebody clicked on this time. */
  readonly onVisit: (time: number) => void;
}

interface Mark {
  /** In Hubble times from today */
  readonly time: number;
  readonly text: string;
}

/** The numbers on the axis are so many years. */
export const unitOf = ({ since, until }: Frame, hubbleConstant: number) =>
  inBillionYears(until - since, hubbleConstant) > 5000 ? "trillion" : "billion";

/** Round times for the axis */
function marksOf(frame: Frame, hubbleConstant: number, count: number): Mark[] {
  const perHubbleTime = inBillionYears(1, hubbleConstant) / (unitOf(frame, hubbleConstant) === "trillion" ? 1000 : 1);
  return ticks(frame.since * perHubbleTime, frame.until * perHubbleTime, count).filter((mark) => mark !== 0)
    .map((mark) => ({ time: mark / perHubbleTime, text: `${mark > 0 ? "+" : "−"}${short(Math.abs(mark))}` }));
}

/** A part of the page for a chart, in pixels. The lowest `below` of them are for the times. */
interface Box {
  readonly width: number;
  readonly height: number;
  readonly below: number;
}

/** Where a time and a value are in a chart, in pixels */
const scaleOf = ({ since, until }: Frame, { from, to }: Graph, { width, height, below }: Box) => ({
  x: (time: number) => ((time - since) / (until - since)) * width,
  y: (value: number) => height - below - ((value - from) / (to - from)) * (height - below - TOP),
});

/** The highest and the lowest place of a curve between two others, in pixels. These may lie two pixels further apart. */
function spanOf({ points, at }: Curve, { since, until }: Frame, width: number, y: (value: number) => number) {
  // Before a universe begins, and after it is over, this is where its curve comes from, or where it goes to.
  const [first, last] = [points[0]?.time ?? 0, points.at(-1)?.time ?? 0];
  const count = Math.ceil(width / 2);
  const heights = Array.from({ length: count + 1 }, (_, i) =>
    y(at(Math.min(last, Math.max(first, since + (i / count) * (until - since)))) ?? 0));
  return (from: number, to: number): readonly [number, number] => {
    const between = heights.slice(Math.max(0, Math.floor((from / width) * count)), Math.ceil((to / width) * count) + 1);
    return [Math.min(...between), Math.max(...between)];
  };
}

/** A label in a chart, and where it is, in pixels */
interface Label {
  readonly text: string;
  readonly from: number;
  readonly to: number;
  readonly top: number;
}

/**
 * The horizontal lines with their labels. A label is on its line, as far left as no curve or other label is in its way. If that isn't
 * in the first third of the chart, it can be right below its line too, best where no marker on a curve covers it, or it is shorter.
 */
export function linesOf(frame: Frame, graph: Graph, box: Box) {
  const { width } = box;
  const { y } = scaleOf(frame, graph, box);
  // Each curve with the size of its marker
  const spans = ([[graph.curve, RING], [graph.other, DOT]] as const).flatMap(([curve, marker]) =>
    curve ? [{ span: spanOf(curve, frame, width, y), marker }] : []);
  const lines: (Label & { readonly value: number })[] = [];
  const isFree = (from: number, to: number, top: number, markers: boolean) => lines.every((line) =>
    from >= line.to || to <= line.from || Math.abs(top - line.top) >= LINE) && spans.every(({ span, marker }) => {
    const [[highest, lowest], room] = [span(from, to), markers ? marker : 0];
    return lowest + room < top || highest - room > top + LINE;
  });
  for (const { value, text, brief = text } of graph.levels.filter(({ value }) => y(value) > TOP + 12)) {
    const [above, below] = [y(value) - LINE - 2, y(value) + 2];
    const find = (text: string, tops: readonly number[], last: number, markers = false): Label | undefined => {
      const space = widthOf(text);
      for (let from = 0; from + space < last; from += 4) {
        const top = tops.find((place) => isFree(from - 9, from + space + 9, place, markers));
        if (top !== undefined) return { text, from, to: from + space, top };
      }
      return undefined;
    };
    const label = find(text, [above], width / 3) ?? find(text, [above, below], width, true) ?? find(text, [above, below], width)
      ?? find(brief, [above, below], width);
    lines.push({ value, ...(label ?? { text: brief, from: 0, to: widthOf(brief), top: above }) });
  }
  return lines;
}

/** Places on the visible part of a curve, a few pixels from one to the next. Where it leaves the chart, one is right on the edge. */
function dotsOf({ points }: Curve, { x, y }: ReturnType<typeof scaleOf>, base: number): [number, number][] {
  const dots: [number, number][] = [];
  const places = points.map(({ time, value }) => [x(time), y(value)] as const);
  places.forEach(([toX, toY], i) => {
    const [fromX, fromY] = places[i - 1] ?? [toX, toY];
    const partAt = (edge: number) => Math.min(1, Math.max(0, (edge - fromY) / (toY - fromY || 1e-9)));
    const [start, stop] = [Math.min(partAt(TOP), partAt(base)), Math.max(partAt(TOP), partAt(base))];
    if (start === stop) return;
    const count = Math.max(1, Math.ceil(((stop - start) * Math.hypot(toX - fromX, toY - fromY)) / 4));
    for (let step = 0; step <= count; step++) {
      const part = start + (step / count) * (stop - start);
      const [hereX, hereY] = [fromX + part * (toX - fromX), fromY + part * (toY - fromY)];
      const [lastX = NaN, lastY = NaN] = dots.at(-1) ?? [];
      const onEdge = (step === 0 && start > 0) || (step === count && stop < 1);
      if (onEdge || !(Math.hypot(hereX - lastX, hereY - lastY) < 3)) dots.push([hereX, hereY]);
    }
  });
  return dots;
}

/** How far a name there is from the nearest of these places, in pixels */
function distance(dots: readonly (readonly [number, number])[], left: number, top: number, wide: number): number {
  let nearest = Infinity;
  // This runs thousands of times while somebody moves a slider. That's why it is a plain loop.
  for (const [x, y] of dots) {
    const [across, down] = [Math.max(left - x, 0, x - left - wide), Math.max(top - y, 0, y - top - NAME)];
    nearest = Math.min(nearest, across * across + down * down);
  }
  return Math.sqrt(nearest);
}

/** The sides of a curve for its name: above, below, to the left and to the right. Where the curve is steep, only some have room. */
const SIDES = [[0, -1], [-1, -1], [1, -1], [0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0]] as const;

/**
 * Where the name of the other curve goes: right beside that, as far to the right as there is room. No curve, no line and no label may
 * be in its way, and it has to be nearer to its own curve. If there is no such place, the text above the chart has to be enough.
 */
export function nameBeside(name: string, frame: Frame, graph: Graph, box: Box, lines: ReturnType<typeof linesOf>) {
  const [width, base, wide] = [box.width, box.height - box.below, widthOf(name)];
  const scale = scaleOf(frame, graph, box);
  const [own, chosen] = [graph.other ? dotsOf(graph.other, scale, base) : [], dotsOf(graph.curve, scale, base)];
  // Both curves go through today's size, and there is a dot.
  const today = { from: scale.x(0) - 8, to: scale.x(0) + 8, top: scale.y(1) - 8 };
  // The distances are a little inexact, since they go to single dots. With two pixels of difference, that doesn't matter.
  let [place, most]: [{ left: number; top: number } | undefined, number] = [undefined, 2];
  // A tiny curve has no room right beside it, since that dot is there.
  for (const gap of [GAP, 3 * GAP]) for (const [x, y] of own.toReversed()) {
    for (const [across, down] of SIDES) {
      const [left, top] = [x - wide / 2 + across * (wide / 2 + gap), y - NAME / 2 + down * (NAME / 2 + gap)];
      if (left < 0 || left + wide > width || top < -8 || top + NAME + GAP > base) continue;
      if (lines.some(({ value }) => Math.abs(top + NAME / 2 - scale.y(value)) < NAME / 2 + 1)) continue;
      if ([...lines, today].some((label) => left < label.to + GAP && label.from < left + wide + GAP && Math.abs(top - label.top) < LINE)) continue;
      const near = distance(own, left, top, wide);
      if (near < GAP - 1) continue;
      // With ten pixels more to the chosen curve, nobody can mistake the one for the other.
      const room = Math.min(10, distance(chosen, left, top, wide) - near);
      if (room > most) [place, most] = [{ left, top }, room];
      if (most === 10) return place;
    }
  }
  return place;
}

/** Puts labels on a line, the most important ones first, and leaves out those that would touch another one */
export function axisLabels(frame: Frame, hubbleConstant: number, width: number): { text: string; from: number; to: number }[] {
  const { history, since, until } = frame;
  const labels: { text: string; from: number; to: number }[] = [];
  const put = (text: string, time: number, more = ""): boolean => {
    const place = ((time - since) / (until - since)) * width - widthOf(text) / 2;
    const from = Math.min(Math.max(0, place), more ? Infinity : width - widthOf(text));
    const to = from + widthOf(text + more);
    if (to > width || labels.some((other) => from < other.to + 10 && other.from < to + 10)) return false;
    labels.push({ text: text + more, from, to });
    return true;
  };
  put("today", 0);
  if (history.age !== undefined) put("Big Bang", since);
  if (history.end === until) put("Big Crunch", until);
  // The last mark with enough room names the unit, and none comes after it on its side of today. The text below names it too.
  const marks = marksOf(frame, hubbleConstant, Math.max(3, width / 130));
  const named = marks.findLast(({ time, text }) => put(text, time, ` ${unitOf(frame, hubbleConstant)} years`));
  for (const { time, text } of marks) if (!named || time < named.time || (named.time < 0 && time > 0)) put(text, time);
  return labels;
}

interface Pointed {
  readonly time: number;
  /** The chart with the pointer */
  readonly name: string;
}

/** Two charts with the same axis for the time, from the Big Bang to the end: the size, and the expansion rate */
export function Charts({ children, ...props }: Props & {
  /** What stands between the two */
  readonly children?: ReactNode;
}) {
  const { frame, hubbleConstant, other } = props;
  const [last, onPoint] = useState<Pointed>();
  // While the pointer rests, the universe can change to one that doesn't have that time.
  const pointed = last && last.time >= frame.since && last.time <= frame.until ? last : undefined;
  const sizes = useMemo(() => sizesOf(frame, other), [frame, other]);
  const rates = useMemo(() => ratesOf(frame, hubbleConstant, other), [frame, hubbleConstant, other]);
  return (
    <>
      <Chart {...props} name="size" graph={sizes} pointed={pointed} onPoint={onPoint} />
      {children}
      <Chart {...props} name="rate" graph={rates} pointed={pointed} onPoint={onPoint} />
    </>
  );
}

/** A chart in words, for people who can't see it */
function describe(chart: "size" | "rate", other: Compared | undefined): string {
  const more = other ? `, and a grey one of ${other.called}` : "";
  return chart === "size"
    ? `A curve of the size of this universe over time${more}. ${other ? "The tables below have their" : "The table below has its"} numbers.`
    : `A curve of its expansion rate at the same times${more}. ${other ? "The tables have their" : "The table has its"} numbers too.`;
}

/** One number over time. A marker shows the chosen moment, and a cross the one that somebody points at, unless they are off the chart. */
function Chart({ name, graph, frame, hubbleConstant, other, now, pointed, onPoint, onVisit }: Props & {
  readonly name: "size" | "rate";
  readonly graph: Graph;
  readonly pointed: Pointed | undefined;
  readonly onPoint: (pointed: Pointed | undefined) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(element);
  const clip = useId();
  const { history, since, until } = frame;
  const { curve, other: grey } = graph;
  const box = { width, height, below: name === "size" ? AXIS : TOP };
  const base = height - box.below;
  const { x, y } = scaleOf(frame, graph, box);
  const pathOf = (points: readonly Point[]): string => {
    let [path, lastX, lastY] = ["", NaN, NaN];
    points.forEach(({ time, value }, i) => {
      const [here, there] = [x(time), y(value)];
      // A universe near the border between the fates can have thousands of moments, more than there are pixels.
      if (i > 0 && i < points.length - 1 && Math.hypot(here - lastX, there - lastY) < 1) return;
      path += `${path ? "L" : "M"}${here.toFixed(1)} ${there.toFixed(1)}`;
      [lastX, lastY] = [here, there];
    });
    return path;
  };
  const area = (points: readonly Point[]) =>
    points.length > 1 ? `${pathOf(points)}V${y(0).toFixed(1)}H${x(points[0]?.time ?? 0).toFixed(1)}Z` : "";
  // The extreme moment, a bounce or a turnaround, belongs to both parts.
  const extreme = history.bounce ?? history.turnaround;
  const part = (growing: boolean) => curve.points.filter(({ time }) => time === extreme?.time || grows(frame, time) === growing);
  const parts = [{ name: "grows", points: part(true) }, { name: "shrinks", points: part(false) }];

  const label = name === "size" ? other?.name : undefined;
  const { lines, place } = useMemo(() => {
    const box = { width, height, below: name === "size" ? AXIS : TOP };
    const lines = linesOf(frame, graph, box);
    return { lines, place: label ? nameBeside(label, frame, graph, box, lines) : undefined };
  }, [frame, graph, width, height, name, label]);
  const placeOf = (time: number | undefined, { at } = curve) => {
    const value = time === undefined ? undefined : at(time);
    return time !== undefined && value !== undefined && value >= graph.from && value <= graph.to ? { cx: x(time), cy: y(value) } : undefined;
  };
  const [today, marker, point] = [placeOf(0), placeOf(now), placeOf(pointed?.time)];
  const beside = grey && placeOf(now, grey);
  // Near the Big Bang and the Big Crunch, the expansion rate is off the chart. An arrow shows the moment there, and to which side.
  // At the left are labels, so the one that points up stands above them and the chart. Below the chart is no room for the other one.
  const arrow = now === undefined || marker ? undefined
    : (curve.at(now) ?? 0) > graph.to ? `M${x(now) - 8} ${TOP - 1}l8-9 8 9` : `M${x(now) - 8} ${base - 10}l8 9 8-9`;

  const timeAt = ({ currentTarget, clientX }: MouseEvent<HTMLDivElement>): number => {
    const edge = currentTarget.getBoundingClientRect();
    return Math.min(until, Math.max(since, since + ((clientX - edge.left) / edge.width) * (until - since)));
  };
  const onMove = (event: PointerEvent<HTMLDivElement>) => onPoint({ time: timeAt(event), name });

  return (
    <div ref={element} className={`chart ${name}`} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => onPoint(undefined)}
      onClick={(event) => onVisit(timeAt(event))}>
      {width > 0 && (
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={describe(name, other)}>
          <clipPath id={clip}><rect y={TOP} width={width} height={base - TOP} /></clipPath>
          {lines.filter(({ value }) => value !== 0)
            .map(({ value }) => <line key={value} className="grid" x1="0" x2={width} y1={y(value)} y2={y(value)} />)}
          <g clipPath={`url(#${clip})`}>
            {parts.map(({ name, points }) => <path key={name} className={`wash ${name}`} d={area(points)} />)}
            {grey && <path className="other" d={pathOf(grey.points)} />}
            {parts.map(({ name, points }) => <path key={name} className={`curve ${name}`} d={pathOf(points)} />)}
          </g>
          <line className="axis" x1="0" x2={width} y1={y(0)} y2={y(0)} />
          {lines.map(({ value, text, from, top }) => <text key={value} x={from} y={top + 12}>{text}</text>)}
          {name === "size" && axisLabels(frame, hubbleConstant, width)
            .map(({ text, from }) => <text key={text} x={from} y={height - 8}>{text}</text>)}
          {beside && <circle className="beside" {...beside} r={DOT} />}
          {today && <circle className="today" {...today} r="5.5" />}
          {marker && <circle className="ring" {...marker} r={RING} />}
          {arrow && <path className="ring" d={arrow} />}
          {pointed && <line className="cross" x1={x(pointed.time)} x2={x(pointed.time)} y1={TOP} y2={base} />}
          {pointed && point && <circle className={`point ${grows(frame, pointed.time) ? "grows" : "shrinks"}`} {...point} r="5" />}
        </svg>
      )}
      {pointed?.name === name && (
        <div className="tip" style={{ left: `${Math.min(Math.max(x(pointed.time), TIP / 2), width - TIP / 2)}px` }}>
          <Tip frame={frame} time={pointed.time} hubbleConstant={hubbleConstant} other={other} chart={name} />
        </div>
      )}
      {place && width > 0 && <span className="other-name" style={place}>{label}</span>}
    </div>
  );
}

/** What the charts say about a time that somebody points at. The other universe has a line of its own, with the number of that chart. */
export function Tip({ frame, time, hubbleConstant, other, chart }: Pick<Props, "frame" | "hubbleConstant" | "other"> & {
  readonly time: number;
  readonly chart: "size" | "rate";
}) {
  const [state, its] = [stateAt(frame.history, time), other && stateOf(other, time)];
  if (!state) return null;
  return (
    <>
      <strong>{multiple(state.size)} × today’s size</strong>
      {Number.isFinite(state.rate) && <strong>{rateIn(state, hubbleConstant)}</strong>}
      <span>{when(time, hubbleConstant)}, {grows(frame, time) ? "growing" : "shrinking"}</span>
      {other && its && <span>Grey: {chart === "size" ? `${multiple(its.size)} ×` : rateIn(its, other.hubbleConstant)}</span>}
    </>
  );
}

/** A universe on the charts as numbers: at round times, and whenever something happens to it */
function StoryTable({ caption, story, its, frame, hubbleConstant }: Pick<Props, "frame" | "hubbleConstant"> & {
  readonly caption: string | undefined;
  readonly story: Story;
  /** The Hubble constant of this universe. The other one is there for the years. */
  readonly its: number;
}) {
  const { history: { age, bounce, turnaround, end }, until, pace } = story;
  const events = [
    { own: 0, event: "Today" },
    ...(age === undefined ? [] : [{ own: -age, event: "Big Bang" }]),
    ...(bounce ? [{ own: bounce.time, event: "Smallest size" }] : []),
    ...(turnaround ? [{ own: turnaround.time, event: "Largest size" }] : []),
    ...(end === until ? [{ own: until, event: "Big Crunch" }] : []),
  ];
  const rows = [
    ...marksOf(frame, hubbleConstant, 8).map(({ time }) => ({ time, event: "" })),
    ...events.map(({ own, event }) => ({ time: own / pace, event })),
  ].toSorted((a, b) => a.time - b.time).flatMap((row) => {
    // Some universes were smallest before the charts begin, or are largest after their end. And the other one can begin later, or end.
    const state = stateOf(story, row.time);
    return state ? [{ ...row, ...state }] : [];
  });
  return (
    <table>
      {caption && <caption>{caption}</caption>}
      <thead>
        <tr>
          <th scope="col">Time</th><th scope="col">Size, compared with today</th>
          <th scope="col">Expansion rate, in km/s per megaparsec</th><th scope="col">Event</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ time, event, size, rate }) => (
          <tr key={`${time} ${event}`}>
            <td>{when(time, hubbleConstant)}</td><td>{multiple(size)}</td>
            <td>{Number.isFinite(rate) ? perMegaparsec(rate, its) : "no limit"}</td><td>{event}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The same curves as numbers, for people who can’t see them, or who want to know exactly */
export const ChartTable = ({ frame, hubbleConstant, other }: Pick<Props, "frame" | "hubbleConstant" | "other">) => (
  <details>
    <summary>{other ? "All curves as tables" : "Both curves as a table"}</summary>
    <StoryTable caption={other && "This universe"} story={{ ...frame, pace: 1 }} its={hubbleConstant} frame={frame} hubbleConstant={hubbleConstant} />
    {other && (
      <StoryTable caption={`In grey: ${other.name}`} story={other} its={other.hubbleConstant} frame={frame} hubbleConstant={hubbleConstant} />
    )}
  </details>
);
