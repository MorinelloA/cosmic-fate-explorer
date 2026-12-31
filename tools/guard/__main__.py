"""Says whether the kernel is really proved. It fails if it can't tell.

    python3 tools/guard proofs      the lemmas and the published data, by AnTT alone, and fakes of both
    python3 tools/guard kernel      the program, by Rattle, and the fakes in kernel/canaries/programs
    python3 tools/guard review      writes kernel/reviewed as it should be now. Read the difference before you commit it

`kernel FOLDER` keeps the build in that folder for the next run. That saves time while one works on the guard itself, and
check C1 then refuses the result.

It runs in the toolchain image, since it needs AnTT and Rattle. docs/checks.md explains the checks.
"""

import sys

sys.dont_write_bytecode = True  # The guard would refuse the files that Python writes.

import kernel
import proofs
from common import REVIEWED, pinned_files

sys.stdout.reconfigure(line_buffering=True)  # A build takes minutes, and somebody may be watching.
match sys.argv[1:]:
    case ["proofs"]:
        good = proofs.check()
    case ["kernel", *folder] if len(folder) < 2:
        good = kernel.check(*folder)
    case ["review"]:
        proofs.review()
        kernel.review()
        (REVIEWED / "files.sha256").write_text(pinned_files(), encoding="utf-8")
        sys.exit()
    case _:
        sys.exit(__doc__)
print("\nAll as it should be." if good else "\nThe guard refuses. Look for the lines with BAD.")
sys.exit(0 if good else 1)
