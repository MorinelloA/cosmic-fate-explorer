# What the kernel claims

The kernel has three functions. Two of them can confirm a fate: that every universe in a whole range expands forever, or that every one turns back. The third gives two bounds for the age of a universe. Each comes with a contract, a sentence in the language of the proof checker, and the proof checker has confirmed that the function keeps it.

All of this is about a model of the universe, and never about the real one.

A proof is worth no more than the sentence that it proves. So this page takes the sentences apart: what each letter is, who chooses it, and what comes out for real numbers. The definitions are in [`kernel/specs/Lib.antt`](../kernel/specs/Lib.antt), about forty lines, and the contracts in [`kernel/src/lib.rt`](../kernel/src/lib.rt).

## Who asks, and who answers

An ordinary program picks the numbers and asks. The kernel answers with a yes or a no, and for an age with two bounds or with nothing.

Only a **yes** and the **bounds** of an age are claims. A no, or nothing, claims nothing at all: it can mean "this is false", and it can mean "I couldn't tell". So a bad question gets a useless answer, but never a wrong one.

You don't have to trust the program's choice of numbers. But you do rely on it to show each answer next to the numbers that it asked about.

## A universe is three numbers

| Letter | What it is | The model that Planck's team fitted to our universe [3] |
|---|---|---|
| `r` | How dense radiation is today, that is light and other fast particles | 0.0000922 |
| `m` | How dense matter is today, the dark kind included | 0.3153 |
| `l` | How dense Λ is, the cosmological constant. That is the simplest kind of dark energy. It may be negative | 0.6846078 |

They are fractions of the critical density, at which space is flat. What is missing from 1 is curvature. The sum may also be above 1, and then space is curved the other way.

In the last column nothing is missing, because that model takes space to be flat. So `l` is what `r` and `m` leave of 1. The radiation is the light of the cosmic background and three kinds of neutrinos. The light is at 2.7255 kelvin ([1], Eq. 22.62), which makes 0.0000545. The neutrinos are counted as if they had no mass ([1], Eq. 22.51 and the text below it).

- The **size** `a` of a universe is 1 today. At size ½, the galaxies were half as far apart. It isn't a diameter, since a universe may well be infinite. Astronomers write 1/(1 + z), with the redshift z.
- **Times** are in Hubble times, the unit in which today's expansion rate is 1. So every universe here is expanding today. How long a Hubble time is depends on a measurement that the kernel never sees: 14.516 billion years if the Hubble constant is 67.36 km/s per megaparsec, as Planck has it.

## The equations

These are the definitions that the claims rest on. Each stands for one equation of the textbooks. There, a′ is how fast the size grows, and a″ how fast that changes.

| In `Lib.antt` | In words | The equation | Where from |
|---|---|---|---|
| `E² r m l a` | The square of the expansion rate E at the size `a`. That rate is how fast the size grows, divided by the size | E² = (a′/a)² = r/a⁴ + m/a³ + (1 − r − m − l)/a² + l | The first Friedmann equation, [1] Eqs. 22.8 and 22.26, [2] Eqs. 29 to 31 |
| `acceleration r m l a` | How fast that growth speeds up, again divided by the size. Below zero, it slows down | a″/a = l − m/(2a³) − r/a⁴ | The second Friedmann equation, [1] Eq. 22.9, with the same densities. [1] Eq. 22.22 has today's value, with the other sign |
| `Takes r m l from to time` | Growing from the size `from` to the size `to` takes this time. A small step da takes da/a′, and a′ is a E(a) | time = ∫ da / (a E(a)) | [2] Eq. 36. For the age, also [1] Eq. 22.29 |

This is how they look in the language of the proof checker. A table further down explains the symbols.

```agda
abbrev pub E² : (r m l a : ℝ) → 𝟘 < a → ℝ
E² r m l a pos = let i = inv a (inr pos) in r * i ^ 4 + m * i ^ 3 + (𝟙 - r - m - l) * i ^ 2 + l
```

```agda
abbrev pub acceleration : (r m l a : ℝ) → 𝟘 < a → ℝ
acceleration r m l a pos = let i = inv a (inr pos) in l - ½ * (m * i ^ 3) - r * i ^ 4
```

