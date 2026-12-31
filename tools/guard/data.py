"""The published data: does the kernel say the same, and was nothing left out? Check C17. And each result as a theorem."""

import json
import re
from fractions import Fraction
from itertools import combinations, zip_longest
from typing import Callable, Iterable

from common import DATA, REPO, REVIEWED, Fault, sha256

# Puts questions to the kernel's command-line program and returns its answers.
Ask = Callable[[list[str]], list[str]]
SIDES = ("matter", "lambda")
# For each fate: the lemma in kernel/lemmas/Map.antt, and the claim in kernel/specs/Lib.antt.
LEMMAS = {"expands_forever": ("forever", "ExpandsForever"), "turns_back": ("back", "TurnsBack")}
# The files with results, in the order in which `theorems` takes them
RESULTS = ("map", "ages", "age-map", "turnaround-map")


def published(*names: str) -> list[dict]:
    return [json.loads((DATA / f"{name}.json").read_text(encoding="utf-8")) for name in names]


def data_faults(ask: Ask) -> Iterable[Fault]:
    results = published(*RESULTS)
    drawn, ages, age_map, turnaround_map = results
    [presets] = published("presets")
    commit = re.search(r"RATTLE_COMMIT=(\w+)", (REPO / "toolchain/Dockerfile").read_text(encoding="utf-8"))[1]
    origin = {"tier": "A", "rattle": commit, "contracts": sha256((REVIEWED / "contracts.txt").read_bytes())}
    for name, result in zip(RESULTS, results):
        if (given := {key: result.get(key) for key in origin}) != origin:
            yield Fault("C17", f"data/{name}.json was made under other conditions: {given}, and not {origin}")
    yield from map_faults(drawn, ask)
    yield from age_faults(presets["presets"], ages["ages"], ask)
    yield from tile_faults(age_map, turnaround_map, ask)


def map_faults(drawn: dict, ask: Ask) -> Iterable[Fault]:
    """The kernel says yes to every box with a fate, and the boxes cover the map. So a place without a fate can't be missed."""
    boxes = drawn["boxes"]
    known = [box for box in boxes if box["fate"] != "undecided"]
    questions = [" ".join(map(str, [box["fate"], drawn["unit"], *drawn["radiation"], *box["matter"], *box["lambda"], *box["hint"]]))
                 for box in known]
    for question, answer in zip_longest(questions, ask(questions)):
        if not question or answer != "yes":
            yield Fault("C17", f"the kernel doesn't confirm a box of the map: {question!r} gets {answer!r}")
    for box in boxes:
        if not all(drawn[side][0] <= box[side][0] < box[side][1] <= drawn[side][1] for side in SIDES):
            yield Fault("C17", f"a box is empty, or not on the map: {box}")
    for one, other in combinations(boxes, 2):
        if not any(one[side][1] <= other[side][0] or other[side][1] <= one[side][0] for side in SIDES):
            yield Fault("C17", f"two boxes overlap: {one} and {other}")
    area = lambda box: (box["matter"][1] - box["matter"][0]) * (box["lambda"][1] - box["lambda"][0])
    if sum(map(area, boxes)) != area(drawn):
        yield Fault("C17", "the boxes don't cover the map")


def age_faults(presets: list[dict], ages: list[dict], ask: Ask) -> Iterable[Fault]:
    """Every preset has an age. The question had the preset's own numbers, and the kernel gives the same bounds."""
    for preset, age in zip_longest(presets, ages, fillvalue={}):
        word, unit, *densities, _strips = age.get("question", "none 1 0").split(" ")
        asked = [Fraction(int(density), int(unit)) for density in densities]
        meant = [Fraction(preset[letter]) for letter in ("radiation", "matter", "lambda")] if preset else None
        if word != "age" or age.get("name") != preset.get("name") or asked != meant:
            yield Fault("C17", f"this isn't the question about the age of {preset.get('name')}: {age}")
    for age, answer in zip_longest(ages, ask([age["question"] for age in ages])):
        if not age or answer != f"{age['low']} {age['high']}":
            yield Fault("C17", f"the kernel answers {answer!r}, and not {age}")


