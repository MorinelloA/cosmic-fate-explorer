# The science behind it

This page is about the model: its equations, the numbers that go into it, what is already known about it, and what we compared our results with. [claims.md](claims.md) is about the proofs, and [TRUST.md](../TRUST.md) about everything that they rest on.

**Every result here is about a model of the universe, and never about the real one.** The last section says what stands between the two.

## The model

The universe is the same everywhere and in all directions, and general relativity rules it. Three things fill it: radiation, matter and Λ, the cosmological constant. We call that **tier A**, established physics. Tier B will be models that fit the data and explain nothing, such as a dark energy that changes over time, and tier C speculation, such as a Big Rip. There is nothing of B or C here yet.

Sizes are compared with today's, so the size `a` is 1 today. Times are in Hubble times, the unit in which today's rate of expansion is 1. The densities `Ωr`, `Ωm` and `ΩΛ` are today's, as fractions of the critical density. On the page they are called radiation, matter and dark energy. What they leave of 1 is the curvature of space, `Ωk = 1 − Ωr − Ωm − ΩΛ`.

| | Equation | Source |
|---|---|---|
| The square of the expansion rate | E²(a) = Ωr/a⁴ + Ωm/a³ + Ωk/a² + ΩΛ | The first Friedmann equation, [1] Eqs. 22.8 and 22.26 |
| The acceleration, divided by the size | a″/a = ΩΛ − Ωm/(2a³) − Ωr/a⁴ | The second one, [1] Eq. 22.9 |
| The time from one size to another | ∫ da / (a E(a)) | [2] Eq. 36, [1] Eq. 22.29 |
| The densities at the size a, as fractions of today's critical density | Ωr/a⁴ for radiation, Ωm/a³ for matter, and ΩΛ, which stays the same | [1] Eq. 22.16 with w = 1/3, 0 and −1, and Eq. 22.11 for the unit |
| The temperature of the background light | T/a, with today's T | [1] below Eq. 22.41 |

The page gives the expansion rate in km/s per megaparsec. That is the Hubble constant times E(a), and it is below 0 while a universe shrinks. Since E is a′/a, it changes by a″/a − E² per Hubble time. So it can fall although the growth speeds up, and then the page says why.

Heat death is no answer of this model. These equations know nothing of entropy. A universe that expands forever may well end that way, but that takes other physics [3].

### The Hubble constant

No fate depends on it. It says how long a Hubble time is: 9.777922 billion years, divided by h. Here h is the Hubble constant, divided by 100 km/s per megaparsec. A year has 365.25 days. With 67.36 that makes 14.516 billion years.

Planck's team derived that value from old light, with this very model [4]. Distances to stars, supernovae and galaxies give 73.50 ± 0.81 [15], and with that a Hubble time has only 13.303 billion years. Nobody knows for certain why the two differ. So take every number of years here as one for the Hubble constant next to it.

On the page, the density of the radiation stays the same if you move the Hubble constant. In our universe it would change, since the temperature of the background light is what was measured.

### The critical density

It is the unit of the densities: 3H²/(8πG), with today's expansion rate H and the constant of gravity G ([1] Eq. 22.11). If everything together has that density, space is flat ([1] Eq. 22.14). Then the geometry from school holds, and the angles of every triangle add up to 180 degrees. With more, space is closed and they add up to more. With less it is open, and they add up to less.

As a mass, it is 1.878 × 10⁻²⁶ h² kg per cubic metre ([1] table 2.1). A hydrogen atom is a proton and an electron, and these two have 1.6735 × 10⁻²⁷ kg together ([1] table 1.1). So it is the mass of 11.22 h² hydrogen atoms per cubic metre: 5.1 with a Hubble constant of 67.36, and 6.1 with 73.50. The page says "5 or 6". That is only a comparison, since most of what fills our universe isn't hydrogen.

### The background light

Today it has 2.7255 ± 0.0006 kelvin ([1] Eq. 22.62). The page takes that number for every universe with radiation, and marks it as an assumption. Light at this temperature has a density of 2.473 × 10⁻⁵ / h², and in our universe the rest of the radiation is neutrinos. With a Hubble constant below about 52, or with a link to a universe with hardly any radiation, the page has less radiation than this light alone would need. The light of such a universe is colder than the page says.

## The numbers of Planck's team

The satellite Planck measured the oldest light that there is. Its team fitted this model to it. The table has the means and the errors from table 2 of [4], where a value is within the error in 68% of the cases.

