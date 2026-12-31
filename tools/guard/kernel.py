"""The program: is there a real proof behind it, and does its contract say something? Checks C1 to C10, C13 to C15 and C17."""

import filecmp
import json
import re
import shutil
import subprocess
import tempfile
import tomllib
from contextlib import contextmanager
from itertools import zip_longest
from pathlib import Path
from typing import Iterable, Iterator, NamedTuple

from common import CANARIES, KERNEL, REVIEWED, Fault, differences, judge, pin_faults, planted, run, sha256
from data import data_faults
from statements import explained, second_kernel

LIBRARY = "//:kernel"
PROBE = "//probe"  # It states each contract of the library again.
CLI = "//cli"  # It passes on questions and answers, which is tested and not proved.
# Each program, and its exit status without any input. The probe's contract promises it.
PROGRAMS = {PROBE: 42, CLI: 0}

# Targets with nothing proved, or not what was agreed, though most of them build. Each comes with the exit status that its
# contract promises, and with the checks that have to catch it. If others do, a check has stopped working.
FAKES = {
    "classical": (42, {"C5", "C7", "C8"}),
    "empty": (42, {"C15"}),
    "endless": (43, {"C13"}),
    "false_claim": (43, {"C2"}),
    "foreign": (43, {"C3", "C4", "C5", "C7", "C8", "C13"}),
    "hole": (43, {"C2"}),
    "left_out": (43, {"C3", "C4", "C5", "C6", "C13"}),
    "own_stack": (42, {"C5", "C8"}),
    "unproved": (43, {"C3", "C5", "C6", "C13"}),
}

# Why Rattle has to refuse these two. A slip in one of their imports would be a C2 as well.
REFUSED_FOR = {"false_claim": "`double` has goals that its tactic doesn't prove", "hole": "this hole needs"}
# The clause that would notice the damage to the fake `empty`, if it said something.
UNNOTICED = {("C15", "//canaries/programs/empty", "double returns")}

# What Bazel does for a program with a proof. Any other step in our packages is a fault.
STEPS = {"RattleBodies", "RattleContracts", "RattleInterface", "RattleMir", "RattleObject", "RattlePublish", "RattleTestList",
         "RattleTheorem", "RattleTyping", "RattleVerdict", "RepoMappingManifest", "RunfilesTree", "SourceSymlinkManifest",
         "SymlinkTree"}
# What our build files may set, and what Rattle's own rules set for them. The rest changes what is proved, or for which
# machine.
SETTINGS = {"name", "visibility", "generator_name", "generator_function", "generator_location", "proofs", "specs", "deps",
            "keeps_tests", "root", "srcs", "with_tests"}
HARMLESS = {"axioms = []", "sliced = False", 'tags = ["manual"]', "unproved = []"}
# What AnTT has for each public function, besides one `ensures-NAME` for each clause.
PARTS = {"Generics", "Ghosts", "allows", "contract", "ensures", "ensures-as-written", "panics_only_if", "requires", "total_if"}
# Only a function has a contract. So nothing else may be public, nor in a macro, which could hide it. No attribute may stand
# there but these, since one could leave out a function, or give it a name for programs in C.
WITHOUT_CONTRACT = re.compile(r'\bpub\b(?! fn \w| mod \w|\((crate|super)\) )|\bmacro_rules\b'
                              r'|#(?!\[inline\]|!\[total\]|!\[targets\("x86_64-linux"\)\])')
# A function as the guard can read it: a header, a line with a brace, a body, and a line with another. Between them, nothing
# else stands at the margin but the end of the parameters and `where`. After them comes something new.
FUNCTION = re.compile(r"^(?:pub |pub\(crate\) )?fn (?P<name>\w+)(?P<header>.*\n(?:(?: |\)|where$).*\n)*)\{\n(?P<body>(?:(?: .*)?\n)*)\}\n"
                      r"(?=(?:\n|//.*\n)*(?:\Z|#\[|(?:const|fn|ghost|mod|pub|pub\(crate\)) ))", re.M)