```agda
pub record Takes (r m l from to time : ℝ) : Type 1 where
  pub pace : ℝ → ℝ
  pub is : (a : ℝ) (pos : 𝟘 < a) → In from to a → a * sqrt (E² r m l a pos) * pace a ≡ 𝟙
  pub steady : Uniform from to pace
  pub order : from ≤ to
  pub adds_up : ∫ from to pace order steady ≡ time
```

In `Takes`, `pace a` is the time per size at the size `a`. The line `is` says that this is 1/(a E(a)), and `adds_up` that all of it adds up to `time`. The line `is` also rules out that the expansion stops on the way, because then E would be 0, and 0 times something is never 1. The same goes for a size at which E² is below 0, which means that the universe can't have this size: the library's root of a negative number is 0. At size 0 the line asks nothing, since 1/0 makes no sense. There `pace` only has to be continuous.

The other symbols:

| AnTT | In words |
|---|---|
| `(r m l a : ℝ) → 𝟘 < a → ℝ` | This takes four real numbers and a proof that `a` is above 0, and it gives a real number |
| `(x : ℝ) → …` | In a claim: for every real number `x`, … |
| `(x : ℝ) × …` | There is a real number `x` such that … |
| `A → B`, `A × B` | If `A` then `B`; `A` and `B` |
| `a ≡ b` | `a` equals `b` |
| `ℕ`, `ℤ`, `ℝ` | The whole numbers from 0 on, all whole numbers, and the real numbers |
| `<ₙ` | The same as `<`, for whole numbers |
| `matter.0`, `matter.1` | The two ends of the range `matter` |
| `𝟘`, `𝟙`, `½` | The real numbers 0, 1 and ½ |
| `inv a (inr pos)` | 1/a. `pos` is the proof that `a` is above 0 |
| `sqrt` | The square root |
| `rat (n // unit)` | The fraction n/unit, as a real number |
| `In low high x` | `x` is at least `low` and at most `high` |
| `Uniform from to pace` | `pace` is uniformly continuous from `from` to `to`, as an integral needs it |
| `abbrev` | A shorthand. It means what stands on the right, no more and no less |
| `record` | A list of things that must all be there |
| `Type 1` | Here: this is a claim, not a number |
| `ensures claim { … }` | What the function promises. There, `result` is its answer |
| `specs.` | What follows is defined in `Lib.antt` |

## A box of universes

Nobody knows the three numbers exactly. So a question about a fate is about a whole box of universes, given by whole numbers. With `unit` = 10000, `matter` = (3000, 3300) means "m is at least 0.30 and at most 0.33".

```agda
abbrev pub fraction : ℕ → ℕ → ℝ
fraction n unit = rat (n // unit)

abbrev pub signed : ℤ → ℕ → ℝ
signed n unit = fraction (positive_part n) unit - fraction (negative_part n) unit
```

Both stand for n/unit. The second one also takes a number below 0, for Λ.

```agda
abbrev pub Everywhere : (fate : (r m l : ℝ) → Type 1) (unit : ℕ) (radiation matter : ℕ × ℕ) (lambda : ℤ × ℤ) → Type 1
Everywhere fate unit radiation matter lambda =
    (0 <ₙ unit)
    × (fraction radiation.0 unit ≤ fraction radiation.1 unit)
    × (fraction matter.0 unit ≤ fraction matter.1 unit)
    × (signed lambda.0 unit < signed lambda.1 unit)
    × ((r m l : ℝ)
      → In (fraction radiation.0 unit) (fraction radiation.1 unit) r
      → In (fraction matter.0 unit) (fraction matter.1 unit) m
      → signed lambda.0 unit ≤ l → l < signed lambda.1 unit
      → fate r m l)
```

The first line says that the unit isn't 0, and the next three that the box isn't empty. Without them, a claim about every universe in the box would be true for the wrong reason, as `[].every(…)` is true in JavaScript. The rest says: whatever `r`, `m` and `l` in the box, that universe has the fate.

The upper end of `l` doesn't belong to the box. That matters at Λ = 0: a universe with `r` + `m` of at most 1 still expands forever there, and turns back for every `l` below. With this rule, boxes can meet at 0. In the tables on this page, "from 0 to 1" includes the 1, and "from 0 up to 1" leaves it out.

## `expands_forever`

