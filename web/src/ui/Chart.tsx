import { type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode, useId, useMemo, useRef, useState } from "react";
import { type Frame, inBillionYears, multiple, perMegaparsec, short, ticks, years } from "../model/frame.ts";
import { type Graph, type Other, type Point, ratesOf, sizesOf } from "../model/graph.ts";
import { stateAt } from "../model/history.ts";
import { useSize } from "./hooks.ts";
import { grows } from "./Verdict.tsx";

/** The space above a chart, and below the one of the expansion rate */
const TOP = 10;
/** The space for the times, below the chart of the size */
const AXIS = 30;
/** The height of a label */
const LINE = 15;
/** The width of a tip, or a little more */
const TIP = 220;
/** The width of a label, or a little more. Digits are wider than letters. */
const widthOf = (text: string): number => [...text].reduce((sum, letter) => sum + (/[\d+−×]/.test(letter) ? 8.3 : 6.3), 0);

/** A time from today, in words */
export function when(time: number, hubbleConstant: number): string {
  const billions = inBillionYears(Math.abs(time), hubbleConstant);
  return billions < 0.0005 ? "today" : time < 0 ? `${years(billions)} ago` : `in ${years(billions)}`;
}

interface Props {
  readonly frame: Frame;
  readonly hubbleConstant: number;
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

/** The horizontal lines with their labels. A label is on its line or right below, as far left as no curve or other label is in its way. */
export function linesOf(frame: Frame, graph: Graph, box: Box) {
  const { width } = box;
  const { y } = scaleOf(frame, graph, box);
  const curves = graph.other ? [graph.curve, graph.other] : [graph.curve];
  const lines: { value: number; text: string; from: number; to: number; top: number }[] = [];
  const isFree = (from: number, to: number, top: number) => lines.every((line) =>
    from >= line.to || to <= line.from || Math.abs(top - line.top) >= LINE) && curves.every(({ at }) => {
    const heights = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
      const place = Math.min(Math.max(0, from + (i / 8) * (to - from)), width);
      const time = frame.since + (place / width) * (frame.until - frame.since);
      // Before its Big Bang, a universe has no size, and the other one leaves the chart at the top.
      return y(at(time) ?? (time < 0 ? 0 : Infinity));
    });
    return Math.max(...heights) < top || Math.min(...heights) > top + LINE;
  });
  for (const { value, text } of graph.levels.filter(({ value }) => y(value) > TOP + 12)) {
    const space = widthOf(text);
    const [above, below] = [y(value) - LINE - 2, y(value) + 2];
    let [from, top]: [number, number | undefined] = [-4, undefined];
    while (top === undefined && from + 4 + space < width) {
      from += 4;
      top = [above, below].find((place) => isFree(from - 9, from + space + 9, place));
    }
    lines.push(top === undefined ? { value, text, from: 0, to: space, top: above } : { value, text, from, to: from + space, top });
  }
  return lines;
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
export function Charts({ other, children, ...props }: Props & {
  /** A universe to compare the size with */
  readonly other?: Other | undefined;
  /** What stands between the two */
  readonly children?: ReactNode;
}) {
  const { frame, hubbleConstant } = props;
  const [last, onPoint] = useState<Pointed>();
  // While the pointer rests, the universe can change to one that doesn't have that time.
  const pointed = last && last.time >= frame.since && last.time <= frame.until ? last : undefined;
  const sizes = useMemo(() => sizesOf(frame, other), [frame, other]);
  const rates = useMemo(() => ratesOf(frame, hubbleConstant), [frame, hubbleConstant]);
  return (
    <>
      <Chart {...props} name="size" graph={sizes} pointed={pointed} onPoint={onPoint} />
      {children}
      <Chart {...props} name="rate" graph={rates} pointed={pointed} onPoint={onPoint} />
    </>
  );
}

const DESCRIPTIONS = {
  size: "A curve of the size of this universe over time. The table below has its numbers.",
  rate: "A curve of its expansion rate at the same times. The table has its numbers too.",
} as const;