# Rattle's libraries, each after those that it uses, and what its logic needs beyond what our lemmas may use. The two
# axioms are only mentioned there. A theorem that uses one is refused.
LIBRARIES = ["core", "os", "access", "heap", "global", "alloc", "std"]
RATTLES_OPTIONS = ["--allow-native-ext", "char,nat,string", "--allow-axioms", "Prim.Axiom.ac,Prim.Axiom.lem"]


class Bazel:
    """Bazel for kernel/ or a copy of it, with no options but those of kernel/.bazelrc and some for its output."""

    def __init__(self, folder: Path, *options: str):
        self.folder, self.options = folder, options
        self.log = ""  # what the last build said
        self.output = Path(self.answer("info", "bazel-bin")[0])

    def __call__(self, command: str, *words: str) -> subprocess.CompletedProcess[str]:
        quiet = [] if command == "shutdown" else ["--curses=no", "--color=no", "--noshow_progress"]
        return run("bazel", *self.options, command, *quiet, *words, cwd=self.folder)

    def answer(self, *words: str) -> list[str]:
        """The lines of an answer. Without one nothing can be said, so the guard ends here."""
        answer = self(*words)
        if answer.returncode != 0:
            raise SystemExit(f"bazel {' '.join(words)} failed:\n{answer.stderr}")
        return answer.stdout.splitlines()

    def refusal(self, target: str) -> Fault | None:
        """Builds a target. C2: says why, if it was refused. A build that fails before the proof shows nothing about it."""
        built = self("build", target)
        self.log = built.stderr
        if built.returncode == 0:
            return None
        errors = [line for line in built.stderr.splitlines() if re.match("error|ERROR", line)]
        reason = next((line for line in errors if line.startswith("error")), errors[0] if errors else built.stderr[-300:])
        if f"Checking the theorem of {full(target)} failed" in built.stderr:
            return Fault("C2", f"the theorem was refused: {reason}")
        return Fault("C0", f"the build failed before the theorem of {target} was checked: {reason}")


def offered(module: Path) -> dict[str, str]:
    """What a module of AnTT offers, with the full names. Rattle cuts a module in pieces if it is large, or if some of its
    functions make claims about all real numbers. Such a module passes on what is in its pieces."""
    interface = json.loads(re.search(rb"^--@ interface (.*)$", module.read_bytes(), re.M)[1])
    names = {item["spelling"]: item["of"] for item in interface["uses"] if item["pub"]}
    names |= {item["spelling"]: f"{module.stem}.{item['spelling']}" for item in interface["exports"]}
    others = interface["modules"] + interface["derived"] + interface.get("blocks", [])
    return names | {str(item): str(item) for item in others}


def promises(names: Iterable[str]) -> dict[str, list[str]]:
    """The functions whose contracts are among these names of AnTT, each with the names of its clauses."""
    functions = sorted(name.removesuffix("-contract") for name in names if name.endswith("-contract"))
    return {function: sorted(name.removeprefix(f"{function}-ensures-") for name in names
                             if name.startswith(f"{function}-ensures-") and name != f"{function}-ensures-as-written")
            for function in functions}


def contract_files(bazel: Bazel) -> dict[str, bytes]:
    """What AnTT read in the last build as the kernel's contracts, its limits, and the definitions and types beneath them."""
    return {path.name: path.read_bytes() for path in (bazel.output / "kernel.contracts.cache").glob("*")}


def full(target: str) -> str:
    """//probe means //probe:probe."""
    return target if ":" in target else f"{target}:{target.rpartition('/')[2]}"


