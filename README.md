# Cosmic Fate Explorer

[![checks](https://github.com/MorinelloA/cosmic-fate-explorer/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/MorinelloA/cosmic-fate-explorer/actions/workflows/checks.yml)

Does the universe expand forever, or does it end? The answer depends on a few measured numbers. This project will let you move them, and its answers will come with a proof: a small kernel, written in [Rattle](https://github.com/anthropics/rattle), checks each one, and a proof checker confirms that the kernel does what it claims.

**Under construction.** There is no web page yet, and nothing about cosmology is proved. What exists is the ground to build on:

- a toolchain that GitHub compiles from its pinned source, and that has to come out with known hashes,
- a kernel with one small function, `at_most`, which compares two fractions, and a proof that its answer is right for the real numbers,
- [checks](docs/checks.md) that refuse a build without a real proof behind it, and 17 planted fakes that they have to catch.

A proof here is about a model of the universe. It is never evidence about the real one. [TRUST.md](TRUST.md) says what you have to believe all the same.

## Where to look

| | |
|---|---|
| [`kernel/specs/Lib.antt`](kernel/specs/Lib.antt) | What is claimed. Start here |
| [`kernel/src/lib.rt`](kernel/src/lib.rt) | The program, with its contract |
| [`kernel/lemmas/`](kernel/lemmas), [`kernel/proofs/`](kernel/proofs) | The mathematics behind it, and the proof about the program |
| [`kernel/reviewed/`](kernel/reviewed) | The statements that a person has to read and approve. A change to one of them stops the checks |
| [`kernel/canaries/`](kernel/canaries) | The fakes |
| [`tools/guard/`](tools/guard) | The checks. [How they work](docs/checks.md) |
| [`toolchain/`](toolchain) | How Rattle and its proof checker AnTT are compiled |

## Try it

You need Docker and about 20 GB of free space. On Windows:

```powershell
.\dev.ps1 check    # tries all proofs, in seconds once the container runs
.\dev.ps1 build    # builds a program with a verdict and runs it, about ten minutes the first time
.\dev.ps1 ci       # does what GitHub does, from nothing
```

`Get-Help .\dev.ps1 -Detailed` lists the other commands. Elsewhere, the same two jobs are:

```sh
docker run --rm --network none -v "$PWD:/repo:ro" "$(cat toolchain/IMAGE)" python3 tools/guard proofs
docker run --rm --network none -v "$PWD:/repo:ro" "$(cat toolchain/IMAGE)" python3 tools/guard kernel
```

The second one needs 16 GB of memory.

## Related work

Both halves of this project have company. We know of nothing that joins them: an explorer of universes whose answers come with a machine-checked proof. That rests on a short search in December 2026. If you know of one, please [open an issue](https://github.com/MorinelloA/cosmic-fate-explorer/issues).

**Proofs**

- [Physlib](https://github.com/leanprover-community/physlib/tree/master/Physlib/Cosmology/FLRW), a library of physics in the proof assistant Lean, has the Friedmann equations and several exact solutions. It proves that an expanding universe keeps expanding if its curvature isn't positive, its cosmological constant isn't negative and its density is positive. It also proves that a universe of matter alone is two thirds of a Hubble time old. So cosmology in a proof assistant is not new.
- [Immler's verified ODE solver](https://doi.org/10.1007/s10817-017-9448-y), in Isabelle/HOL, certifies the numerical part of Tucker's proof about the Lorenz attractor.

**Explorers and calculators.** We saw no claim of a proof in any of these.

- [Solving the Friedman Equation](https://www.jb.man.ac.uk/~jpl/cosmo/friedman.html), from Manchester, draws the history of a universe with the matter and cosmological constant that you pick, and explains which ones recollapse, expand forever or bounce. It is a Java applet, which current browsers don't run.
- [ChronosCosmos](https://github.com/MAYANKKS13/chronos-cosmos) has sliders for matter, dark energy and the Hubble constant, and names a fate.
- [CosmoEJS](https://arxiv.org/abs/1212.4661) compares models with data from real surveys.
- [Ned Wright's calculator](https://arxiv.org/abs/astro-ph/0609593) gives times and distances for a redshift.

**Rattle**

- [RatNES](https://github.com/mikolalysenko/ratnes) is a formal model of the NES console. Any tool may search for a result there, and small proved checkers decide whether it counts. That is the idea here too.
- [Rattle's ray tracer](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/examples/ray_tracer/README.md) is proved from physics over the real numbers down to floating point.

## Licence

[Apache 2.0](LICENSE)
