import type { CSSProperties, PointerEvent } from "react";
import type { Choice } from "../model/choice.ts";
import { decimal, RANGES } from "../model/choice.ts";
import { map, type Tile, tiles } from "../model/results.ts";

/** The sliders and the map move in steps of 0.005. */
export const STEP = 50_000;
export const nearest = (number: number, [low, high]: readonly [number, number]): number =>
  Math.min(Math.floor(high / STEP) * STEP, Math.max(low, Math.round(number / STEP) * STEP));

const outline = ({ matter: [left, right], lambda: [bottom, top] }: Pick<Tile, "matter" | "lambda">): string =>
  `M${left} ${-top}H${right}V${-bottom}H${left}Z`;
const all = (fate: Tile["fate"]): string => tiles.filter((tile) => tile.fate === fate).map(outline).join("");
const SHAPES = [{ name: "forever", shape: all("expands_forever") }, { name: "back", shape: all("turns_back") }];

const share = (number: number, [low, high]: readonly [number, number]): number => (number - low) / (high - low);
/** A place on the map, as styles. Densities count ten-millionths, and the edges of the map 1/unit. */
const place = (matter: number, lambda: number): CSSProperties => ({
  left: `${100 * share(matter * map.unit, map.matter)}%`,
  bottom: `${100 * share(lambda * map.unit, map.lambda)}%`,
});

interface Props {
  readonly choice: Choice;
  readonly tile: Tile;
  /** The universe to compare with. A thin cross marks it. */
  readonly other: Choice;
  readonly onChoose: (matter: number, lambda: number) => void;
}

/** Each tile is a theorem about all universes in it. Where no fate is proved, there is no tile. The sliders do the same as a drag. */
export function FateMap({ choice, tile, other, onChoose }: Props) {
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons === 0) return;
    const edge = event.currentTarget.getBoundingClientRect();
    const [across, up] = [(event.clientX - edge.left) / edge.width, (edge.bottom - event.clientY) / edge.height];
    const at = (part: number, [low, high]: readonly [number, number]) => ((low + part * (high - low)) / map.unit) * 1e7;
    onChoose(nearest(at(across, map.matter), RANGES.matter), nearest(at(up, map.lambda), RANGES.lambda));
  };
  return (
    <div className="map" onPointerMove={drag} onPointerDown={(event) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      drag(event);
    }}>
      <svg viewBox={`${map.matter[0]} ${-map.lambda[1]} ${map.matter[1] - map.matter[0]} ${map.lambda[1] - map.lambda[0]}`}
        preserveAspectRatio="none" role="img" aria-label="The map of fates. The two sliders move the marker on it.">
        {SHAPES.map(({ name, shape }) => <path key={name} className={`tiles ${name}`} d={shape} />)}
        <path className={`here ${tile.fate}`} d={outline(tile)} />
      </svg>
      <span className="region" style={place(1.5, 1.5)}>expands forever</span>
      <span className="region" style={place(2.5, -0.5)}>turns back</span>
      <span className="compared" style={place(decimal("matter", other), decimal("lambda", other))} />
      <span className="marker" style={place(decimal("matter", choice), decimal("lambda", choice))} />
    </div>
  );
}
