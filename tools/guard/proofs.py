"""The lemmas: are they proved, and do they say what was reviewed? Checks C11, C12 and C14."""

import json
import shutil
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Iterable

from common import CANARIES, KERNEL, REVIEWED, Fault, differences, judge, pin_faults, planted, run
from data import RESULTS, published, theorems
from statements import explained, second_kernel

STATEMENTS = REVIEWED / "statements"
NATIVE = "nat"  # The one extension of AnTT that we agreed to trust for the lemmas: fast arithmetic on whole numbers.
RATTLE_ONLY = "pub mod Allows\n"  # What the program may do. AnTT alone doesn't know the words for that.
PUBLISHED = "Rattle.published"  # The module with the theorems about the published data. Its `all_results` stands for all of them.

# Projects that prove nothing, or not what was agreed, though AnTT ends well. Each has to be caught by these checks and by
# no others, or a check has stopped working.
FAKES = {
    "cached": {"C12"},
    "classical": {"C11", "C12"},
    "hole": {"C11", "C12"},
    "lib_only": {"C11", "C12"},
    "missing": {"C11"},
    "more_native": {"C12"},
    "own_axiom": {"C11", "C12"},
    "weakened": {"C14"},
}
# How to call AnTT so that it accepts the fake.
CALLS = {"hole": ["--allow-holes", "."], "lib_only": ["src/Lib.antt"]}
FALSE_DATA = {"C11", "C12"}  # What has to catch the published data if its last result is false


def assemble(project: Path, results: list[dict]) -> None:
    """Makes a project for AnTT alone from kernel/specs and kernel/lemmas, with the module names that Rattle uses. A module of
    its own has the results from the published data, as theorems."""
    specs = project / "src/kernel/specs"
    shutil.copytree(KERNEL / "specs", specs)
    shutil.copytree(KERNEL / "lemmas", specs / "Lemmas")
    root = (specs / "Lib.antt").read_text(encoding="utf-8")
    (project / "src/kernel/specs.antt").write_text(root.replace(RATTLE_ONLY, ""), encoding="utf-8")
    (specs / "Lib.antt").unlink()
    (specs / "Allows.antt").unlink()
    (project / "src/kernel.antt").write_text("pub mod specs\n", encoding="utf-8")
    (project / "src/published.antt").write_text(theorems(*results), encoding="utf-8")
    (project / "src/Lib.antt").write_text("pub mod kernel\npub mod published\n", encoding="utf-8")
    library = "/src/antt/lib"
    mounts = {"std": library, "native": f"{library}/native", "reals": f"{library}/reals",
              "RattleIntegers": "/src/rattle/logic/semantics/integers"}
    settings = {"name": "Rattle", "native-extensions": [NATIVE], "mounts": mounts}
    (project / "antt-project.json").write_text(json.dumps(settings), encoding="utf-8")


def report_faults(report: dict) -> Iterable[Fault]:
    """C12: `antt report` read every file, checked all of it in this run, and took nothing on trust.

    A field that is missing or unknown is a fault too, so a new version of AnTT can't pass by saying less or more."""
    clean = {"exit_status": 0, "verdict": "accepted", "only": None, "caught": [], "cache_write_failure": None}
    clean_trust = {"assumed": [], "on_trust_by_module": [], "cached_with_natives": [], "native_warnings": [],
                   "native_extensions": [NATIVE], "native_extensions_by_the_project_file": [NATIVE]}
    for part, wanted, other in [
        (report, clean, {"antt", "arena", "libraries", "limits", "modules", "project", "seconds", "started_over", "sums", "trust"}),
        (report.get("trust", {}), clean_trust, {"clean", "native_answers", "native_operations"}),
    ]:
        for field in sorted(wanted.keys() | part.keys() - other):
            if field not in wanted:
                yield Fault("C12", f"the report has a field that it shouldn't: {field} = {str(part[field])[:80]}")
            elif part.get(field, "missing") != wanted[field]:
                yield Fault("C12", f"{field} = {part.get(field, 'missing')}, and not {wanted[field]}")
    sums = report.get("sums", {})
    for field in sorted({"admitted", "libraries", "modules"} | sums.keys()):
        good = sums.get(field, 0) > 0 if field in ("admitted", "libraries", "modules") else sums[field] == 0
        if not good:
            yield Fault("C12", f"{field} = {sums.get(field, 'missing')}")
    if not all(module.get("came") == "elaborated" and module.get("kernel_checked") for module in report.get("modules", [{}])):
        yield Fault("C12", "a module wasn't checked in this run")


