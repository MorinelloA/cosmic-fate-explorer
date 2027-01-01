import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Doc } from "./Doc.tsx";

export type Provenance = "proved" | "tested" | "assumption" | "undecided";

/** Each label has a word and a shape of its own, so that nobody needs its colour. */
const LOOKS: Readonly<Record<Provenance, { word: string; mark: ReactNode; meaning: ReactNode }>> = {
  proved: {
    word: "Proved",
    // The sign at the end of a proof in a textbook
    mark: <rect className="full" x="3" y="2" width="8" height="10" />,
    meaning: <>“Proved” means that a proof checker, AnTT, has accepted it, under the assumptions in <Doc page="TRUST.md">what
      you have to trust</Doc>. A proof is about the model. It never says whether the real universe follows that model.</>,
  },
  tested: {
    word: "Tested",
    // About equal
    mark: <path d="M1.5 5.5q2.75-3.2 5.5 0t5.5 0M1.5 10q2.75-3.2 5.5 0t5.5 0" />,
    meaning: <>“Tested” means that this page has calculated it with ordinary numbers. For each change of the program, such
      results are compared with published formulas, with other software and with the proved results. Nobody has proved them.</>,
  },
  assumption: {
    word: "Assumption",
    mark: <path d="M7 1.4 12.6 7 7 12.6 1.4 7Z" />,
    meaning: <>“Assumption” means that no program can establish it. It is something that one measures, or takes for granted.</>,
  },
  undecided: {
    word: "Undecided",
    mark: <rect x="3" y="2" width="8" height="10" strokeDasharray="2 1.6" />,
    meaning: <>“Undecided” means that the map has no proof here, neither for the one fate nor for the other.</>,
  },
};

interface Explained {
  /** What the badge belongs to, for people who hear the page */
  readonly of: string;
  readonly title: string;
  /** What there is to say about this result, before the meaning of the label */
  readonly children?: ReactNode;
}

/** Says where a result comes from, and explains it on a click. Each number and each verdict on the page has one, by a `Claim`. */
export function Badge({ kind, of, title, children }: Explained & { readonly kind: Provenance }) {
  const [open, setOpen] = useState(false);
  const { word, mark, meaning } = LOOKS[kind];
  return (
    <>
      <button type="button" className={`badge ${kind}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 14 14" aria-hidden="true">{mark}</svg>
        <span>{word}</span> <span className="tier">Tier A</span>
        <span className="visually-hidden">: about {of}</span>
      </button>
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}>
          {children}
          <p>{meaning}</p>
          <p>Tier A is established physics: general relativity, for a universe with radiation, matter and a cosmological
            constant. <Doc page="docs/science.md">The equations and their sources</Doc></p>
        </Sheet>
      )}
    </>
  );
}

/** Some results with the badge that belongs to them */
export function Claim({ className = "", content, after, ...badge }: Explained & {
  readonly kind: Provenance;
  readonly className?: string;
  readonly content: ReactNode;
  /** What follows the badge */
  readonly after?: ReactNode;
}) {
  return (
    <div className={`claim ${className}`} data-claim={badge.kind} data-tier="A">
      {content} <Badge {...badge} /> {after}
    </div>
  );
}

function Sheet({ title, onClose, children }: { readonly title: string; readonly onClose: () => void; readonly children: ReactNode }) {
  const [dialog, heading] = [useRef<HTMLDialogElement>(null), useId()];
  useEffect(() => dialog.current?.showModal(), []);
  return createPortal(
    <dialog ref={dialog} aria-labelledby={heading} onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}>
      <div className="sheet">
        <h2 id={heading}>{title}</h2>
        {children}
        <button type="button" className="button" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>,
    document.body,
  );
}
