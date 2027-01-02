# How the checks work

Rattle refuses a program if its proof doesn't fit. But a build that ends well isn't a proof yet: a setting, an axiom, an old file or an empty contract is enough to get one with nothing behind it. So [`tools/guard`](../tools/guard) looks at every result and asks whether a proof is behind it. If it can't tell, it refuses.

It runs for each push and each pull request, from an empty folder and without a cache. It can't vouch for itself, though, nor for the image that it runs in. So [the workflow](../.github/workflows/checks.yml) first compares the files of both with the reviewed hashes, before it runs any program of this repository.

## The checks

| | Question | How it is answered |
|---|---|---|
| C1 | Does the build start from nothing? | An empty folder, nobody's personal settings, and only the options in [`kernel/.bazelrc`](../kernel/.bazelrc) |
| C2 | Does the build pass? | The exit status for the program itself, never for a trial or for "all targets" |
| C3 | Did Rattle give a verdict? | Bazel lists its steps. One of them has to make the verdict, no unknown step may be among them, and none may take over an earlier result |
| C4 | Is it an ordinary program? | Neither it nor anything below it calls foreign code |
| C5 | Do the build files leave anything out? | They may set names, sources and dependencies. Everything else is refused, such as `proved = False` or `axioms` |
| C6 | Is this the file that got the verdict? | Both are compared byte by byte |
| C7 | Does the verdict rest on axioms? | Rattle would write a list of them next to it |
| C8 | Does the verdict have a condition? | Rattle would print it, though only in a fresh build. So this needs C1 |
| C9 | Does the program claim what we think? | `Guarantee.antt` writes the whole claim out again, and AnTT confirms that it is the same |
| C10 | Would a weaker contract be noticed? | Nothing may be public but functions with a contract, and the source has to have the same ones as AnTT's list. A [probe](../kernel/probe/src/main.rt) states each contract again and proves it from the library's alone. When a clause in the library gets weaker, the library still has to pass, and the same clause has to fail in the probe |
| C11 | Does a second kernel agree? | AnTT comes with two. `antt-core` runs the other one on every lemma and on the proof of every public function. It names the axioms, which have to be none |
| C12 | Did AnTT read everything? | Its report about the lemmas must say `accepted`, with no hole, no axiom, no skipped file, nothing from a cache, and no native code but the arithmetic on whole numbers |
| C13 | Does the program run? | It has to end in time, with the right exit status, which the probe's contract promises. The command-line program also has to give the answers in [`examples.txt`](../kernel/cli/examples.txt) |
| C14 | Is this what was reviewed? | The commit of Rattle, the hashes of its programs, and everything in [`kernel/reviewed`](../kernel/reviewed) |
| C15 | Would a mistake be noticed? | The body of every function gets damaged, also of those that aren't public, and each clause of its contract has to fail at least once |
| C16 | Do these checks work? | The fakes below |
| C17 | Is the published data what the kernel says? | The guard asks the command-line program again about each box of [the map](../data/map.json), the age of each preset, and each tile with [ages](../data/age-map.json) or [turnarounds](../data/turnaround-map.json). The boxes have to cover the map, so none of it can be left out in silence. The other tiles have gaps, and how large these may be is up to the page's tests. AnTT proves each of these results without the kernel, as a theorem of its own |

C11 is a second look, not an independent one, since one kernel was written from the code of the other. For a function, it takes the contracts of Rattle's standard library as given and doesn't repeat their proofs.

## The fakes

The guard also has to catch planted fakes, like the canary that a miner takes along. Each of them has to be caught by exactly the checks in this table. If another check finds something, or one of these doesn't, the guard refuses. It also refuses if a fake is missing, or if Rattle refuses one for a slip in an import instead of its fault.