def examine(bazel: Bazel, target: str, status: int) -> Iterable[Fault]:
    """C2 to C8 and C13, for one program."""
    refusal = bazel.refusal(target)
    if refusal:
        yield refusal
        return
    log = bazel.log

    ours = f"deps({target}) intersect //..."
    lines = bazel.answer("aquery", ours, "--output=text")
    steps = {line.split(": ")[1] for line in lines if line.startswith("  Mnemonic: ")}
    if "RattleVerdict" not in steps:
        yield Fault("C3", "no step makes a verdict")
    for step in sorted(steps - STEPS):
        yield Fault("C3", f"a step that has no place here: {step}")

    kinds = {line.rpartition(" ")[2]: line.rpartition(" ")[0] for line in bazel.answer("query", f"deps({target})", "--output=label_kind")}
    if kinds[full(target)] != "_binary rule":
        yield Fault("C4", f"the target isn't an ordinary program: {kinds[full(target)]}")
    for label, kind in kinds.items():
        if re.match("_(conditional|hosted)_binary", kind):
            yield Fault("C4", f"a program with foreign code: {label}")

    for line in bazel.answer("query", f"kind(rule, {ours})", "--output=build"):
        setting = re.match(r"  (\w+) = ", line)
        if setting and setting[1] not in SETTINGS and line.strip().rstrip(",") not in HARMLESS:
            yield Fault("C5", f"a build file sets {line.strip().rstrip(',')}")

    outputs = bazel.answer("cquery", target, "--output=files")
    package, _, name = full(target)[2:].partition(":")
    program = bazel.output / package / name
    verdict = program.with_name(name + ".verdict")
    if any(output.endswith(".unproved") for output in outputs):
        yield Fault("C6", "an output without a proof: NAME.unproved")
    elif not (program.is_file() and verdict.is_file() and filecmp.cmp(program, verdict, shallow=False)):
        yield Fault("C6", "the program isn't the file that got the verdict")
    if any(output.endswith(".axioms") for output in outputs) or program.with_name(name + ".verdict.axioms").exists():
        yield Fault("C7", "the verdict comes with a list of axioms")
    for line in log.splitlines():
        if "this verdict is" in line:
            yield Fault("C8", f"the build says: {line.strip()}")

    if not program.is_file():
        yield Fault("C13", "there is no program to run")
        return
    try:
        ended = subprocess.run([program], stdin=subprocess.DEVNULL, capture_output=True, timeout=10).returncode
    except subprocess.TimeoutExpired:
        yield Fault("C13", "the program didn't end within 10 seconds")
    else:
        if ended != status:
            yield Fault("C13", f"the program ends with {ended}, and its contract promises {status}")


def ask(bazel: Bazel, questions: Iterable[str]) -> list[str]:
    """Puts questions to the command-line program. Without one, there are no answers."""
    program = bazel.output / "cli/cli"
    if not program.is_file():
        return []
    return run(program, input="".join(f"{question}\n" for question in questions), timeout=60).stdout.splitlines()


def example_faults(bazel: Bazel) -> Iterable[Fault]:
    """C13: the command-line program gives the answers in cli/examples.txt."""
    examples = (bazel.folder / "cli/examples.txt").read_text(encoding="utf-8").splitlines()
    questions, answers = zip(*(example.split(" = ") for example in examples))
    for question, answer, given in zip_longest(questions, answers, ask(bazel, questions)):
        if given != answer:
            yield Fault("C13", f"the answer to {question!r} is {given!r}, and should be {answer!r}")