def second_opinion(cache: Path, theorem: str) -> tuple[list[Fault], str]:
    """C11 for one lemma. Also returns its statement for a person to read."""
    faults, *printed = second_kernel([theorem], "--allow-native-ext", NATIVE, cache)
    if faults:
        return faults, ""
    faults, text = explained(*printed, [theorem], [], theorem.partition(".")[0] + ".")
    return faults, text and f"The lemma {theorem}, as AnTT's second kernel reads it. Definitions that aren't ours are left out.\n\n{text}"


def examine(project: Path, theorems: Iterable[str], call: list[str], again: bool = False, data: bool = False
            ) -> tuple[list[Fault], dict[str, str]]:
    """Checks a project from an empty cache. Returns the faults, and the statement of each theorem. With `data`, it also asks the
    second kernel about the theorems about the published data."""
    with tempfile.TemporaryDirectory() as cache, tempfile.TemporaryDirectory() as smaller:
        for _ in range(2 if again else 1):
            answer = run("antt", "report", *call, cwd=project, env={"ANTT_CACHE_DIR": cache, "PATH": "/usr/local/bin:/usr/bin:/bin"})
        try:
            report = json.loads(answer.stdout)
        except ValueError:
            return [Fault("C12", f"AnTT gave no report: {answer.stderr[-300:]}")], {}
        faults = list(report_faults(report))
        if answer.returncode != 0:
            faults.append(Fault("C12", f"AnTT ends with status {answer.returncode}"))
        if data:
            faults += second_kernel([f"{PUBLISHED}.all_results"], "--allow-native-ext", NATIVE, cache)[0]
        # The second kernel checks everything again each time that it is called. With the published data, that takes minutes.
        shutil.copytree(cache, smaller, ignore=shutil.ignore_patterns(f"{PUBLISHED}.oantt"), dirs_exist_ok=True)
        with ThreadPoolExecutor(4) as pool:
            opinions = dict(zip(theorems, pool.map(lambda theorem: second_opinion(Path(smaller), theorem), theorems)))
    return faults + [fault for found, _ in opinions.values() for fault in found], {name: text for name, (_, text) in opinions.items()}


def examine_kernel() -> tuple[list[Fault], dict[str, str]]:
    names = [path.stem for path in sorted(STATEMENTS.glob("*.txt"))]
    with tempfile.TemporaryDirectory() as project:
        assemble(Path(project), published(*RESULTS))
        faults, statements = examine(Path(project), names, ["."], data=True)
    if not names:
        faults.append(Fault("C14", "kernel/reviewed/statements is empty, so there is nothing to prove"))
    return faults, statements


def examine_fake(name: str) -> list[Fault]:
    folder = CANARIES / "proofs" / name
    faults, statements = examine(folder, [f"{name}.Claim.claim"], CALLS.get(name, ["."]), again=name == "cached")
    if any("AnTT ends with status" in fault.reason for fault in faults):
        return [Fault("C0", "AnTT itself refuses this fake, so it tests nothing")]
    reviewed = folder / "reviewed.txt"
    if reviewed.exists():
        faults += differences(reviewed, statements[f"{name}.Claim.claim"])
    return faults


def examine_false_data() -> list[Fault]:
    """A fake that has no folder: the published data, but its last result is false. No universe turns back at today's size."""
    *others, turnaround_map = published(*RESULTS)
    turnaround_map["tiles"][-1].update(low=1000, high=1000)
    with tempfile.TemporaryDirectory() as project:
        assemble(Path(project), [*others, turnaround_map])
        return examine(Path(project), [], ["."], data=True)[0]


def check() -> bool:
    good = judge("the pins", pin_faults())
    faults, statements = examine_kernel()
    for name, text in statements.items():
        if text:
            faults += differences(STATEMENTS / f"{name}.txt", text)
    good &= judge(f"the lemmas ({len(statements)} published) and the published data", faults)
    complete, fakes = planted(CANARIES / "proofs", FAKES)
    with ThreadPoolExecutor(4) as pool:
        false_data = pool.submit(examine_false_data)  # It takes the longest.
        for name, faults in zip(fakes, pool.map(examine_fake, fakes)):
            good &= judge(f"canary {name}", faults, FAKES[name])
        good &= judge("canary false_data", false_data.result(), FALSE_DATA)
    return good and complete


def review() -> None:
    """Writes the statements as they are now."""
    faults, statements = examine_kernel()
    if faults:
        judge("the lemmas", faults)
        raise SystemExit("There is nothing to review until the lemmas are proved.")
    for name, text in statements.items():
        (STATEMENTS / f"{name}.txt").write_text(text, encoding="utf-8")
