# What the kernel claims

The kernel has five functions. Two of them can confirm a fate: that every universe in a whole range expands forever, or that every one turns back. A third confirms at which sizes they turn back. The other two give bounds for ages, one for a single universe and one for a whole range. Each comes with a contract, a sentence in the language of the proof checker, and the proof checker has confirmed that the function keeps it.

One more claim needs no kernel. Every universe that turns back ends in a Big Crunch, if neither its radiation nor its matter is below 0. That is a theorem, and it was proved once for all of them.

All of this is about a model of the universe, and never about the real one.

A proof is worth no more than the sentence that it proves. So this page takes the sentences apart: what each letter is, who chooses it, and what comes out for real numbers. The definitions are in [`kernel/specs/Lib.antt`](../kernel/specs/Lib.antt), about seventy lines without the comments and the imports, and the contracts in [`kernel/src/lib.rt`](../kernel/src/lib.rt).

## Who asks, and who answers

An ordinary program picks the numbers and asks. The kernel answers with a yes or a no, and for ages with two bounds or with nothing.

Only a **yes** and the **bounds** for ages are claims. A no, or nothing, claims nothing at all: it can mean "this is false", and it can mean "I couldn't tell". So a bad question gets a useless answer, but never a wrong one.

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
| `A → ⊥` | `A` is false |
| `ℕ`, `ℤ`, `ℝ` | The whole numbers from 0 on, all whole numbers, and the real numbers |
| `<ₙ` | The same as `<`, for whole numbers |
| `matter.0`, `matter.1` | The two ends of the range `matter`. In the same way, a list of four numbers has the parts `.0` to `.3` |
| `𝟘`, `𝟙`, `½` | The real numbers 0, 1 and ½ |
| `inv a (inr pos)` | 1/a. `pos` is the proof that `a` is above 0 |
| `sqrt` | The square root |
| `rat (n // unit)` | The fraction n/unit, as a real number |
| `In low high x` | `x` is at least `low` and at most `high` |
| `Uniform from to pace` | `pace` is uniformly continuous from `from` to `to`, as an integral needs it |
| `HasDeriv from to f g` | From `from` to `to`, `g` is the derivative of `f`, so it says how fast `f` changes |
| `∥ A ∥₁` | There is an `A`. Which one it is stays open |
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

## `turns_between`

```rust
    ensures claim {
        result ≡ true → specs.Everywhere (specs.TurnsBetween sizes.0 sizes.1) unit radiation matter lambda
    }
```

In words: **if the answer is yes, then every universe in the box turns back, and it does so at a size between two numbers**, in thousandths of today's size. That means:

```agda
pub record TurnsBetween (low high : ℕ) (r m l : ℝ) : Type 1 where
  pub back : TurnsBack r m l
  pub between : In (fraction low 1000) (fraction high 1000) back.turnaround
```