| Fake proof | What is wrong | Caught by |
|---|---|---|
| [`cached`](../kernel/canaries/proofs/cached) | The result comes from a cache | C12 |
| [`classical`](../kernel/canaries/proofs/classical) | Rests on an axiom that the project file allows | C11, C12 |
| [`hole`](../kernel/canaries/proofs/hole) | 2 = 3, with a hole for a proof | C11, C12 |
| [`lib_only`](../kernel/canaries/proofs/lib_only) | AnTT was asked about one file, and the false claim is in another | C11, C12 |
| [`missing`](../kernel/canaries/proofs/missing) | The claim is gone | C11 |
| [`more_native`](../kernel/canaries/proofs/more_native) | Believes more native code than agreed | C12 |
| [`own_axiom`](../kernel/canaries/proofs/own_axiom) | 2 = 3, as an axiom of its own | C11, C12 |
| [`weakened`](../kernel/canaries/proofs/weakened) | The claim was replaced by one that says nothing | C14 |
| `false_data`, which the guard makes itself | The published data, but its last result is false: universes that turn back at today's size | C11, C12 |

| Fake program | What is wrong | Caught by |
|---|---|---|
| [`classical`](../kernel/canaries/programs/classical) | Its claim rests on an axiom | C5, C7, C8 |
| [`empty`](../kernel/canaries/programs/empty) | Its contracts are true and say nothing | C15 |
| [`endless`](../kernel/canaries/programs/endless) | Never ends, and so keeps any promise about its result | C13 |
| [`false_claim`](../kernel/canaries/programs/false_claim) | Its claim is false | C2 |
| [`foreign`](../kernel/canaries/programs/foreign) | Believes a false contract of a C function | C3, C4, C5, C7, C8, C13 |
| [`hole`](../kernel/canaries/programs/hole) | Its proof has a hole | C2 |
| [`left_out`](../kernel/canaries/programs/left_out) | A library that leaves a false claim unproved | C3, C4, C5, C6, C13 |
| [`own_stack`](../kernel/canaries/programs/own_stack) | Its verdict holds only for one size of the stack | C5, C8 |
| [`unproved`](../kernel/canaries/programs/unproved) | Its build file asks for no proof | C3, C5, C6, C13 |

C9, C10 and C15 are tried out on the kernel itself. The guard makes each change in [`damage.toml`](../kernel/canaries/damage.toml) in a copy, one at a time, and looks at what fails. A damaged body has to break a clause of its own contract, a weaker contract the same clause in the probe, and a weaker claim its `Guarantee.antt`. If the build stops for any other reason, or if a clause of another function fails, that doesn't count. A damage for C15 may touch nothing but the body of one function. The guard takes the list of functions and clauses from what AnTT read, and refuses if one of them never failed.

C17 has no fake here. The guard's own tests give it wrong data instead. They also make sure that every published result is among the theorems that AnTT gets.

## What gets reviewed

`kernel/reviewed` holds what a person has to read and agree to:

- `statements/` has one file for each published lemma, with the text that AnTT's second kernel read, and one hash for all definitions beneath it, down to the real numbers.
- `contracts.txt` has the contract of each public function and the claim of each program, as AnTT's second kernel read them, with every definition of ours beneath them. So it doesn't matter how the source looks. It ends with two hashes: one for all definitions beneath, and one for the interface that Rattle writes for other programs, with the names and types of all that is public.
- `files.sha256` has the hashes of the other files that decide what a passed check means: the definitions, the claims of the programs, the source of the probe and of the command-line program with its examples, the build files, the fakes, the presets, the guard, the toolchain and the workflows. A new file in one of their folders belongs to them until the guard is told otherwise. A link is refused, since it could stand for something that nobody reviewed.

Only a short list of characters may stand in all of these, so that nothing in them is invisible.

Proofs and the bodies of the kernel's functions aren't in there. They may change freely, since the provers refuse a wrong one.

Neither is [claims.md](claims.md), the page that explains the claims. What it quotes has to be the same as in the source, its examples the same as in `examples.txt`, and its theorems have to be in our lemmas or among those that the guard writes. A test of the guard compares them. Whether the words next to the quotes are right is for its readers to say.

When a statement changes, the checks fail until `.\dev.ps1 review` has written these files again. The difference is then part of the commit, where it can't be missed. In a pull request it needs the owner's review. For the owner's own pushes, the job `approve` stops and shows the difference until the owner approves it. That is a pause to read it again, not a second pair of eyes.

To publish another lemma, add an empty file with its full name to `statements/`, and then run `.\dev.ps1 review`. Of our own definitions, a published statement may only mention an `abbrev`, a `data` or a `record`, since the text shows no others in full.

## Ways to a green build without a proof

These come from the documentation and the source of Rattle and AnTT, and from trying them.