/** One curve over time. A marker shows the chosen moment, and a cross the one that somebody points at, unless they are off the chart. */
function Chart({ name, graph, frame, hubbleConstant, now, pointed, onPoint, onVisit }: Props & {
  readonly name: keyof typeof DESCRIPTIONS;
  readonly graph: Graph;
  readonly pointed: Pointed | undefined;
  readonly onPoint: (pointed: Pointed | undefined) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(element);
  const clip = useId();
  const { history, since, until } = frame;
  const { curve, other } = graph;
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

  const lines = linesOf(frame, graph, box);
  const placeOf = (time: number | undefined) => {
    const value = time === undefined ? undefined : curve.at(time);
    return time !== undefined && value !== undefined && value >= graph.from && value <= graph.to ? { cx: x(time), cy: y(value) } : undefined;
  };
  const [today, marker, point] = [placeOf(0), placeOf(now), placeOf(pointed?.time)];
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
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={DESCRIPTIONS[name]}>
          <clipPath id={clip}><rect y={TOP} width={width} height={base - TOP} /></clipPath>
          {lines.filter(({ value }) => value !== 0)
            .map(({ value }) => <line key={value} className="grid" x1="0" x2={width} y1={y(value)} y2={y(value)} />)}
          <g clipPath={`url(#${clip})`}>
            {parts.map(({ name, points }) => <path key={name} className={`wash ${name}`} d={area(points)} />)}
            {other && <path className="other" d={pathOf(other.points)} />}
            {parts.map(({ name, points }) => <path key={name} className={`curve ${name}`} d={pathOf(points)} />)}
          </g>
          <line className="axis" x1="0" x2={width} y1={y(0)} y2={y(0)} />
          {lines.map(({ value, text, from, top }) => <text key={value} x={from} y={top + 12}>{text}</text>)}
          {name === "size" && axisLabels(frame, hubbleConstant, width)
            .map(({ text, from }) => <text key={text} x={from} y={height - 8}>{text}</text>)}
          {today && <circle className="today" {...today} r="5.5" />}
          {marker && <circle className="ring" {...marker} r="10" />}
          {arrow && <path className="ring" d={arrow} />}
          {pointed && <line className="cross" x1={x(pointed.time)} x2={x(pointed.time)} y1={TOP} y2={base} />}
          {pointed && point && <circle className={`point ${grows(frame, pointed.time) ? "grows" : "shrinks"}`} {...point} r="5" />}
        </svg>
      )}
      {pointed?.name === name && (
        <div className="tip" style={{ left: `${Math.min(Math.max(x(pointed.time), TIP / 2), width - TIP / 2)}px` }}>
          <Tip frame={frame} time={pointed.time} hubbleConstant={hubbleConstant} />
        </div>
      )}
      {other && width > 0 && <span className="other-name" style={nameBeside(other, graph, frame, { x, y }, width)}>{other.name}</span>}
    </div>
  );
}

/** What the charts say about a time that somebody points at */
export function Tip({ frame, time, hubbleConstant }: Pick<Props, "frame" | "hubbleConstant"> & { readonly time: number }) {
  const state = stateAt(frame.history, time);
  if (!state) return null;
  const { size, rate } = state;
  return (
    <>
      <strong>{multiple(size)} × today’s size</strong>
      {Number.isFinite(rate) && <strong>{perMegaparsec(rate, hubbleConstant)} km/s per megaparsec</strong>}
      <span>{when(time, hubbleConstant)}, {grows(frame, time) ? "growing" : "shrinking"}</span>
    </>
  );
}

/** Where the name of the other curve goes: to where that one leaves the chart, and not onto either of the two */
function nameBeside({ at, leaves }: NonNullable<Graph["other"]>, { curve, to }: Graph, { since, until }: Frame,
  { x, y }: ReturnType<typeof scaleOf>, width: number): CSSProperties {
  if (leaves !== undefined && x(leaves) < width - 50) return { left: Math.max(45, x(leaves)), top: -8, translate: "-50%" };
  const last = Math.min(at(until) ?? Infinity, to);
  if (last >= (curve.at(until) ?? 0)) return { right: 0, top: y(last) - 22 };
  return { right: 0, top: y(at(until - (100 / width) * (until - since)) ?? 0) + 8 };
}

/** The same curves as numbers, for people who can’t see them, or who want to know exactly */
export function ChartTable({ frame, hubbleConstant }: Pick<Props, "frame" | "hubbleConstant">) {
  const { history, since, until } = frame;
  const { age, bounce, turnaround, end } = history;
  const rows = [
    ...marksOf(frame, hubbleConstant, 8).map(({ time }) => ({ time, name: "" })),
    { time: 0, name: "Today" },
    ...(age === undefined ? [] : [{ time: since, name: "Big Bang" }]),
    ...(bounce ? [{ time: bounce.time, name: "Smallest size" }] : []),
    ...(turnaround ? [{ time: turnaround.time, name: "Largest size" }] : []),
    ...(end === until ? [{ time: until, name: "Big Crunch" }] : []),
  ].toSorted((a, b) => a.time - b.time).flatMap((row) => {
    // Some universes were smallest before the charts begin, or are largest after their end.
    const state = row.time >= since && row.time <= until ? stateAt(history, row.time) : undefined;
    return state ? [{ ...row, ...state }] : [];
  });
  return (
    <details>
      <summary>Both curves as a table</summary>
      <table>
        <thead>
          <tr>
            <th scope="col">Time</th><th scope="col">Size, compared with today</th>
            <th scope="col">Expansion rate, in km/s per megaparsec</th><th scope="col">Event</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ time, name, size, rate }) => (
            <tr key={`${time} ${name}`}>
              <td>{when(time, hubbleConstant)}</td><td>{multiple(size)}</td>
              <td>{Number.isFinite(rate) ? perMegaparsec(rate, hubbleConstant) : "no limit"}</td><td>{name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
