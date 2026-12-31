"""What both halves of the guard use."""

import hashlib
import re
import subprocess
from pathlib import Path
from typing import Iterable, NamedTuple

REPO = Path(__file__).resolve().parents[2]
KERNEL = REPO / "kernel"
DATA = REPO / "data"
CANARIES = KERNEL / "canaries"
REVIEWED = KERNEL / "reviewed"
RATTLE = Path("/src")

# These files decide what a passed check means, so each of them has to be reviewed. A new file is one of them until this
# says otherwise. The other data is compared with the kernel's answers, but nothing can tell whether a preset is a good copy.
PINNED = [".gitattributes", ".github", "data/presets.json", "kernel", "toolchain", "tools"]
# Proofs and function bodies may change freely, since a wrong one is refused. The contracts in kernel/src are reviewed as
# AnTT reads them, in kernel/reviewed/contracts.txt.
FREE = re.compile(r"kernel/(src/[\w/]+\.rt|(lemmas|proofs|probe/proofs|cli/proofs)/(?!Guarantee\.)[\w/]+\.antt)")
# The guard compares these with a text of its own.
COMPARED = re.compile(r"kernel/reviewed/(contracts\.txt|files\.sha256|statements/[^/]+\.txt)")
# What a reviewed file may consist of, so that nothing in it is invisible. A few of these look alike, such as l and 𝓁.
CHARACTERS = {"\n", *map(chr, range(ord(" "), ord("~") + 1)), *"²½×Λκλᴿ₁ₙℕℝℤ→↔∥∪∫∷≡≤⊔⊤⊥◌⦃⦄𝓁𝟘𝟙"}


class Fault(NamedTuple):
    """One reason not to believe a result, and the check that found it. docs/checks.md explains the checks."""

    check: str
    reason: str


def run(*words: str | Path, **options) -> subprocess.CompletedProcess[str]:
    """Runs a program and keeps what it prints. The caller has to look at the exit status."""
    return subprocess.run([str(word) for word in words], capture_output=True, encoding="utf-8", **options)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def judge(name: str, faults: Iterable[Fault], expected: set[str] = frozenset()) -> bool:
    """Prints what was found in `name`. True if the `expected` checks found something, and no others."""
    faults = list(faults)
    caught = {fault.check for fault in faults}
    listed = lambda checks: ", ".join(sorted(checks, key=lambda check: int(check[1:]))) or "no check"
    if caught == expected:
        print(f"ok   {name}: " + (f"caught by {listed(caught)}, as it should be" if expected else "nothing wrong"))
    else:
        print(f"BAD  {name}: " + (f"should be caught by {listed(expected)}, and {listed(caught)} did" if expected
                                  else f"refused by {listed(caught)}"))
    for number, fault in enumerate(faults):
        # One reason for each check is enough where the checks did their work.
        if caught != expected or fault.check not in {earlier.check for earlier in faults[:number]}:
            print(f"       {fault.check}: {fault.reason[:400]}")
    return caught == expected


def planted(folder: Path, expected: Iterable[str]) -> tuple[bool, list[str]]:
    """Whether each canary is there and no others, and those that are. The guard has its own list, so none can vanish."""
    found, expected = {path.name for path in folder.iterdir()}, set(expected)
    for name in sorted(expected - found):
        print(f"BAD  canary {name}: it is gone from {folder.relative_to(REPO)}")
    for name in sorted(found - expected):
        print(f"BAD  canary {name}: the guard's list doesn't have it")
    return found == expected, sorted(expected & found)


def our_files() -> dict[str, Path]:
    """The files beneath PINNED, and the links, which aren't followed."""
    paths = [path for name in PINNED for path in (REPO / name, *(REPO / name).rglob("*"))]
    return {path.relative_to(REPO).as_posix(): path for path in sorted(paths) if path.is_symlink() or path.is_file()}


def pinned_files() -> str:
    """The present hashes, in the format of `sha256sum`."""
    pinned = {name: path for name, path in our_files().items() if not (FREE.fullmatch(name) or COMPARED.fullmatch(name))}
    return "".join(f"{sha256(path.read_bytes())}  {name}\n" for name, path in pinned.items() if not path.is_symlink())


def pin_faults() -> Iterable[Fault]:
    """C14: the tools are the pinned ones, and the files that decide what a passed check means are the reviewed ones."""
    commit = run("git", "-C", RATTLE, "rev-parse", "HEAD").stdout.strip()
    if f"RATTLE_COMMIT={commit}\n" not in (REPO / "toolchain/Dockerfile").read_text(encoding="utf-8"):
        yield Fault("C14", f"the image has another commit of Rattle: {commit or 'none'}")
    changed = run("git", "-C", RATTLE, "status", "--porcelain")
    if changed.returncode != 0 or changed.stdout:
        yield Fault("C14", f"Rattle's source was changed in the image: {changed.stdout or changed.stderr}")
    programs = run("sha256sum", "--check", "--strict", REPO / "toolchain/SHA256SUMS")
    if programs.returncode != 0:
        yield Fault("C14", f"the programs aren't the pinned ones: {programs.stdout}{programs.stderr}")
    for name, path in our_files().items():
        if path.is_symlink():
            yield Fault("C14", f"{name} is a link, so it can stand for something that nobody reviewed")
        elif not FREE.fullmatch(name) and (others := set(path.read_bytes().decode("utf-8", "surrogateescape")) - CHARACTERS):
            yield Fault("C14", f"{name} has characters that aren't on the guard's list: {ascii(sorted(others))}")
    yield from differences(REVIEWED / "files.sha256", pinned_files())


def differences(reviewed: Path, present: str) -> Iterable[Fault]:
    """C14, for one file of kernel/reviewed."""
    if not reviewed.is_file():
        yield Fault("C14", f"kernel/reviewed/{reviewed.relative_to(REVIEWED)} doesn't exist, so nobody reviewed this")
        return
    before, now = reviewed.read_text(encoding="utf-8").splitlines(), present.splitlines()
    for line in [line for line in before if line not in now]:
        yield Fault("C14", f"reviewed, and gone: {line}")
    for line in [line for line in now if line not in before]:
        yield Fault("C14", f"not reviewed: {line}")
    if before != now and set(before) == set(now):
        yield Fault("C14", f"the lines of {reviewed.name} have another order")