| | Planck 2018 | Planck 2018 and galaxies |
|---|---|---|
| The column of the table | TT,TE,EE+lowE+lensing | The same, + BAO |
| Hubble constant, in km/s per megaparsec | 67.36 ± 0.54 | 67.66 ± 0.42 |
| `Ωm` | 0.3153 ± 0.0073 | 0.3111 ± 0.0056 |
| `ΩΛ` | 0.6847 ± 0.0073 | 0.6889 ± 0.0056 |
| Age, in billion years | 13.797 ± 0.023 | 13.787 ± 0.020 |

A proof needs exact numbers. Ours are these decimals and nothing else:

| | Planck 2018 | Planck 2018 and galaxies |
|---|---|---|
| Hubble constant | 67.36 | 67.66 |
| `Ωr` | 0.0000922 | 0.0000914 |
| `Ωm` | 0.3153 | 0.3111 |
| `ΩΛ` | 0.6846078 | 0.6888086 |
| Proved bounds of the age, in Hubble times | 0.95027 to 0.95043 | 0.95386 to 0.95402 |
| The same in billion years, by conversion | 13.794 to 13.797 | 13.784 to 13.788 |

- `Ωr` is the background radiation at 2.7255 kelvin and three kinds of neutrinos, counted as if they had no mass: 2.473 × 10⁻⁵ × (1 + 0.2271 × 3.046) / h². The first number is for the light alone ([1] table 2.1), and each kind of neutrino adds 0.2271 times as much ([5] Eq. 23). The team counts 3.046 kinds [4]. That is a little above three, because the neutrinos got some of the heat when electrons and positrons vanished ([1], below Eq. 22.51, which has a newer 3.044).
- `ΩΛ` is what the others leave of 1, since the team's model takes space to be flat.
- Our ages are one to two million years below the team's, and their own error is more than ten times as large. One reason is a light neutrino. The team counts it as matter today, and we count it as radiation too.

The proofs about the fate don't need exact numbers. The tile of the map around both models reaches from 0 to 0.5 for matter and from 0.5 to 1 for Λ. To every side, that is at least 25 times the team's error.

## How a universe can end