| Way | Caught by |
|---|---|
| A hole in a proof, which a trial build or `--allow-holes` lets through | C2, C11, C12 |
| A trial (`NAME.dev`, `--trial`, `--only`) taken for a build | C2, C3 |
| `proved = False`, `unproved` or `proves_on_build = False` in a build file | C3, C5, C6 |
| The compiler run by hand with `--unproved` | C3, C6 |
| Asking Bazel for less: other output groups, no validations, a pattern that skips targets | C2, C6, C14 |
| Commands that prove nothing and end well, such as `antt info` | C3, C12 |
| Tests that run nothing | C3, C13 |
| Excluded middle or choice as an axiom | C5, C7, C8, C11, C12 |
| An axiom of our own, allowed by a build file or a project file | C5, C7, C11, C12 |
| C functions, whose contracts are axioms | C3, C4, C5, C7, C8 |
| Code that is handed to a C program | C4 |
| More native code than agreed, in a lemma | C12 |
| A cache, or files of an earlier build | C1, C12 |
| `--define checked=take`, which takes over earlier results | C1, C3, C14 |
| Another compiler, another library, or build files with a trick | C14 |
| A contract that is empty or too weak | C9, C10, C15, and a reader |
| A clause that seems able to fail, but only because its proof leans on another function that was damaged | C15 |
| A contract that means something else because code was changed, such as the value of a constant | C14 |
| A public function that is hard to see in the source, or that no program with a verdict uses | C10, C14 |
| A public function whose contract is in another piece, since Rattle cuts a large list of contracts in several | C10 |
| Something public without a contract, such as a function in a `static` | C10, C14 |
| A function that an attribute leaves out of the build | C10 |
| A function with a name for programs in C | C10 |
| A link to something that nobody reviews | C14 |
| A guard that was changed to say yes | The workflow, before the guard starts |
| A library or a program that the guard wasn't told about | C5 |
| A function that gives up for lack of memory instead of answering | C2, C10 |
| A `main` that promises nothing | C9 |
| A command-line program that asks something else, or writes another answer | C13, in part |
| A program that never ends, or that runs out of stack at once | C9, C13 |
| A verdict for other settings, such as a larger stack | C5, C8 |
| A claim that somebody weakens later | C14 |
| Data that the kernel never confirmed, or that belongs to another contract | C17 |
| A place on the map that is left out in silence | C17 |
| A fault in the part of Rattle that reads the source. Proofs are about its output | C13, in part |

## The page and what it shows

Two more jobs of the workflow say nothing about the proofs, but about what becomes of them:

- `page` tests the code of the page and tries the page itself in Chromium, Firefox and WebKit, the engine of Safari. There, each number and each verdict needs a label that says where it comes from. All of it has to work with the keyboard alone and on a screen 320 pixels wide, an accessibility scan may find nothing, and the page may ask no other site for anything. Each number in the text that the page offers to copy has to stand on the page too, with the same label. That is tried with 500 random universes.
- `results` makes the data again from nothing and compares it byte by byte. Then it compares the results with other software and with textbooks. [science.md](science.md) has the list.

If the page's own calculation ever gives another fate than the proof, the page shows the proved one and says that something is wrong with the other.

Once all jobs are green, and any change to a statement is approved, the job `publish` puts the page online. It takes the very files that the three browsers tried, and runs no code of this repository.

## What no check can do

The guard knows only plain functions so far. It refuses a kernel with macros, with types of its own (even private ones) or with a public constant, `static` or `const fn`, because it couldn't show a reader what they mean. It also refuses attributes that it doesn't know, and a function inside another one.

No program can tell that a contract says too little for what a web page makes of it. C15 only shows that the proof of each clause no longer fits a damaged body. If a person wrote that proof, another one might still have fitted. So the clause can say less than it seems to, or nothing. That's why [`kernel/specs/Lib.antt`](../kernel/specs/Lib.antt) is short, and why [claims.md](claims.md) takes it apart.

Rattle's proofs allow any call to run out of stack. C13 would notice that only for the few questions of the probe and the examples. Such a function gives no answer, and so no wrong one.

The workflow is a file in this repository as well. Whoever may change it can switch all of this off, and only a look at the changed files shows that.

What has to be trusted even if every check passes is in [TRUST.md](../TRUST.md).