`back` says that the universe turns back, as above, and `between` that the size where it does so is at least `low` and at most `high` thousandths. A universe has only one such size: that is the lemma `one_turnaround`, in the table [further down](#how-we-know-that-the-definitions-say-what-they-should). The two numbers are `sizes`. Whoever asks has to choose them too. But they aren't a hint, since they are part of the claim. The kernel only says whether it can confirm them.

| Box | Sizes | Answer |
|---|---|---|
| `r` = 0, `m` = 2, `l` from −1 up to 0 | 1000 and 2000 | yes. So all of them turn back at no more than twice today's size |
| The same box | 1000 and 1999 | no. It would be false: with `l` just below 0, a universe turns back just below 2 |
| `r` = 0, `m` = 2, `l` from 0 up to 0.001 | 1999 and 2007 | yes |
| The same box | 2000 and 2007 | no, although it is true. The kernel wants to see that every universe still grows at the lower size, and the one with `l` = 0 has just stopped there |

## After the turnaround: the Big Crunch

What comes after the turnaround needs no question to the kernel. It is one theorem:

```antt
pub ends_in_a_crunch : (r m l : ℝ) → 𝟘 ≤ r → 𝟘 ≤ m → TurnsBack r m l → Crunches r m l
```

In words: **every universe that turns back ends in a Big Crunch, if neither its radiation nor its matter is below 0.** Without that condition it would be false. With `r` = −0.5, `m` = 2 and `l` = 0, a universe turns back at 3.73 times today's size. But then it shrinks only to 0.27 and grows again, on and on.

The boxes of the kernel have no such densities. So each yes of `turns_back` says this too, about the whole box, and that is a theorem as well:

```antt
pub all_end_in_a_crunch : (unit : ℕ) (radiation matter : ℕ × ℕ) (lambda : ℤ × ℤ)
    → Everywhere TurnsBack unit radiation matter lambda → Everywhere Crunches unit radiation matter lambda
```

A yes of `turns_between` says it as well, since `back` is a part of that claim.

`Takes` can't follow a universe through its turnaround, since the expansion rate is 0 there. So these definitions follow the size over time:

```agda
pub record History (r m l until : ℝ) (size : ℝ → ℝ) : Type 1 where
  pub speed : ℝ → ℝ
  pub speedup : ℝ → ℝ
  pub moves : HasDeriv 𝟘 until size speed
  pub speeds_up : HasDeriv 𝟘 until speed speedup
  pub today : (size 𝟘 ≡ 𝟙) × (speed 𝟘 ≡ 𝟙)
  pub alive : (time : ℝ) → In 𝟘 until time → 𝟘 < size time
  pub first : (time : ℝ) (now : In 𝟘 until time) → speed time ^ 2 ≡ size time ^ 2 * E² r m l (size time) (alive time now)
  pub second : (time : ℝ) (now : In 𝟘 until time) → speedup time ≡ size time * acceleration r m l (size time) (alive time now)
```

`size time` is the size at that time. Today, the time is 0. `now` is a proof that the time is between today and `until`, and `alive time now` one that the size is above 0, which `E²` and `acceleration` ask for.

| | |
|---|---|
| `moves` | `speed` is how fast the size changes. Below 0, the universe shrinks |
| `speeds_up` | `speedup` is how fast the speed changes. Below 0, the growth slows down, or the shrinking gets faster |
| `today` | Today's size is 1, and so is today's speed |
| `alive` | Up to the time `until`, the size is above 0 |
| `first` | The first Friedmann equation: (a′)² = a² E² |
| `second` | The second one: a″ = a · `acceleration` |

With the first equation alone, a universe could also stop at its turnaround and stay there, since both sides are 0 at that size. The second one rules that out, because the acceleration points back.

```agda
pub record Crunches (r m l : ℝ) : Type 1 where
  pub end : ℝ
  pub size : ℝ → ℝ
  pub history : (time : ℝ) → 𝟘 ≤ time → time < end → ∥ History r m l time size ∥₁
  pub shrinks : (small : ℝ) → 𝟘 < small
      → (time : ℝ) × (𝟘 ≤ time) × (time < end) × ((later : ℝ) → time ≤ later → later < end → size later ≤ small)
  pub only : (until : ℝ) (other : ℝ → ℝ)
      → History r m l until other → (time : ℝ) → In 𝟘 until time → time < end → other time ≡ size time
```

So there is a time `end`, and a size for every time from today until then.

| | |
|---|---|
| `history` | At every time before the end, the universe still has a size above 0, and until then it moves as both equations have it |
| `shrinks` | Name any size above 0, however small. There is a time before the end from which on, until the end, the universe is no larger than that |
| `only` | The two equations allow nothing else. Whatever moves by them, from today's size and speed on, has these same sizes until the end |

About the size at the time `end` itself this says nothing, since the equations make no sense at size 0. Nor does it say when that is. With matter 2 and nothing else, it is 5.7 Hubble times from today, by the formula in textbooks.

"Big Crunch" means just that here: the size goes to 0 within a limited time. On the way, radiation and matter get denser without limit. With Λ below 0, an empty universe ends like this too, but it has nothing in it that could get dense.

Three more theorems test these two definitions: `no_crunch`, `one_end` and `on_time`, in the table [further down](#how-we-know-that-the-definitions-say-what-they-should).

## Universes with neither fate

With matter 3.2 and no radiation, a universe expands forever if Λ is above 0.2, and turns back if it is below. With exactly 0.2 it does neither. It creeps towards the size 2 forever and never gets there, because the expansion rate and the acceleration would both be 0 at that size. Without radiation, each amount of matter above 1 has one such Λ.

[2] counts these universes as expanding forever, in Eq. 34. Here they don't count, since they never get beyond a certain size. So if a box has one of them in it, the kernel can't say yes to either question.

## `age`: one universe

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
| `r` = 0, `m` = 1, `l` = 0 | any | nothing, although it has an age, ⅔. This function needs some radiation. The next one doesn't, but it needs some matter |

**The bounds show how exactly the kernel calculates, and not how exactly anybody knows the age of our universe.** They belong to exactly the three numbers in the question. Planck's own result, with the errors of the measurement, is 13.797 ± 0.023 billion years [3]. That range is about twenty times as wide.

What the contract leaves open is how close the bounds are. "Between 0 and a million Hubble times" would keep it as well. We measure the distance instead: for Planck's universe it is 0.00015 Hubble times.

## `ages`: a box of universes

```rust
    ensures claim {
        (low high : ℤ × ℤ × ℤ × ℤ) → result ≡ Some (low, high)
            → specs.Everywhere (specs.AgeNear low high) unit radiation matter lambda
    }
```

In words: **if there is an answer, then every universe in the box has an age, and it lies between two sums.** The universes in a box don't all have the same age. So the answer isn't two numbers, but twice four of them, and each universe puts its own densities in:

```agda
abbrev pub height : (plane : ℤ × ℤ × ℤ × ℤ) (r m l : ℝ) → ℝ
height plane r m l =
    signed plane.0 1000000 + signed plane.1 1000000 * r + signed plane.2 1000000 * m + signed plane.3 1000000 * l

pub record AgeNear (low high : ℤ × ℤ × ℤ × ℤ) (r m l : ℝ) : Type 1 where
  pub age : ℝ
  pub is : Takes r m l 𝟘 𝟙 age
  pub between : In (height low r m l) (height high r m l) age
```

`is` says that the universe took this time to grow from size 0 to size 1, as in `AgeBetween`. `low` and `high` are four whole numbers each, in millionths. The first counts as it is, and the others are multiplied by `r`, `m` and `l`.

Here is an example. The box has `r` from 0 to 0.0001, `m` from 0.30 to 0.32 and `l` from 0.68 up to 0.70, and `strips` is 64. The answer is

- `low` = (926271, −4050059, −570552, 298032),
- `high` = (927601, −3972770, −569225, 297593).

So every universe in this box is at least 0.926271 − 4.050059 `r` − 0.570552 `m` + 0.298032 `l` Hubble times old, and at most 0.927601 − 3.972770 `r` − 0.569225 `m` + 0.297593 `l`. Planck's universe is in the box. Its numbers make that 0.9500 and 0.9515, rounded outwards. This fits what `age` says about it, 0.95027 and 0.95043.

More of the `strips` bring the two sums closer together, as with `age`. There can be up to 255. How close they are isn't part of the contract either. With 4 strips, the answer for the same box is true too, but by its sums Planck's universe could be anything between −0.92 and 1.55 Hubble times old.

| Box | Strips | Answer |
|---|---|---|
| `r` = 0, `m` = 1, `l` from 0 up to 1 | 100 | (831077, −947686, −174634, 120834) and (839297, −930679, −171220, 118109). For the universe with `l` = 0, these make 0.6564 and 0.6681, and its age is ⅔ |
| `r` = 0, `m` from 0 to 1, `l` from 0 up to 0.5 | 255 | nothing, although each of them has an age, between ⅔ and 1.25. The kernel wants some matter in every universe of the box, and here some have none |
| `r` from 0 to 0.0001, `m` from 0.3 to 0.305, `l` from 1.995 up to 2 | 128 | nothing. None of these was ever at size 0 |

## What is published

### The map

The page draws its map from [`data/map.json`](../data/map.json). On the map is every `m` from 0 to 3, every `l` from −1 up to 3 and every `r` from 0 to 0.0001. An ordinary program cut it into 1755 boxes and looked for a hint for each. The kernel said yes to 1192 of them: 687 expand forever, and 505 turn back. The other 563 are called undecided. They make up 0.07% of the map, along the border between the two fates. For them the map claims no fate. Their ages have bounds all the same, see below.

Each of the 1192 is confirmed a second time, without the kernel. AnTT proves the same claim from the same lemmas, as a theorem of its own. This is the one for the box with Planck's universe in it:

```antt
pub box_3 : Everywhere ExpandsForever 2560000 (0, 256) (0, 1280000) (pos 1280000, pos 2560000)
```

With the unit 2560000 that is `r` from 0 to 0.0001, `m` from 0 to 0.5, and `l` from 0.5 up to 1. `pos` marks a whole number that isn't below 0. One below 0 is written `negsuc n`, and that means −n − 1.

### Two ages

[`data/ages.json`](../data/ages.json) has the kernel's answers about the ages of two models with the numbers of Planck's team, which are in [science.md](science.md). AnTT proves these a second time as well, and for that it goes through all 65535 strips itself:

```antt
pub age_0 : AgeBetween 10000000 922 3153000 (pos 6846078) 950273094 950423079
```

### Ages and turnarounds for other universes

For the universe that you pick, the page looks into two more files. Their tiles aren't those of the map, since they had to be cut in another way.

[`data/age-map.json`](../data/age-map.json) has 5493 tiles, with the kernel's answers to `ages`. In each of them, the two sums are at most 0.3% apart. No contract promises that, but we looked for tiles where it is so, and a test makes sure of it. Besides the universes that had no Big Bang, the tiles leave out some that almost had none, and those with hardly any matter. Of all places of the page's sliders with matter and a Big Bang, that is 1.2%.

[`data/turnaround-map.json`](../data/turnaround-map.json) has 2073 tiles for which the kernel said yes to `turns_between`. The two sizes are at most 5% apart, which a test makes sure of too. Where a universe turns back, 2.5% of the places of the sliders have no such tile. There the turnaround moves too far from one place to the next, or it is beyond 65.535 times today's size, the largest that fits into a question.

AnTT proves each of these tiles without the kernel too. These are the two with Planck's universe and with the one that has matter 2 and nothing else:

```antt
pub tile_1432 : Everywhere (AgeNear (pos 928782, negsuc 4068787, negsuc 563589, pos 291413) (pos 930457, negsuc 3996922, negsuc 561560, pos 290699)) 10000 (0, 1) (2800, 3250) (pos 6250, pos 6850)
```

```antt
pub turn_1588 : Everywhere (TurnsBetween 1989 2072) 10000 (0, 1) (19650, 20100) (pos 0, pos 50)
```

None of these theorems is stored anywhere. The guard writes them anew from the data each time, see C17 in [checks.md](checks.md).

## How we know that the definitions say what they should

No proof can tell whether a definition means what its author had in mind. But some consequences are easy to compare with a textbook, or with another definition, so we proved a few. Most of them are in [`Meaning.antt`](../kernel/lemmas/Meaning.antt), and the last three in [`Endless.antt`](../kernel/lemmas/Endless.antt) and [`Agree.antt`](../kernel/lemmas/Agree.antt). All their statements are in [`kernel/reviewed/statements`](../kernel/reviewed/statements).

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
| `one_turnaround` | A universe that turns back does so at only one size |
| `neither` | The universe with matter 3.2, Λ 0.2 and no radiation has neither fate |
| `no_crunch` | No universe expands forever and ends in a Big Crunch |
| `one_end` | A universe has only one time for its Big Crunch |
| `on_time` | From today on, `Takes` and `History` describe the same motion. If growing from today's size to another one takes some time, then the universe has a history until that time, and in every history that goes that far it has this size at that time. This is for universes whose radiation and matter aren't below 0. It says nothing about ages, since those are about the time before today |

## What is not claimed

- **Anything about the real universe.** The claims are about a model: the same everywhere and in all directions, ruled by general relativity, and filled with three things that never turn into each other. Radiation thins out with the fourth power of the size, matter with the third, and Λ stays as it is. If real dark energy changes over time, the real universe is none of these.
- That the measured numbers are right.
- When a universe turns back, and when it ends. The claims give no numbers for `limit` and `end`.
- What happens in a Big Crunch, or after it. The equations end there.
- Whether a universe had a Big Bang, if the kernel has no bounds for its age.
- What a no means, or no answer.
- How long an answer takes, or which questions get one.

[TRUST.md](../TRUST.md) lists what you have to believe even so, and [science.md](science.md) says what stands between the model and our universe.

## Ask the kernel yourself

The [command-line program](../kernel/cli/src/main.rt) puts questions to the kernel, one a line. It is only tested, not proved. With Docker, on Windows:

```powershell
.\dev.ps1 ask 'age 10000000 922 3153000 6846078 65535'
```

The first time, this builds everything, which takes about a quarter of an hour.

A question about a fate has the unit, the two ends of `r`, of `m` and of `l`, and then the hint. For `turns_between` the two sizes stand in its place, and for `ages` the number of strips. A question about a single age has the unit, `r`, `m`, `l` and the number of strips.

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
turns_between 1 0 0 2 2 -1 0 1000 2000 = yes
turns_between 1 0 0 2 2 -1 0 1000 1999 = no
turns_between 1000 0 0 2000 2000 0 1 1999 2007 = yes
turns_between 1000 0 0 2000 2000 0 1 2000 2007 = no
age 10000000 922 3153000 6846078 65535 = 950273094 950423079
age 10000000 922 3153000 6846078 1000 = 945609092 955216038
age 10000000 922 3080000 6919078 65535 = 956545186 956697606
age 10000 1 3000 20000 65535 = none
age 1 0 1 0 65535 = none
ages 10000 0 1 3000 3200 6800 7000 64 = 926271 -4050059 -570552 298032 927601 -3972770 -569225 297593
ages 1 0 0 1 1 0 1 100 = 831077 -947686 -174634 120834 839297 -930679 -171220 118109
ages 10 0 0 0 10 0 5 255 = none
ages 10000 0 1 3000 3050 19950 20000 128 = none
```

## Sources

1. K. A. Olive and J. A. Peacock, "Big-Bang Cosmology", in: Particle Data Group, *Review of Particle Physics*, edition of 2026. [PDF](https://pdg.lbl.gov/2026/reviews/rpp2026-rev-bbang-cosmology.pdf)
2. S. M. Carroll, "The Cosmological Constant", *Living Reviews in Relativity* 4, 1 (2001). [doi:10.12942/lrr-2001-1](https://doi.org/10.12942/lrr-2001-1). The equations are numbered as in [arXiv:astro-ph/0004075](https://arxiv.org/abs/astro-ph/0004075)
3. Planck Collaboration, "Planck 2018 results. VI. Cosmological parameters", *Astronomy & Astrophysics* 641, A6 (2020). [doi:10.1051/0004-6361/201833910](https://doi.org/10.1051/0004-6361/201833910)