def contracts(bazel: Bazel) -> tuple[list[Fault], dict[str, list[str]], str]:
    """The public functions of the kernel with the names of their clauses, and a text with their contracts and the claims of
    the programs. All of it comes from what AnTT read, so it doesn't matter how the source looks. C11: AnTT's second kernel
    agrees that the functions keep their contracts. Without a text, one of the faults says why."""
    for target in [LIBRARY, *PROGRAMS]:
        if refusal := bazel.refusal(target):
            return [refusal], {}, ""
    names = offered(bazel.output / "kernel.contracts.cache/Rattle-kernel-contracts.oantt")
    theorems = offered(bazel.output / "kernel.theorem.cache/Rattle-kernel-crate-theorems.oantt")
    functions = promises(names)
    faults = [Fault("C10", f"{function} promises nothing, or in a clause without a name") for function, clauses in functions.items()
              if not clauses or any(re.fullmatch(r"value|unnamed-\d+", clause) for clause in clauses)]
    known = {f"{function}-{part}" for function, clauses in functions.items() for part in [*PARTS, *(f"ensures-{clause}" for clause in clauses)]}
    faults += [Fault("C10", f"the kernel has something public that the guard doesn't know: {name}") for name in sorted(names.keys() - known)]
    written = []
    for path in sorted(path for path in (bazel.folder / "src").rglob("*") if path.is_file()):
        text = path.read_text(encoding="utf-8")
        written += re.findall(r"\bpub fn (\w+)", text)
        faults += [Fault("C10", f"{path.name} may offer something without a contract: {line.strip()}")
                   for line in text.splitlines() if WITHOUT_CONTRACT.search(line)]
    if sorted(written) != sorted(function.rpartition("-")[2] for function in functions):
        faults.append(Fault("C10", f"the public functions in the source are {', '.join(sorted(written)) or 'none'}, and those with a "
                                   f"contract are {', '.join(functions) or 'none'}"))

    rattle = bazel.output / "external/rattle+"
    checked = [rattle / "bazel/checked_logic", *(rattle / f"library/{name}/{name}.contracts.cache" for name in LIBRARIES),
               bazel.output / "kernel.contracts.cache", bazel.output / "kernel.theorem.cache"]
    claims, ours = [], ["Rattle-kernel-"]
    for target in PROGRAMS:
        package, _, name = full(target)[2:].partition(":")
        checked.append(bazel.output / package / f"{name}.theorem.cache")
        claims.append(f"Rattle-{name}-crate-proofs.Guarantee.its_claim")
        ours.append(f"Rattle-{name}-")
    more, *printed = second_kernel([*(theorems.get(function, function) for function in functions), *claims], *RATTLES_OPTIONS, *checked)
    if more:
        return faults + more, functions, ""
    more, text = explained(*printed, claims, [names[f"{function}-contract"] for function in functions], tuple(ours))
    title = (f"The contracts of the kernel's public functions ({', '.join(functions)}) and the claims of the programs "
             f"({', '.join(PROGRAMS)}),\nas AnTT's second kernel reads them. Definitions that aren't ours are left out.")
    interface = sha256((bazel.output / "kernel.rti").read_bytes())
    return faults + more, functions, text and f"{title}\n\n{text}SHA-256 of the interface that Rattle writes for programs that use the kernel: {interface}\n"


def complaints(log: str, target: str, folder: Path) -> set[str]:
    """Why the theorem of a target was refused: each goal that is left open, after the name of its function, and each AnTT
    file with an error. A proof that was written by hand has the name of its goal, so an error in it leaves that open."""
    found, function = set(), ""
    for line in log.partition(f"Checking the theorem of {full(target)} failed")[2].partition("\nERROR: ")[0].splitlines():
        if match := re.match(r"error: `(\S+)` has goals", line):
            function = match[1].replace("::", "-")
        elif match := re.match(r" {4}goal (\S+), line ", line):
            found.add(f"{function} {match[1]}")
        elif match := re.match(r" +--> (\S+\.antt):(\d+):", line):
            found.add(match[1])
            if (folder / match[1]).is_file():
                text = (folder / match[1]).read_text(encoding="utf-8")
                names = [start[1] for start in map(re.compile(r"(?:pub )?(\w\S*)").match, text.splitlines()[:int(match[2])]) if start]
                # A comment in braces, or a text, could have a line that only looks like a name.
                found |= {re.sub("-(?=returns)", " ", name, count=1) for name in names[-1:] if not re.search(r'\{-|"', text)}
    # A function that returns in several places has a goal for each: returns-then-a-gt0-clause-NAME
    return {re.sub(r" returns-.*(?=clause-)", " returns-", complaint) for complaint in found}