```rust
    ensures claim { result ≡ true → specs.Everywhere specs.ExpandsForever unit radiation matter lambda }
```

In words: **if the answer is yes, then every universe in the box expands forever.** This is what "forever" means:

```agda
pub record ExpandsForever (r m l : ℝ) : Type 1 where
  pub reaches : (size : ℝ) → 𝟙 ≤ size → (time : ℝ) × Takes r m l 𝟙 size time
  pub lasts : (time : ℝ) → 𝟘 ≤ time → (size : ℝ) × Takes r m l 𝟙 size time
```

`reaches`: name any size from today's on, however large, and there is a time at which the universe has it. `lasts`: name any time from today on, and the universe has a size then. The first alone would allow a universe that grows without limit and then is over, as in a Big Rip.

| | |
|---|---|
| `unit`, `radiation`, `matter`, `lambda` | The box. Whoever asks chooses it |
| `hint` | Three numbers that help the kernel to see it. Whoever asks looks for them. They don't occur in the claim, so a bad hint can turn a yes into a no, and nothing else |

To find a hint, take the cube root of m/(2l), with the largest `m` and the smallest `l` of the box. Without radiation, that is the size at which the growth begins to speed up. Round it down to a fraction c/d, and the hint is (c, 0, d). That nearly always works, but close to the border between the fates the fraction has to be fine. Where `l` starts at 0, and in many other boxes, (0, 0, 1) is enough.

| Box | Hint | Answer |
|---|---|---|
| `r` from 0 to 0.0001, `m` from 0.30 to 0.33, `l` from 0.67 up to 0.70. Planck's universe is in it | (0, 0, 1) | yes |
| `r` = 0, `m` from 1 to 2, `l` from 0.1 up to 1 | (0, 0, 1) | no |
| The same box | (2, 0, 1) | yes. So the no above was only a poor hint |
| `r` = 0, `m` = 2, `l` from 0 up to 1 | any | no. The universe with `l` = 0 turns back at the size 2, and a yes would claim that it doesn't |

## `turns_back`

```rust
    ensures claim { result ≡ true → specs.Everywhere specs.TurnsBack unit radiation matter lambda }
```

In words: **if the answer is yes, then every universe in the box stops expanding and turns back.** That means:

```agda
pub record TurnsBack (r m l : ℝ) : Type 1 where
  pub turnaround : ℝ
  pub larger : 𝟙 < turnaround
  pub limit : ℝ
  pub reaches : (size : ℝ) → 𝟙 ≤ size → size < turnaround → (time : ℝ) × Takes r m l 𝟙 size time × (time ≤ limit)
  pub stops : (pos : 𝟘 < turnaround) → E² r m l turnaround pos ≡ 𝟘
  pub slows_down : (pos : 𝟘 < turnaround) → acceleration r m l turnaround pos < 𝟘
```

There is a size, the `turnaround`, larger than today's. The universe reaches every size between the two, and none of them takes longer than some fixed `limit`. So it gets to the turnaround, and doesn't creep towards it forever. `Takes` can't say that itself, since E is 0 there. At the turnaround, the universe is like a ball at the top of its flight: the growth has stopped, and the acceleration points back. So it begins to shrink.

The hint is a fraction p/q here, a guess at a size that none of these universes reaches. It has to be at least 3/2, and shouldn't be much larger than the turnaround. It doesn't occur in the claim either. If every `l` in the box is below 0 and `r` + `m` at most 1, the kernel needs no hint.

| Box | Hint | Answer |
|---|---|---|
| `r` = 0, `m` = 2, `l` from −1 up to 0 | (2, 1) | yes |
| The same box | (1, 1) | no. The hint is wrong, since they all get larger than 1 |
| `r` from 0 to 0.0001, `m` from 2.875 to 3, `l` from 0 up to 0.125 | (59, 32) | yes |

## Universes with neither fate

With matter 3.2 and no radiation, a universe expands forever if Λ is above 0.2, and turns back if it is below. With exactly 0.2 it does neither. It creeps towards the size 2 forever and never gets there, because the expansion rate and the acceleration would both be 0 at that size. Without radiation, each amount of matter above 1 has one such Λ.

