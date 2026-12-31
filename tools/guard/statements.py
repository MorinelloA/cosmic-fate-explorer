"""What was proved, in the words of AnTT's second kernel. Check C11, and the texts for a person to review."""

import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from common import Fault, run, sha256

# A name, as the second kernel writes it. The first half finds the characters and texts of a program, which are no names.
QUOTED = re.compile(r'\\(?:char|string) "(?:[^"\\]|\\.)*"|"([^"]+)"')
THREADS = "4"  # As many as the machines of GitHub have. By default, the second kernel uses one.


def names(text: str) -> list[str]:
    return [name for name in dict.fromkeys(QUOTED.findall(text)) if name]


def second_kernel(theorems: list[str], *words: str | Path) -> tuple[list[Fault], str, str]:
    """C11: the second kernel checks everything again and finds the theorems proved, without axioms. Returns what it prints:
    the statements with all that they mention, once in full and once as hashes."""
    shown = [word for theorem in theorems for word in ("--show", theorem)]
    with ThreadPoolExecutor() as pool:
        answers = list(pool.map(lambda way: run("antt-core", "--kernel", "proved", "-j", THREADS, *way, *shown, *words), ([], ["--hashes"])))
    for answer in answers:
        lines = answer.stdout.splitlines()
        if not theorems or answer.returncode != 0 or lines[-1:] != ["passed"]:
            why = (answer.stderr.splitlines() or lines[-1:] or ["it says nothing"])[-1]
            return [Fault("C11", f"no `passed` for {', '.join(theorems) or 'an empty list'}: {why}")], "", ""
        if sum(bool(re.fullmatch(r"-- it rests on .*; axioms: none", line)) for line in lines) != len(theorems):
            return [Fault("C11", f"not every one of these comes with `axioms: none`: {', '.join(theorems)}")], "", ""
    return [], *(answer.stdout for answer in answers)


def explained(printed: str, hashed: str, theorems: list[str], others: list[str], ours: str | tuple[str, ...]) -> tuple[list[Fault], str]:
    """From what the second kernel prints: the statements of the theorems, the definitions `others`, and each definition
    beneath them whose name begins with `ours`. For the rest, which comes with AnTT and Rattle, there is a hash."""
    printed = re.sub(r"^(-- it rests on .*|passed)\n", "", printed, flags=re.M)
    blocks = {name: block.strip("\n") for block in printed.split("\n\n")
              for name in re.findall(r'^ *(?:[a-z]+ )*"([^"]+)"', block, re.M)}
    found = [*theorems, *others]
    known = set(found)
    for name in found:  # The list grows meanwhile.
        found += (more := [other for other in names(blocks.get(name, "")) if other not in known])
        known.update(more)

    shown = [name for name in found if name.startswith(ours)]
    for name in shown:
        defined = re.search(rf'^(data|record) |^"{re.escape(name)}" = ', blocks.get(name, ""), re.M)
        if name not in blocks or not (defined or name in theorems):
            return [Fault("C14", f"the text for the review isn't whole, since AnTT doesn't show what {name} is. It would for an `abbrev`")], ""
    hashes = sorted(line for line in hashed.splitlines() if line.startswith("-- content hash of ") and known & set(names(line)))
    if not shown or not hashes:
        return [Fault("C14", f"there is no text or no hash for {', '.join(theorems + others)}")], ""
    text = "\n\n".join(dict.fromkeys(blocks[name] for name in shown))

    # Without its module, a name is easier to read. It keeps the module if another name, a variable or a word looks the same.
    last = {name: name.removesuffix(".@abbrev").rpartition(".")[2] for name in names(text)}
    taken = Counter(last.values()) + Counter(set(re.findall(r"[^\s(){};,.]+", QUOTED.sub("", text))))
    short = {name: word for name, word in last.items() if taken[word] == 1}
    listed = "\n".join(f"{word} is {name}" for name, word in sorted(short.items(), key=lambda pair: pair[::-1]))
    return [], (f"{QUOTED.sub(lambda name: short.get(name[1], name[0]), text)}\n\nThese names in full:\n\n{listed}\n\n"
                f"SHA-256 of the hashes of all {len(hashes)} definitions beneath it: {sha256(chr(10).join(hashes).encode())}\n")