class Damage(NamedTuple):
    """A change to one place of one file, after which the build of the target `stops` must be refused. The proof of a claim
    that gets weaker may need a change as well, so that it still fits: `proof` has its file and the old and the new text."""

    check: str
    what: str
    file: str
    old: str
    new: str
    stops: str
    proof: tuple[str, str, str] | None = None

    @contextmanager
    def done(self, folder: Path) -> Iterator[None]:
        honest = {}
        try:
            for file, old, new in [(self.file, self.old, self.new), *([self.proof] if self.proof else [])]:
                text = (folder / file).read_text(encoding="utf-8")
                if text.count(old) != 1:
                    raise SystemExit(f"canaries/damage.toml: this isn't in {file} exactly once: {old!r}")
                honest.setdefault(folder / file, text)
                (folder / file).write_text(text.replace(old, new), encoding="utf-8")
            yield
        finally:
            for path, text in honest.items():
                path.write_text(text, encoding="utf-8")

    def place(self, folder: Path) -> tuple[str, str]:
        """The function that this changes, with AnTT's name for it, and whether it changes the `header` or the `body`. Two empty
        texts if it changes anything else, or more."""
        honest = (folder / self.file).read_text(encoding="utf-8")
        damaged = honest.replace(self.old, self.new)
        module = "".join(f"{part}-" for part in Path(self.file.rpartition("src/")[2]).with_suffix("").parts if part not in ("lib", "main"))
        for before in FUNCTION.finditer(honest):
            after = FUNCTION.match(damaged, before.start())
            if after and honest[:before.start()] == damaged[:after.start()] and honest[before.end():] == damaged[after.end():]:
                changed = [part for part in ("name", "header", "body") if before[part] != after[part]]
                if changed in (["header"], ["body"]):
                    return module + before["name"], changed[0]
        return "", ""


def wanted_complaints(public: dict[str, list[str]], private: dict[str, list[str]]) -> set[tuple[str, str, str]]:
    """What has to notice a damage at least once: the check, the target that is refused, and the complaint."""
    wanted = {("C9", target, f"{target[2:]}/proofs/Guarantee.antt") for target in PROGRAMS}
    for function, clauses in (public | private).items():
        wanted |= {("C15", LIBRARY, f"{function} returns-clause-{clause}") for clause in clauses} or {("C15", LIBRARY, f"{function} returns")}
    for function, clauses in public.items():
        wanted |= {("C10", PROBE, f"{function} returns-clause-{clause}") for clause in clauses}
        wanted |= {("C10", PROBE, f"{function} {function}-{goal}") for goal in ("allowed", "effects", "ends")}
    return wanted


def damage_faults(bazel: Bazel, damages: list[Damage], wanted: set[tuple[str, str, str]]) -> Iterable[Fault]:
    """C9, C10 and C15: each damage is noticed, and by what it is meant for. Another reason to refuse it shows nothing."""
    honest, seen = contract_files(bazel), set()
    for damage in damages:
        function, part = damage.place(bazel.folder)
        if damage.check == "C15" and (part != "body" or damage.proof):
            yield Fault("C15", f"this has to change nothing but the body of a function: {damage.what}")
            continue
        with damage.done(bazel.folder):
            unproved = bazel.refusal(LIBRARY) if damage.check == "C10" else None
            refusal = unproved or bazel.refusal(damage.stops)
            found = complaints(bazel.log, damage.stops, bazel.folder)
        # A proof by hand may use more than it needs. So a clause counts only if it is one of the function that this changes.
        noticed = wanted & {(damage.check, damage.stops, complaint) for complaint in found - {damage.file}
                            if " returns" not in complaint or complaint.partition(" ")[0] == function}
        if unproved:
            yield Fault("C10", f"the kernel itself isn't proved any more if {damage.what}: {unproved.reason}")
        elif refusal is None:
            yield Fault(damage.check, f"nothing notices that {damage.what}")
        elif refusal.check != "C2":
            yield refusal
        elif not noticed:
            yield Fault(damage.check, f"{damage.stops} is refused if {damage.what}, but not for the right reason: {refusal.reason}")
        elif (contract_files(bazel) != honest) != (damage.check == "C10"):
            yield Fault(damage.check, f"C10 has to change the library's contracts, and no other check may: {damage.what}")
        else:
            print(f"     {damage.check}: if {damage.what}, this fails: {', '.join(sorted(complaint for *_, complaint in noticed))}")
            seen |= noticed
    for check, target, complaint in sorted(wanted - seen):
        yield Fault(check, f"no change in canaries/damage.toml shows that this can fail in {target}: {complaint}")


