import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Bounds, loadBounds } from "../model/bounds.ts";
import { between, type Choice, fromLink, same, toLink } from "../model/choice.ts";
import { type Letter, STEPS } from "../model/letters.ts";

/** The size of an element in pixels, now and whenever it changes */
export function useSize(element: RefObject<HTMLElement | null>): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    if (!element.current) return;
    const watch = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    watch.observe(element.current);
    return () => watch.disconnect();
  }, [element]);
  return size;
}

const TRAVEL = 700;

/**
 * The universe on the page, the moment that the visitor looks at, and the link to both in the address bar. `travel` moves to
 * another universe, so that one sees the way on the map. The moment stays the same. `invalid` says that there was something wrong
 * with the link.
 */
export function useChoice(baseline: Choice) {
  const [link] = useState(() => fromLink(location.search));
  const [choice, setChoice] = useState(link?.choice ?? baseline);
  const [moment, setMoment] = useState(link?.moment ?? 0);
  const [invalid, setInvalid] = useState(() => location.search.length > 1 && !link);
  const frame = useRef(0);

  const choose = (next: Choice) => {
    cancelAnimationFrame(frame.current);
    setInvalid(false);
    setChoice(next);
  };
  const travel = (to: Choice) => {
    choose(choice);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setChoice(to);
    const start = performance.now();
    const step = (now: number) => {
      const part = Math.min(1, Math.max(0, now - start) / TRAVEL);
      setChoice(part < 1 ? between(choice, to, part * part * (3 - 2 * part)) : to);
      if (part < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const visit = (next: number) => {
    setInvalid(false);
    setMoment(next);
  };

  useEffect(() => {
    // The browser refuses too many changes in a short time.
    const wait = setTimeout(() => {
      const plain = !location.search && same(choice, baseline) && moment === 0;
      if (!invalid) history.replaceState(null, "", (plain ? location.pathname : `?${toLink(choice, moment)}`) + location.hash);
    }, 300);
    return () => clearTimeout(wait);
  }, [choice, moment, invalid, baseline]);

  return { choice, moment, invalid, choose, travel, visit };
}

/** The kernel's bounds for ages and turnarounds. Until they have arrived, or if they never do, there is nothing. */
export function useBounds(): Bounds | undefined {
  const [bounds, setBounds] = useState<Bounds>();
  useEffect(() => {
    loadBounds().then(setBounds, () => {});
  }, []);
  return bounds;
}

export const DISPLAY = '"Anybody Variable"';
const WEIGHT = 800;

/** Loads the font of the verdict and measures its letters. Until then there is nothing. */
export function useLetters(characters: string): ReadonlyMap<string, Letter> | undefined {
  const [letters, setLetters] = useState<ReadonlyMap<string, Letter>>();
  useEffect(() => {
    let wanted = true;
    // Without the font, the page shows the verdict in another one.
    const ready = document.fonts.load(`${WEIGHT} 100px ${DISPLAY}`, characters).catch(() => []);
    void ready.then(() => {
      if (!wanted) return;
      const sheet = document.createElement("div");
      // One property at a time, since the page's own policy forbids a `style` attribute.
      Object.assign(sheet.style, { position: "absolute", visibility: "hidden", whiteSpace: "pre", fontSize: "100px" });
      sheet.className = "verdict-font";
      const spans = [...new Set(characters)].map((character) => ({
        character,
        widths: STEPS.map((width) => {
          const span = document.createElement("span");
          span.textContent = character;
          span.style.fontStretch = `${width}%`;
          span.style.display = "inline-block";
          sheet.append(span);
          return span;
        }),
      }));
      document.body.append(sheet);
      setLetters(new Map(spans.map(({ character, widths }) =>
        [character, widths.map((span) => span.getBoundingClientRect().width / 100)])));
      sheet.remove();
    });
    return () => {
      wanted = false;
    };
  }, [characters]);
  return letters;
}
