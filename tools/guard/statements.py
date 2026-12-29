"""What was proved, in the words of AnTT's second kernel. Check C11, and the texts for a person to review."""

import re
from collections import Counter
from pathlib import Path

from common import Fault, run

QUOTED = re.compile(r'"([^"]+)"')


def second_kernel(theorems: list[str], *words: str | Path) -> tuple[list[Fault], str]:
    """C11: the second kernel checks everything again and finds the theorems proved, without axioms. Returns what it prints."""
    shown = [word for theorem in theorems for word in ("--show", theorem)]
    answer = run("antt-core", "--kernel", "proved", *shown, *words)
    lines = answer.stdout.splitlines()
    if not theorems or answer.returncode != 0 or lines[-1:] != ["passed"]:
        why = (answer.stderr.splitlines() or lines[-1:] or ["it says nothing"])[-1]
        return [Fault("C11", f"no `passed` for {', '.join(theorems) or 'an empty list'}: {why}")], ""
    if sum(bool(re.fullmatch(r"-- it rests on .*; axioms: none", line)) for line in lines) != len(theorems):
        return [Fault("C11", f"not every one of these comes with `axioms: none`: {', '.join(theorems)}")], ""
    return [], answer.stdout


def explained(printed: str, theorems: list[str], others: list[str], ours: str | tuple[str, ...]) -> tuple[list[Fault], str]:
    """From a text of the second kernel: what the theorems state, the definitions `others`, and then every definition that
    these mention, directly or through another one, if its name begins with `ours`. The rest comes with AnTT and Rattle,
    whose commit is pinned."""
    printed = re.sub(r"^(-- it rests on .*|passed)\n", "", printed, flags=re.M)
    blocks = {name: block.strip("\n") for block in printed.split("\n\n")
              for name in re.findall(r'^ *(?:[a-z]+ )*"([^"]+)"', block, re.M) if name.startswith(ours)}
    found = [*theorems, *others]
    for name in found:  # The list grows meanwhile.
        defined = re.search(rf'^(data|record) |^([a-z]+ )*"{re.escape(name)}" = ', blocks.get(name, ""), re.M)
        if name not in blocks or not (defined or name in theorems):
            return [Fault("C14", f"the text for the review isn't whole, since AnTT doesn't show what {name} is")], ""
        found += [other for other in dict.fromkeys(QUOTED.findall(blocks[name])) if other.startswith(ours) and other not in found]
    text = "\n\n".join(dict.fromkeys(blocks[name] for name in found))

    # Without its module, a name is easier to read. It keeps the module if another name, a variable or a word looks the same.
    names = {name: name.removesuffix(".@abbrev").rpartition(".")[2] for name in QUOTED.findall(text)}
    taken = Counter(names.values()) + Counter(set(re.findall(r"[^\s(){};,.]+", QUOTED.sub("", text))))
    short = {name: last for name, last in names.items() if taken[last] == 1}
    listed = "\n".join(f"{last} is {name}" for name, last in sorted(short.items(), key=lambda pair: pair[::-1]))
    return [], f"{QUOTED.sub(lambda name: short.get(name[1], name[0]), text)}\n\nThese names in full:\n\n{listed}\n"