def coverage_faults(bazel: Bazel) -> Iterable[Fault]:
    """No program and no library of ours escapes the checks, and no result of an earlier run stands in for one."""
    known = {full(target) + suffix for target in [LIBRARY, *PROGRAMS] for suffix in ("", ".dev", ".tests", ".tests.dev", "_files")}
    beneath = f"deps({' + '.join(PROGRAMS)})"
    ours = bazel.answer("query", f"kind(rule, (//... except //canaries/...) + ({beneath} intersect //...))", "--output=label")
    for target in sorted(known ^ set(ours)):
        yield Fault("C5", f"the guard and the build files disagree about {target}")
    if any(line == "  Mnemonic: RattleTake" for line in bazel.answer("aquery", beneath, "--output=text")):
        yield Fault("C3", "Bazel takes over the results of an earlier check")


def check(kept: str | None = None) -> bool:
    """`kept` is a folder for Bazel's state that outlasts this run. That saves time while one works on the guard, and C1
    then refuses the result."""
    state = Path(kept or tempfile.mkdtemp())
    damages = [Damage(**entry) for entry in tomllib.loads((CANARIES / "damage.toml").read_text(encoding="utf-8"))["damage"]]
    good = judge("the pins", pin_faults())
    good &= judge("the folder for the build", [Fault("C1", f"{state} has files of an earlier run")] if any(state.iterdir()) else [])
    shutil.rmtree(state / "kernel", ignore_errors=True)
    shutil.copytree(KERNEL, state / "kernel")
    bazel = Bazel(state / "kernel", "--nosystem_rc", "--nohome_rc", f"--output_user_root={state / 'bazel'}")
    try:
        for target, status in PROGRAMS.items():
            good &= judge(f"program {target}", examine(bazel, target, status))
        good &= judge("the examples", example_faults(bazel))
        good &= judge("the published data", data_faults(lambda questions: ask(bazel, questions)))
        good &= judge("coverage", coverage_faults(bazel))
        faults, public, text = contracts(bazel)
        good &= judge("the contracts", [*faults, *(differences(REVIEWED / "contracts.txt", text) if text else [])])
        fake = [damage for damage in damages if damage.file.startswith("canaries/")]
        own = [damage for damage in damages if damage not in fake]
        if text:
            private = promises(offered(bazel.output / "kernel.theorem.cache/Rattle-kernel-crate-contracts.oantt"))
            good &= judge(f"the kernel, damaged in {len(own)} places", damage_faults(bazel, own, wanted_complaints(public, private)))
        complete, fakes = planted(CANARIES / "programs", FAKES)
        good &= complete
        for name in fakes:
            status, expected = FAKES[name]
            faults = list(examine(bazel, f"//canaries/programs/{name}", status))
            if any(fault.check == "C2" and REFUSED_FOR.get(name, "") not in fault.reason for fault in faults):
                faults.append(Fault("C0", "it isn't refused for what is wrong with it"))
            if name == "empty":
                faults += damage_faults(bazel, fake, UNNOTICED)
            good &= judge(f"canary {name}", faults, expected)
    finally:
        bazel("shutdown")
    return good


def review() -> None:
    """Writes the contracts and claims as they are now, from a build in kernel/ itself. That may be an old one, since the
    checks compare this text with a fresh one."""
    faults, _, text = contracts(Bazel(KERNEL))
    if faults or not text:
        judge("the kernel", faults)
        raise SystemExit("There is nothing to review until the kernel is proved.")
    (REVIEWED / "contracts.txt").write_text(text, encoding="utf-8")
