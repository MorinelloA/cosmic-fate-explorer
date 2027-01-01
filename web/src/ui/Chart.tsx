import { type CSSProperties, type MouseEvent, type PointerEvent, useId, useRef, useState } from "react";
import { type Frame, inBillionYears, multiple, short, ticks, years } from "../model/frame.ts";
import { type History, type Moment, sizeAt, timeOf } from "../model/history.ts";
import { useSize } from "./hooks.ts";
import { grows } from "./Verdict.tsx";

const TOP = 10;
const AXIS = 30;
/** The height of a label */
const LINE = 15;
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
  /** Another universe to compare with, one that always grows, and its name */
  readonly other?: { readonly history: History; readonly name: string } | undefined;
  /** The moment with the marker */
  readonly now: Moment | undefined;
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

/** The size at the top of a chart */
const topOf = (frame: Frame) => 1.02 * frame.tallest;

/** Where a time and a size are in a chart, in pixels */
const scaleOf = (frame: Frame, width: number, height: number) => ({
  x: (time: number) => ((time - frame.since) / (frame.until - frame.since)) * width,
  y: (size: number) => height - AXIS - (size / topOf(frame)) * (height - AXIS - TOP),
});

/** The horizontal lines with their labels. A label is on its line or right below, and as far left as no curve runs through it. */
export function linesOf(frame: Frame, other: History | undefined, width: number, height: number) {
  const { y } = scaleOf(frame, width, height);
  const curves = other ? [frame.history, other] : [frame.history];
  const isFree = (from: number, to: number, top: number) => curves.every((curve) => {
    const heights = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
      const place = Math.min(Math.max(0, from + (i / 8) * (to - from)), width);
      const time = frame.since + (place / width) * (frame.until - frame.since);
      // Before its Big Bang, a universe has no size, and the other one leaves the chart at the top.
      return y(sizeAt(curve, time) ?? (time < 0 ? 0 : Infinity));
    });
    return Math.max(...heights) < top || Math.min(...heights) > top + LINE;
  });
  return ticks(0, frame.tallest, 3).filter((size) => size > 0 && y(size) > TOP + 12).map((size) => {
    const text = size === 1 ? "today’s size" : `${short(size)} ×`;
    const space = widthOf(text);
    const [above, below] = [y(size) - LINE - 2, y(size) + 2];
    for (let from = 0; from + space < width; from += 4) {
      const top = [above, below].find((place) => isFree(from - 9, from + space + 9, place));
      if (top !== undefined) return { size, text, from, top };
    }
    return { size, text, from: 0, top: above };
  });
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

/** Size against time, from the Big Bang to the end */
export function Chart({ frame, hubbleConstant, other, now, onVisit }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(box);
  const [pointed, setPointed] = useState<number>();
  const clip = useId();
  const { history, since, until } = frame;
  const base = height - AXIS;
  const { x, y } = scaleOf(frame, width, height);
  const curve = (moments: readonly Moment[]): string => {
    let [path, lastX, lastY] = ["", NaN, NaN];
    moments.forEach(({ time, size }, i) => {
      const [here, there] = [x(time), y(size)];
      // A universe near the border between the fates can have thousands of moments, more than there are pixels.
      if (i > 0 && i < moments.length - 1 && Math.hypot(here - lastX, there - lastY) < 1) return;
      path += `${path ? "L" : "M"}${here.toFixed(1)} ${there.toFixed(1)}`;
      [lastX, lastY] = [here, there];
    });
    return path;
  };
  const area = (moments: readonly Moment[]) =>
    moments.length > 1 ? `${curve(moments)}V${base}H${x(moments[0]?.time ?? 0).toFixed(1)}Z` : "";
  // The extreme moment, a bounce or a turnaround, belongs to both parts.
  const extreme = history.bounce ?? history.turnaround;
  const part = (growing: boolean) => history.moments.filter(({ time }) => time === extreme?.time || grows(frame, time) === growing);
  const parts = [{ name: "grows", moments: part(true) }, { name: "shrinks", moments: part(false) }];

  const lines = linesOf(frame, other?.history, width, height);

  const timeAt = ({ currentTarget, clientX }: MouseEvent<HTMLDivElement>): number => {
    const edge = currentTarget.getBoundingClientRect();
    return since + ((clientX - edge.left) / edge.width) * (until - since);
  };
  const point = (event: PointerEvent<HTMLDivElement>) => setPointed(timeAt(event));
  const size = pointed === undefined ? undefined : sizeAt(history, pointed);

  return (
    <div ref={box} className="chart" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setPointed(undefined)}
      onClick={(event) => onVisit(timeAt(event))}>
      {width > 0 && (
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="A curve of the size of this universe over time. The table below has its numbers.">
          <clipPath id={clip}><rect y={TOP} width={width} height={base - TOP} /></clipPath>
          {lines.map(({ size }) => <line key={size} className="grid" x1="0" x2={width} y1={y(size)} y2={y(size)} />)}
          <g clipPath={`url(#${clip})`}>
            {parts.map(({ name, moments }) => <path key={name} className={`wash ${name}`} d={area(moments)} />)}
            {other && <path className="other" d={curve(other.history.moments)} />}
            {parts.map(({ name, moments }) => <path key={name} className={`curve ${name}`} d={curve(moments)} />)}
          </g>
          <line className="axis" x1="0" x2={width} y1={base} y2={base} />
          <g data-axis="">
            {lines.map(({ size, text, from, top }) => <text key={size} x={from} y={top + 12}>{text}</text>)}
            {axisLabels(frame, hubbleConstant, width).map(({ text, from }) => <text key={text} x={from} y={height - 8}>{text}</text>)}
          </g>
          <circle className="today" cx={x(0)} cy={y(1)} r="5.5" />
          {now && <circle className="ring" cx={x(now.time)} cy={y(now.size)} r="10" />}
          {pointed !== undefined && size !== undefined && (
            <>
              <line className="cross" x1={x(pointed)} x2={x(pointed)} y1={TOP} y2={base} />
              <circle className={`point ${grows(frame, pointed) ? "grows" : "shrinks"}`} cx={x(pointed)} cy={y(size)} r="5" />
            </>
          )}
        </svg>
      )}
      {pointed !== undefined && size !== undefined && (
        <div className="tip" style={{ left: `${Math.min(Math.max(x(pointed), 85), width - 85)}px` }}>
          <Tip frame={frame} time={pointed} hubbleConstant={hubbleConstant} />
        </div>
      )}
      {other && width > 0 && <span className="other-name" style={nameBeside(other.history, frame, x, y, width)}>{other.name}</span>}
    </div>
  );
}

