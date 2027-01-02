import { useRef, useState } from "react";
import { Sheet } from "./Badge.tsx";
import { type Shown, textOf } from "./text.ts";

/** Copies a text, and says whether the browser has allowed that */
async function copies(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The result as text, and a button that copies it */
function AsText({ text, onClose }: { readonly text: string; readonly onClose: () => void }) {
  const [said, setSaid] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    if (await copies(text)) {
      setSaid("Copied");
      setTimeout(() => setSaid(""), 4000);
      return;
    }
    field.current?.focus();
    field.current?.select();
    setSaid("This browser doesn’t allow that. But the text is selected now, so you can copy it yourself.");
  };
  return (
    <Sheet title="This result as text" onClose={onClose}>
      <p>To keep or to send: each number with its label, what is proved, word for word, and the commands that repeat all of it.</p>
      <p className="share">
        <button type="button" className="button" onClick={copy}>Copy the text</button>
        <span role="status">{said}</span>
      </p>
      <textarea ref={field} readOnly aria-label="The text" value={text} />
    </Sheet>
  );
}

/** Two ways to take the page along: a link that leads back to the same universes and the same moment, and the result as text */
export function Share(shown: Shown) {
  const [said, setSaid] = useState("");
  const [open, setOpen] = useState(false);
  const page = `${location.origin}${location.pathname}`;
  const copy = async () => {
    const address = `${page}?${shown.link}`;
    setSaid(await copies(address) ? "Copied" : address);
    setTimeout(() => setSaid(""), 4000);
  };
  return (
    <>
      <p className="share">
        <button type="button" className="button" onClick={copy}>Copy a link to {shown.beside ? "both universes" : "this universe"}</button>
        <button type="button" className="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>Show the result as text</button>
        <span role="status">{said}</span>
      </p>
      {open && <AsText text={textOf(shown, page)} onClose={() => setOpen(false)} />}
    </>
  );
}
