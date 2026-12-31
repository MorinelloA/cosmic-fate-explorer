# What you have to trust

"Proved" in this repository means: accepted by AnTT, the proof checker in [Rattle's repository](https://github.com/anthropics/rattle), at commit `3237c1496bb7566637d2bacf51c67d8c984d4e56`, under the assumptions on this page. If one of them is false, a proved result can be wrong.

## The model

**A proof here is about a model of the universe, and never evidence about the real one.** The model takes these for granted, and no software can prove them:

1. **General relativity**, for a universe that is the same everywhere and in all directions. Then the two Friedmann equations say how its size changes.
2. **Three things that fill it**, and that never turn into each other: radiation, which thins out with the fourth power of the size, matter, with the third, and Λ, which stays as it is. Real neutrinos begin as the first and end as the second. And if dark energy changes over time, nothing here says how the real universe ends.
3. **The numbers that go in.** They come from measurements, with errors. The kernel takes whatever it is given.

## The statements

4. That the definitions in [`kernel/specs/Lib.antt`](kernel/specs/Lib.antt) say what the words next to them say. They stand on AnTT's own definitions of whole and real numbers. [docs/claims.md](docs/claims.md) goes through them with examples. Please read them.

## The proof checker

5. **AnTT's kernel and its elaborator**, the part that decides what a text means. Both are new, nobody outside has audited them, and their authors say that no person has read the kernel line by line. They publish [a record of its faults](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/antt/docs/overview.md). 254 are open, and 8 of those can let a false statement through. They keep longer lists that they haven't published. Six of the eight need an axiom, and we allow none. The other two concern files that AnTT can't look at, and steps that overlap or were skipped, so our checks start from an empty folder and run one build at a time.
6. **AnTT's fast arithmetic on whole numbers**, which the kernel believes without a proof. In proofs about programs, the same goes for its characters and texts.

The lemmas and the proofs of the kernel's functions are checked a second time, by AnTT's other kernel. It was written from the code of the first, so this is no independent check. Its authors say that they have proved its rules consistent, but they haven't published that proof, and it wouldn't cover the fast arithmetic. We don't count on it.

## The compiler

The published results don't rest on this part, since AnTT proves each of them without the kernel, as a theorem of its own. What the kernel answers to your own questions does.

7. **Rattle's front end**, which turns source code into the form that is proved. It isn't verified, and its authors say that it miscompiles some programs without an error.
8. **The definitions** in Rattle's logic, in the contracts of its standard library, and in its models of the x86-64 processor and of Linux. That these models fit real machines is tested and not proved.
9. **The compiler that ran.** We compile it from the source at the pinned commit, and the result has to have the SHA-256 in [`toolchain/SHA256SUMS`](toolchain/SHA256SUMS). Its back end is verified as source code. The executable isn't, and neither is the part that asks AnTT, acts on the answer and writes the program.

## The surroundings

10. Bazel, Rattle's build rules, Rust's compiler, which made AnTT's executable, SHA-256, Docker, Ubuntu's packages in the image, and the machines of GitHub that run the checks and deliver the page.
11. The processor and the operating system. The proofs assume that both do what the models say, that no debugger is attached, and that nothing else writes into the program's memory. Upstream has [the whole list](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL.md).
12. The [guard](docs/checks.md), which looks for ways around a proof, and the workflow that starts it. The guard is a few hundred lines of Python, and it is tested, not proved.

## What no proof here covers

- Whether the kernel finds an answer. It may say no to a true statement, or nothing, and it doesn't promise how close two bounds are.
- Whether the command-line program in `kernel/cli` puts the right numbers to the kernel, and writes its real answer. That is tested with a few examples and with every published result, and none of those depends on it. What is proved is only that its own code never panics, and makes no system calls but to read, and to write to its two outputs.
- Programs that run out of memory or stack. They give no answer, and so no wrong one. The functions of the kernel may not ask for memory at all.
- How long anything takes.
- The page in `web/`. Whether it finds the right tile, and shows each result as it is published, is tested in three browsers. For most ages it also has to put the densities of a universe into the two sums that are proved, and that is tested too. What it labels "Tested" is its own calculation.
- Anything else outside `kernel/`.

Rattle is a research preview. Its authors don't maintain it and ask people not to use it in production. This project is a demonstration, not a safety case.

If a result turns out to be wrong, it is withdrawn in public. See [RETRACTIONS.md](RETRACTIONS.md).