/** What the chart says about a time that somebody points at */
export const Tip = ({ frame, time, hubbleConstant }: Pick<Props, "frame" | "hubbleConstant"> & { readonly time: number }) => (
  <>
    <strong>{multiple(sizeAt(frame.history, time) ?? 0)} × today’s size</strong>
    <span>{when(time, hubbleConstant)}, {grows(frame, time) ? "growing" : "shrinking"}</span>
  </>
);

/** Where the name of the other curve goes: to where that one leaves the chart, and not onto either of the two */
function nameBeside(other: History, frame: Frame, x: (time: number) => number, y: (size: number) => number, width: number): CSSProperties {
  const exit = timeOf(other, topOf(frame));
  if (exit !== undefined && x(exit) < width - 50) return { left: Math.max(45, x(exit)), top: -8, translate: "-50%" };
  const last = Math.min(sizeAt(other, frame.until) ?? Infinity, topOf(frame));
  if (last >= (sizeAt(frame.history, frame.until) ?? 0)) return { right: 0, top: y(last) - 22 };
  return { right: 0, top: y(sizeAt(other, frame.until - (100 / width) * (frame.until - frame.since)) ?? 0) + 8 };
}

/** The same curve as numbers, for people who can’t see it, or who want to know exactly */
export function ChartTable({ frame, hubbleConstant }: Pick<Props, "frame" | "hubbleConstant">) {
  const { history, since, until } = frame;
  const { age, bounce, turnaround, end } = history;
  const rows: { time: number; name: string; size?: number }[] = [
    ...marksOf(frame, hubbleConstant, 8).map(({ time }) => ({ time, name: "" })),
    { time: 0, name: "Today" },
    ...(age === undefined ? [] : [{ time: since, name: "Big Bang" }]),
    ...(bounce ? [{ time: bounce.time, name: "Smallest size" }] : []),
    ...(turnaround && turnaround.time < until ? [{ time: turnaround.time, name: "Largest size", size: turnaround.size }] : []),
    ...(end === until ? [{ time: until, name: "Big Crunch" }] : []),
  ].toSorted((a, b) => a.time - b.time);
  return (
    <details>
      <summary>The curve as a table</summary>
      <table>
        <thead><tr><th scope="col">Time</th><th scope="col">Size, compared with today</th><th scope="col">Event</th></tr></thead>
        <tbody>
          {rows.map(({ time, name, size = sizeAt(history, time) ?? 0 }) => (
            <tr key={`${time} ${name}`}><td>{when(time, hubbleConstant)}</td><td>{multiple(size)}</td><td>{name}</td></tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
