# Cosmic Fate Explorer

[![checks](https://github.com/MorinelloA/cosmic-fate-explorer/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/MorinelloA/cosmic-fate-explorer/actions/workflows/checks.yml)

Does a universe expand forever, or does it turn back one day? That depends on how much matter and dark energy it has. Cosmic Fate Explorer is a web page where you can move both, and its verdicts come with a proof: a small kernel, written in [Rattle](https://github.com/anthropics/rattle), has confirmed each one. AnTT, the proof checker behind Rattle, has confirmed that the kernel does what it claims, and then each verdict once more without it. The same goes for the bounds that the page gives for the age of a universe, and for the size at which it turns back. Two curves show its size and its expansion rate over time, and another slider goes through it. In grey, a second universe of your choice stands beside it, with a verdict of its own. The curves, and what the page says about a single moment, are calculated and tested, but not proved.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/page-dark.png">
  <img src="docs/page-light.png" alt="The page. On the left, large letters say that a universe with 2 matter and 0 dark energy turns back, above two curves over time: its size, and below that its expansion rate. Both are red while it grows and blue while it shrinks, and next to them is the model with the numbers of the satellite Planck in grey. Under them are a slider for the time and the numbers of that moment: size, expansion rate, temperature and densities. On the right is a map of all universes with two sliders, with a tile for each theorem. Below that, the page says that the grey universe expands forever, and gives its numbers.">
</picture>

**A proof here is about a model of the universe. It is never evidence about the real one.** [TRUST.md](TRUST.md) says what you have to believe all the same.

- Each tile of the map is a theorem about every universe in it, for all real numbers and without an axiom. There are 1192 of them. Where no fate is proved, the map has a gap, and the page says "too close to call".
- Another 7566 theorems have the bounds for ages and turnarounds, for nearly every universe on the map that has one. And one more says that all those that turn back end in a Big Crunch.
- Each number and each verdict on the page has a label: proved, tested, an assumption, or undecided.
- You can take a result with you as text. It has the numbers with their labels, the questions to the kernel, the theorems, the version of the page, and the commands that repeat all of it.
- [Checks](docs/checks.md) refuse a build without a real proof behind it. For each change they also have to catch 18 planted fakes.

## Look at it

The page is at <https://morinelloa.github.io/cosmic-fate-explorer/>. To have it on your own computer, together with the kernel, you need an x86-64 processor (Intel or AMD), Docker with 16 GB of memory, and about 20 GB of free space.

```sh
docker build --tag cosmic-fate .
docker run --rm --init --publish 127.0.0.1:8080:8080 cosmic-fate
```

Then open <http://localhost:8080>. The first command takes about a quarter of an hour, since it builds the kernel together with its proofs. The kernel's program is in the same image, so you can ask about a universe of your own. [claims.md](docs/claims.md) explains the questions.

```sh
docker run --rm cosmic-fate sh -c "echo age 10000000 922 3153000 6846078 65535 | cosmic-fate"
```

## Where to look

| | |
|---|---|
| [`docs/claims.md`](docs/claims.md) | What is claimed, in words and numbers. Start here |
| [`kernel/specs/Lib.antt`](kernel/specs/Lib.antt) | The same as definitions, which is what counts |
| [`kernel/src/lib.rt`](kernel/src/lib.rt) | The kernel, with its contracts |
| [`kernel/lemmas/`](kernel/lemmas), [`kernel/proofs/`](kernel/proofs) | The mathematics behind it, and the proofs about the kernel |
| [`kernel/reviewed/`](kernel/reviewed) | The statements that a person has to read and approve. A change to one of them stops the checks |
| [`kernel/canaries/`](kernel/canaries) | The fakes |
| [`docs/science.md`](docs/science.md) | The equations and their sources, the numbers of the satellite Planck, and what we compared |
| [`data/`](data) | The published results: the map, the ages of two models with the numbers of Planck's team, and bounds for the age and the turnaround of nearly every universe on the map that has one. The kernel has confirmed each of them, and so has AnTT without the kernel |
| [`web/`](web) | The page. In [`propose/`](web/propose) is the untrusted program that picks the questions for the kernel |
| [`validation/`](validation) | A comparison of the results, and of what the page says about random moments, with astropy, with textbooks and with the motion over time |
| [`tools/guard/`](tools/guard) | The checks. [How they work](docs/checks.md) |
| [`toolchain/`](toolchain) | How Rattle and its proof checker AnTT are compiled |

## Check it yourself

On Windows:

```powershell
.\dev.ps1 check    # tries all proofs, in seconds once the container runs
.\dev.ps1 build    # builds the programs with a verdict, about 15 minutes the first time
.\dev.ps1 ci       # does what GitHub does, from nothing
.\dev.ps1 ask 'age 10000000 922 3153000 6846078 65535'    # the age of a universe with Planck's numbers
```

`Get-Help .\dev.ps1 -Detailed` lists the other commands. Elsewhere, the same two jobs are:

```sh
docker run --rm --network none -v "$PWD:/repo:ro" "$(cat toolchain/IMAGE)" python3 tools/guard proofs
docker run --rm --network none -v "$PWD:/repo:ro" "$(cat toolchain/IMAGE)" python3 tools/guard kernel
```

The second one needs 16 GB of memory.

To make the published results again from nothing, byte for byte, to compare them with other people's software, and to try the page in three browsers:

```sh
docker build --target data --output data .
docker build --target validation .
docker build --target browsers .
```

To work on the page, you need Node 26. In `web/`, run `npm ci` and then `npm run dev`.

## Related work

Both halves of this project have company. We know of nothing that joins them: an explorer of universes whose answers come with a machine-checked proof. That rests on a short search in December 2026. If you know of one, please [open an issue](https://github.com/MorinelloA/cosmic-fate-explorer/issues).

**Proofs**

- [Physlib](https://github.com/leanprover-community/physlib/tree/cd4d4e0bf5056da7e13cb1b739535c4a08d4cb39/Physlib/Cosmology/FLRW), a library of physics in the proof assistant Lean, has the Friedmann equations and several exact solutions. It proves that an expanding universe keeps expanding if its curvature isn't positive, its cosmological constant isn't negative and its density is positive. It also proves that a universe of matter alone is two thirds of a Hubble time old. So cosmology in a proof assistant is not new.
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