[2] counts these universes as expanding forever, in Eq. 34. Here they don't count, since they never get beyond a certain size. So if a box has one of them in it, the kernel can't say yes to either question.

## `age`

```rust
    ensures claim { (low high : ℕ) → result ≡ Some (low, high) → specs.AgeBetween unit radiation matter lambda low high }
```

In words: **if the answer is a pair of numbers, then the universe has an age, and it lies between them**, in billionths of a Hubble time. This is about one universe and not about a box: `r` is `radiation`/`unit`, and so on.

```agda
abbrev pub AgeBetween : (unit radiation matter : ℕ) (lambda : ℤ) (low high : ℕ) → Type 1
AgeBetween unit radiation matter lambda low high =
    (0 <ₙ unit)
    × (age : ℝ) × Takes (fraction radiation unit) (fraction matter unit) (signed lambda unit) 𝟘 𝟙 age
    × In (fraction low 1000000000) (fraction high 1000000000) age
```

The age is the time that it took to grow from size 0 to size 1. That it exists is part of the claim: some universes were never at size 0.

`strips` says into how many pieces the kernel cuts the integral. More of them bring the two bounds closer together. With too few there is no answer: Planck's universe needs 105. Nor is there one if `unit` is above 16777216.

| Universe | Strips | Answer |
|---|---|---|
| Planck's: `unit` = 10000000, `radiation` = 922, `matter` = 3153000, `lambda` = 6846078 | 65535 | 950273094 and 950423079, so between 0.95027 and 0.95043 Hubble times, rounded outwards. With Planck's Hubble constant, that is 13.794 to 13.797 billion years |
| The same | 1000 | 945609092 and 955216038. Also true, and less useful |
| With about 2% less matter, and more Λ instead: `matter` = 3080000, `lambda` = 6919078 | 65535 | 956545186 and 956697606. Both are above the bounds in the first row |
| `r` = 0.0001, `m` = 0.3, `l` = 2 | any | nothing. Going back in time, this universe was never at size 0 |
| `r` = 0, `m` = 1, `l` = 0 | any | nothing, although it has an age, ⅔. The kernel only knows how to compute ages with some radiation |

**The bounds show how exactly the kernel calculates, and not how exactly anybody knows the age of our universe.** They belong to exactly the three numbers in the question. Planck's own result, with the errors of the measurement, is 13.797 ± 0.023 billion years [3]. That range is about twenty times as wide.

What the contract leaves open is how close the bounds are. "Between 0 and a million Hubble times" would keep it as well. We measure the distance instead: for Planck's universe it is 0.00015 Hubble times.

## The map and the two ages

The page draws its map from [`data/map.json`](../data/map.json). On the map is every `m` from 0 to 3, every `l` from −1 up to 3 and every `r` from 0 to 0.0001. An ordinary program cut it into 1755 boxes and looked for a hint for each. The kernel said yes to 1192 of them: 687 expand forever, and 505 turn back. The other 563 are called undecided. They make up 0.07% of the map, along the border between the two fates, and nothing is claimed about them.

Each of the 1192 is confirmed a second time, without the kernel. AnTT proves the same claim from the same lemmas, as a theorem of its own. This is the one for the box with Planck's universe in it:

```antt
pub box_3 : Everywhere ExpandsForever 2560000 (0, 256) (0, 1280000) (pos 1280000, pos 2560000)
```

With the unit 2560000 that is `r` from 0 to 0.0001, `m` from 0 to 0.5, and `l` from 0.5 up to 1. `pos` marks a whole number that isn't below 0. One below 0 is written `negsuc n`, and that means −n − 1.

[`data/ages.json`](../data/ages.json) has the kernel's answers about the ages of two models with the numbers of Planck's team, which are in [science.md](science.md). AnTT proves these a second time as well, and for that it goes through all 65535 strips itself:

```antt
pub age_0 : AgeBetween 10000000 922 3153000 (pos 6846078) 950273094 950423079
```

None of these theorems is stored anywhere. The guard writes them anew from the data each time, see C17 in [checks.md](checks.md).

## How we know that the definitions say what they should

No proof can tell whether a definition means what its author had in mind. But some consequences are easy to compare with a textbook, so we proved a few. They are in [`kernel/lemmas/Meaning.antt`](../kernel/lemmas/Meaning.antt), and their statements in [`kernel/reviewed/statements`](../kernel/reviewed/statements).