- **It expands forever** if nothing ever stops it. Then it reaches every size, and it never ends.
- **It turns back** if the expansion rate falls to 0 while the acceleration points inwards. The way back takes as long as the way there, since E² depends on the size alone. So from today to the end it takes twice the time to the turnaround, plus the age. At the end is the Big Crunch. That it comes is [a theorem](claims.md#after-the-turnaround-the-big-crunch), for every such universe whose radiation and matter aren't below 0.
- **Neither.** Exactly between the two, a universe creeps towards some size forever and never gets there.

Without radiation, the border is known ([6] Eq. 11, [2] Eq. 34). A universe turns back if and only if

- `ΩΛ` < 0, for `Ωm` up to 1,
- `ΩΛ` < 4 `Ωm` cos³( ⅓ arccos((1 − `Ωm`)/`Ωm`) + 4π/3 ), for more matter than that.

Radiation moves the border a little: as much of it as in our universe raises it by 3% at `Ωm` = 1.01, and by 0.03% at `Ωm` = 2. So we use these formulas only as a check. The map holds for each amount of radiation between 0 and 0.0001.

**The curvature of space doesn't decide the fate.** One often reads that a closed universe ends in a Big Crunch and an open one doesn't. That is true only without Λ [7]. On the page, take matter 0.3 and dark energy −0.5: space is open, and the universe turns back. With 2.5 and 0.5 it is closed, and the universe expands forever.

**Some of these universes had no Big Bang.** With much Λ, going back in time leads to a smallest size, and before that the universe was larger ([6] Eq. 12). With Planck's `Ωm`, that takes an `ΩΛ` of more than 1.7. No such universe is ours. It would never have been smaller than 0.45 times its present size, and we see light from a time when ours was about 1,100 times smaller than today.

## What is proved, and what is only calculated

These are proved: the verdicts on the map, the bounds for ages and for the sizes of turnarounds, and that a universe that turns back ends in a Big Crunch. All else on the page is calculated with ordinary floating-point numbers, and carries the label "Tested": the curves of the size and of the expansion rate and all that is read from them, such as the times of a turnaround and of a Big Crunch, all numbers of the second universe in the charts, everything that the page says about a single moment, the ages of the few universes without proved bounds, and all conversions to years. That code is in [`web/src/model`](../web/src/model).

The curve of the size is a power series in the time η with dt = a dη. In it, the first Friedmann equation becomes (da/dη)² = Ωr + Ωm a + Ωk a² + ΩΛ a⁴, and its derivative d²a/dη² = Ωm/2 + Ωk a + 2ΩΛ a³. That has no root and no division, so the calculation runs smoothly up to the Big Bang and through a turnaround. Without radiation and matter, the time t itself takes the place of η, with a″ = ΩΛ a.

For a moment that you pick, the page looks for its η in the series of the time, by Newton's method. The size and the expansion rate then come from the series of the size, and the rest follows from the equations above. While a universe shrinks, the page looks at the mirror image of the moment, when it grew. The slider for the time stops about one step before the Big Bang and the Big Crunch, since there the equations end. If the whole past is shorter than one and a half steps, the slider begins today. Only a universe that lasts for 250 Hubble times or more has such long steps.

Both curves go through 24 moments in each step of these series, and through the one at which a universe is largest, or smallest. There the expansion rate is exactly 0. Between them are straight lines. In 500 random universes, none of these was a tenth of a pixel away from the real curve. At the Big Bang and at the Big Crunch the rate has no limit, so the curve leaves the chart. That ends at twice today's rate. For a universe whose Big Crunch is on the chart, and that lasts for more than four Hubble times, it ends lower, at 8/n of today's rate for n Hubble times. Such a universe grows slowly for most of its life, and next to its rate today, nobody could see when that reaches 0. If it lasts for more than eight, even today's rate is above the chart.

The grey curves show a second universe over the same years. It has a Hubble constant of its own, so its Hubble times aren't as long. If the constant of the chosen universe is H, and that of the grey one G, then a time of n Hubble times in the chosen one is n G/H in the grey one. The expansion rate of the grey one is G E, with its own E, while that of the chosen one is H E. Both have the size 1 today, so there the two curves of the size meet. The chosen universe decides how long the charts are, and how high. The second chart goes below 0 if either of the two shrinks. Where the map has no verdict about the grey one, its curves end after one and a half of its Hubble times, as they do when it is the chosen one. Otherwise they would show a fate that nobody has proved.

Between the two curves, the page says whether the rate reaches 0 after today, and that this follows from the proof. No theorem has these words. They take one more step, which we did on paper, and which no proof checker has seen. A universe that turns back grows today, and by the theorem `ends_in_a_crunch` it gets smaller than today later. In between it is largest at some moment, and there its rate is 0. One that expands forever has a size at each time from today on, by `lasts`, and the lemma `never_stops` says that the rate is above 0 at that size. [What the kernel claims](claims.md) explains all three.

## What we compared

All of this runs for each change of the repository, and a disagreement stops it.

| | What | With what | How close |
|---|---|---|---|
| V1 | The definition of an age, for a flat universe with nothing but matter | The textbook's ⅔ ([1] Eq. 22.19) | Exactly. It is a [theorem](../kernel/lemmas/Meaning.antt), `age_of_matter` |
| V2 | The proved bounds for three universes with radiation, two flat and one closed | Closed formulas: [1] Eq. 22.18, [8] Eq. 19 for radiation and matter, and [9] Eq. 9. That one gives the size over η, so the time takes one more integral | The value lies between the bounds |
| V3 | The proved bounds of the age for both presets, for 200 random universes, and at 300 random points of the published tiles | [astropy](https://www.astropy.org), a library that astronomers use | The value lies between the bounds |
| V4 | The page's ages, largest sizes, turnarounds and ends for twelve universes, and its curve for three | Closed formulas for an age or for the size over time, and what follows from them ([1] Eqs. 22.17 to 22.21 and 22.31, [2], [8] to [11]) | 8 to 11 decimal places |
| V5 | The map at 300 random places without radiation | The formula for the border, above | No disagreement |
| V6 | The map at the same places, with a random amount of radiation | Another method: the second Friedmann equation, followed through time | No disagreement |
| V7 | The page's curve for six universes exactly on a border | Exact fractions, such as `Ωm` = 1.715 and `ΩΛ` = 0.02 | It creeps towards some size, or in the past away from one, and is never there |
| V8 | The page's own calculation | The proofs: the ages of the presets, and at 5,000 random places the fate, the age and the size of the turnaround | All lie between the bounds. No disagreement about a fate |
| V9 | The ages of the presets in years | What Planck's team published [4] | Both bounds are within 5 million years |
| V10 | The page's ages for 2,000 random universes, often with little or nothing of one kind, but none that once nearly stopped | The integral over the size, by Simpson's rule | 6 digits. Both find the same ones without a Big Bang |
| V11 | The proved bounds of the turnaround, at 300 random points of the published tiles | The first size above today's at which the polynomial a⁴ E²(a) is 0, by [numpy](https://numpy.org) | It lies between the bounds |
| V12 | The Big Crunch, at those places of V5 where a universe turns back, again with a random amount of radiation | Another method: the second Friedmann equation, followed through time | Each universe shrinks to a thousandth of today's size |
| V13 | The page's size at 2,534 random moments of 1,000 random universes, in the past and in the future, but all while the universe grows. Where there was a Big Bang, also the time since then | astropy's times for the same size | A millionth of a Hubble time |
| V14 | The expansion rate, the acceleration, the densities and the temperature at these moments, and at 466 more while such a universe shrinks | astropy, for the same size. It has no acceleration, so that follows from its densities | 9 digits |
| V15 | The size and the expansion rate at those 466 moments, of which 395 are on the way back and 71 before a smallest size. Also the time of the Big Crunch | Another method: the second Friedmann equation, followed through time by [SciPy](https://scipy.org) | 8 digits, and a millionth of a Hubble time |
| V16 | The page's size, expansion rate, density of matter and acceleration at 999 moments in each of eight flat universes, and the end of four closed ones with nothing but matter | Closed formulas over time, and what follows from them: [1] Eqs. 22.17 to 22.21, [9] Eq. 9, and [11] Eqs. 9, 11 and 13 | 10 digits. For an acceleration that passes through 0, there are 7 |
| V17 | The radiation of both presets | astropy, from 2.7255 kelvin and 3.046 kinds of neutrinos | Each digit that we give |
| V18 | The curve of the expansion rate for 2,000 random universes | The verdicts on the map | After today it reaches 0 if a universe is proved to turn back. If one is proved to expand forever, it stays above 0 to the end of the chart |
| V19 | Twelve pairs of flat universes, each with a Hubble constant of its own: the size and the expansion rate of the grey one at up to 499 moments, and its Big Bang, its turnaround and its Big Crunch | The formulas of V16, in years | 9 digits, and each digit that the page shows |
| V20 | The critical density of our universe in hydrogen atoms, as the page gives it | The published numbers for the critical density, a proton and an electron ([1] tables 2.1 and 1.1), with both Hubble constants and the ends of their errors | One constant always gives 5 when rounded, and the other always 6 |
| V21 | Whether there was a Big Bang in 1,692 universes next to the border between the two: six for each of 282 pairs of radiation and matter. If there was, also the age | For the first, whole numbers, since they have no rounding. There was none if a⁴E² is 0 at some size below today's, and the discriminant of this polynomial says whether it is. For the age, the integral over the size, with short steps where the universe nearly stopped | The same ones had a Big Bang, and each age is right to 0.05%. For four of them, the page says that it can't tell |

V2, V3, V5, V6, V9, V11 to V15 and V17 are in [`validation/check.py`](../validation/check.py). It shares no code with the page. For V13 to V15 it gets the numbers in a file, and [`web/validate/moments.ts`](../web/validate/moments.ts) writes that with the page's own code. V4, V7, V8, V10, V16 and V18 to V21 are tests in [`web/`](../web).

Astropy can check no fate, since it knows no turnaround. It also computes the same integral as we do. So V3, V13 and V14 test our arithmetic, and V6, V12 and V15 our equations.

Right at the border of V21, rounding would decide. Long ago, a universe there nearly stood still, so (da/dη)² was close to 0, and our rounding can change that by up to 10⁻¹⁵. If its lowest value was below 3 × 10⁻¹⁴, the page gives no age, and says that it can't tell whether there was a Big Bang. That is so for 60,644 of the universes that a link can open. The sliders alone lead to none of them. If that value was only a little higher, the age can be off by up to a thousandth, and its third digit by one. And while such a universe nearly stood still, its expansion rate was nearly 0. There the page's number can be off by up to 3%.

## What stands between the model and our universe

- **Nobody can measure that our universe will expand forever** [7]. The tiniest vacuum energy below zero would turn it back one day, and it could hide below what drives the expansion now.
- **Dark energy may not be a constant.** This paragraph is from December 2026. Several collections of data fit a little better if dark energy changes over time: by 3.1 standard deviations without supernovae, and with them by 2.8 to 4.2, depending on which ones [12]. With better calibrated supernovae the preference has become weaker [13], and a constant still fits the data [14].
- **General relativity** is well tested, but nobody has tested it at the size of the whole universe, let alone for times to come.
- **The neutrinos** have a mass. They were radiation once, and by now most of them count as matter. The model leaves that out.

## Sources

We cite an equation by its number only if we have read it there.

1. K. A. Olive and J. A. Peacock, "Big-Bang Cosmology", in: Particle Data Group, *Review of Particle Physics*, edition of 2026. [PDF](https://pdg.lbl.gov/2026/reviews/rpp2026-rev-bbang-cosmology.pdf). Table 2.1 is in "Astrophysical Constants" of the same edition. [PDF](https://pdg.lbl.gov/2026/reviews/rpp2026-rev-astrophysical-constants.pdf). Table 1.1 is in "Physical Constants". [PDF](https://pdg.lbl.gov/2026/reviews/rpp2026-rev-phys-constants.pdf)
2. S. M. Carroll, "The Cosmological Constant", *Living Reviews in Relativity* 4, 1 (2001). [doi:10.12942/lrr-2001-1](https://doi.org/10.12942/lrr-2001-1). The equations are numbered as in [arXiv:astro-ph/0004075](https://arxiv.org/abs/astro-ph/0004075)
3. F. C. Adams and G. Laughlin, "A dying universe", *Reviews of Modern Physics* 69, 337 (1997). [doi:10.1103/RevModPhys.69.337](https://doi.org/10.1103/RevModPhys.69.337)
4. Planck Collaboration, "Planck 2018 results. VI. Cosmological parameters", *Astronomy & Astrophysics* 641, A6 (2020). [doi:10.1051/0004-6361/201833910](https://doi.org/10.1051/0004-6361/201833910)
5. E. Komatsu et al., "Seven-year Wilkinson Microwave Anisotropy Probe (WMAP) observations: Cosmological interpretation", *Astrophysical Journal Supplement* 192, 18 (2011). [doi:10.1088/0067-0049/192/2/18](https://doi.org/10.1088/0067-0049/192/2/18)
6. S. M. Carroll, W. H. Press and E. L. Turner, "The Cosmological Constant", *Annual Review of Astronomy and Astrophysics* 30, 499 (1992). [doi:10.1146/annurev.aa.30.090192.002435](https://doi.org/10.1146/annurev.aa.30.090192.002435)
7. L. M. Krauss and M. S. Turner, "Geometry and Destiny", *General Relativity and Gravitation* 31, 1453 (1999). [doi:10.1023/A:1026757718530](https://doi.org/10.1023/A:1026757718530)
8. G. Galanti and M. Roncadelli, [arXiv:2102.01637](https://arxiv.org/abs/2102.01637) (2021). A preprint
9. G. F. R. Ellis et al., *General Relativity and Gravitation* 34, 1445 (2002). [doi:10.1023/A:1020087004012](https://doi.org/10.1023/A:1020087004012). The equation is numbered as in [arXiv:gr-qc/0109023](https://arxiv.org/abs/gr-qc/0109023)
10. R. C. Thomas and R. Kantowski, *Physical Review D* 62, 103507 (2000). [doi:10.1103/PhysRevD.62.103507](https://doi.org/10.1103/PhysRevD.62.103507)
11. A. A. Saharian et al., *Astrophysics* 65, 427 (2022). [doi:10.1007/s10511-022-09751-1](https://doi.org/10.1007/s10511-022-09751-1)
12. DESI Collaboration, "DESI DR2 results II", *Physical Review D* 112, 083515 (2025). [doi:10.1103/tr6y-kpc6](https://doi.org/10.1103/tr6y-kpc6)
13. B. Popovic et al., *Monthly Notices of the Royal Astronomical Society* 548, stag632 (2026). [doi:10.1093/mnras/stag632](https://doi.org/10.1093/mnras/stag632)
14. G. Efstathiou, [arXiv:2611.37391](https://arxiv.org/abs/2611.37391) (2026). A preprint
15. H0DN Collaboration, "The Local Distance Network: a community consensus report on the measurement of the Hubble constant at 1% precision", *Astronomy & Astrophysics* 708, A166 (2026). [doi:10.1051/0004-6361/202557993](https://doi.org/10.1051/0004-6361/202557993)