def tile_faults(age_map: dict, turnaround_map: dict, ask: Ask) -> Iterable[Fault]:
    """The kernel gives the same bounds for the ages in each tile, and confirms those for the turnarounds. A place without a tile
    makes no claim, so none has to be missed."""
    place = lambda drawn, tile: [drawn["unit"], *drawn["radiation"], *tile["matter"], *tile["lambda"]]
    known = [(["ages", *place(age_map, tile), age_map["strips"]], [*tile["low"], *tile["high"]]) for tile in age_map["tiles"]]
    known += [(["turns_between", *place(turnaround_map, tile), tile["low"], tile["high"]], ["yes"]) for tile in turnaround_map["tiles"]]
    line = lambda words: " ".join(map(str, words))
    for (question, answer), given in zip_longest(known, ask([line(question) for question, _ in known]), fillvalue=([], [])):
        if given != line(answer):
            yield Fault("C17", f"the kernel doesn't confirm a tile: {line(question)!r} gets {given!r}, and not {line(answer)!r}")


def theorems(drawn: dict, ages: dict, age_map: dict, turnaround_map: dict) -> str:
    """A module for AnTT with a theorem for each box that has a fate, for each age and for each tile, and a list of all of them.
    `box_7` is the box 7 of the map, counted from 0, `tile_7` has two planes for the ages of its universes, and `turn_7` two sizes
    between which they turn back. What they claim has only words of kernel/specs/Lib.antt, so there is nothing more to review."""
    pair = lambda numbers: f"({', '.join(map(str, numbers))})"
    integer = lambda number: f"pos {number}" if number >= 0 else f"negsuc {-number - 1}"
    integers = lambda numbers: pair(map(integer, numbers))
    place = lambda drawn, box: f"{drawn['unit']} {pair(drawn['radiation'])} {pair(box['matter'])} {integers(box['lambda'])}"
    names, lines = [], ["from Rattle.kernel.specs use AgeBetween, AgeNear, Everywhere, ExpandsForever, TurnsBack, TurnsBetween",
                        "from Rattle.kernel.specs.Lemmas.Ages use age", "from Rattle.kernel.specs.Lemmas.Map use back, between, forever",
                        "from Rattle.kernel.specs.Lemmas.Near use near", "from RattleIntegers.Integer use negsuc, pos",
                        "from std.List use List, [], ◌∷◌", "from std.Path use refl"]
    for number, box in enumerate(drawn["boxes"]):
        if box["fate"] != "undecided":
            lemma, claim = LEMMAS[box["fate"]]
            names.append(f"box_{number}")
            lines += ["", f"pub box_{number} : Everywhere {claim} {place(drawn, box)}",
                      f"box_{number} = {lemma} {place(drawn, box)} {pair(box['hint'])} refl"]
    for number, age in enumerate(ages["ages"]):
        unit, radiation, matter, dark, strips = map(int, age["question"].split(" ")[1:])
        claim = f"{unit} {radiation} {matter} ({integer(dark)}) {age['low']} {age['high']}"
        names.append(f"age_{number}")
        lines += ["", f"pub age_{number} : AgeBetween {claim}", f"age_{number} = age {claim} {strips} refl"]
    for number, tile in enumerate(age_map["tiles"]):
        bounds = f"{integers(tile['low'])} {integers(tile['high'])}"
        names.append(f"tile_{number}")
        lines += ["", f"pub tile_{number} : Everywhere (AgeNear {bounds}) {place(age_map, tile)}",
                  f"tile_{number} = near {place(age_map, tile)} {bounds} {age_map['strips']} refl"]
    for number, tile in enumerate(turnaround_map["tiles"]):
        bounds = f"{tile['low']} {tile['high']}"
        names.append(f"turn_{number}")
        lines += ["", f"pub turn_{number} : Everywhere (TurnsBetween {bounds}) {place(turnaround_map, tile)}",
                  f"turn_{number} = between {place(turnaround_map, tile)} {bounds} refl"]
    lines += ["", "pub all_results : List ((claim : Type 1) × claim)", "all_results =", *(f"    (_, {name}) ∷" for name in names),
              "    []"]
    return "\n".join(lines) + "\n"