| Lemma | What it says |
|---|---|
| `today` | At size 1 the expansion rate is 1, for every universe. So the unit of time is right |
| `same_motion` | Both equations describe the same motion. Whatever moves, the square of its speed changes over the distance by twice its acceleration, and here that square is a²E². So if `E²` is right, `acceleration` is too, with all signs and factors |
| `age_of_matter` | A flat universe with nothing but matter is ⅔ of a Hubble time old, as [1] Eq. 22.19 has it |
| `age_of_radiation` | With nothing but radiation it is ½, as in [1] Eq. 22.18 |
| `turnaround_of_matter` | With matter 2 and nothing else, the expansion ends at exactly twice today's size |
| `one_time` | Growing from one size, not below 0, to another takes only one time. So an age is one number |
| `never_stops` | If growing from one size to another takes some time, then the expansion rate is above 0 at every size between them |
| `not_both` | No universe expands forever and turns back |
| `neither` | The universe with matter 3.2, Λ 0.2 and no radiation has neither fate |

## What is not claimed

- **Anything about the real universe.** The claims are about a model: the same everywhere and in all directions, ruled by general relativity, and filled with three things that never turn into each other. Radiation thins out with the fourth power of the size, matter with the third, and Λ stays as it is. If real dark energy changes over time, the real universe is none of these.
- That the measured numbers are right.
- How large a turnaround is, how long it takes to get there, and what happens afterwards. The claim gives no numbers for `turnaround` and `limit`.
- Whether a universe that expands forever had a Big Bang.
- What a no means, or no answer.
- How long an answer takes, or which questions get one.

[TRUST.md](../TRUST.md) lists what you have to believe even so, and [science.md](science.md) says what stands between the model and our universe.

## Ask the kernel yourself

The [command-line program](../kernel/cli/src/main.rt) puts questions to the kernel, one a line. It is only tested, not proved. With Docker, on Windows:

```powershell
.\dev.ps1 ask 'age 10000000 922 3153000 6846078 65535'
```

The first time, this builds everything, which takes about ten minutes.

A question about a fate has the unit, the two ends of `r`, of `m` and of `l`, and then the hint. A question about an age has the unit, `r`, `m`, `l` and the number of strips.

These are the examples on this page, each with its answer behind the equals sign. The checks put them to the kernel for each change, and compare the answers.

```text
expands_forever 10000 0 1 3000 3300 6700 7000 0 0 1 = yes
expands_forever 10 0 0 10 20 1 10 0 0 1 = no
expands_forever 10 0 0 10 20 1 10 2 0 1 = yes
expands_forever 1 0 0 2 2 0 1 2 0 1 = no
turns_back 1 0 0 2 2 -1 0 2 1 = yes
turns_back 1 0 0 2 2 -1 0 1 1 = no
turns_back 10000 0 1 28750 30000 0 1250 59 32 = yes
expands_forever 10 0 0 32 32 2 3 2 0 1 = no
turns_back 10 0 0 32 32 2 3 2 1 = no
age 10000000 922 3153000 6846078 65535 = 950273094 950423079
age 10000000 922 3153000 6846078 1000 = 945609092 955216038
age 10000000 922 3080000 6919078 65535 = 956545186 956697606
age 10000 1 3000 20000 65535 = none
age 1 0 1 0 65535 = none
```

## Sources

1. K. A. Olive and J. A. Peacock, "Big-Bang Cosmology", in: Particle Data Group, *Review of Particle Physics*, edition of 2026. [PDF](https://pdg.lbl.gov/2026/reviews/rpp2026-rev-bbang-cosmology.pdf)
2. S. M. Carroll, "The Cosmological Constant", *Living Reviews in Relativity* 4, 1 (2001). [doi:10.12942/lrr-2001-1](https://doi.org/10.12942/lrr-2001-1). The equations are numbered as in [arXiv:astro-ph/0004075](https://arxiv.org/abs/astro-ph/0004075)
3. Planck Collaboration, "Planck 2018 results. VI. Cosmological parameters", *Astronomy & Astrophysics* 641, A6 (2020). [doi:10.1051/0004-6361/201833910](https://doi.org/10.1051/0004-6361/201833910)
