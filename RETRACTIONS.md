# Retractions

No proof, no verdict and no proved bound has been withdrawn so far. Seven results that the page had only calculated were wrong, and so were two sentences. A third sentence was right, but it had the wrong label. They are [listed below](#calculated-results-that-were-wrong).

If a published result turns out to be wrong, or its proof turns out to prove something else, this happens:

1. The result is marked as withdrawn wherever it stands. It isn't deleted, and the old text stays readable.
2. An entry here says what was claimed, what is wrong with it, how it was found, since when it was public, and what else it affects.
3. If one of our checks should have noticed, a fake with the same fault is added to [the ones that they have to catch](docs/checks.md#the-fakes).
4. If the fault is in Rattle or AnTT, everything that rests on the same part is withdrawn until it has been checked again.

What has the label "Tested" can't be marked like this, because the page calculates it anew for each visitor. So it is corrected, it gets a test that would have noticed the fault, and it goes into the list below.

If you think that something here is wrong, please [open an issue](https://github.com/MorinelloA/cosmic-fate-explorer/issues). A proof that proves too little counts as wrong too.

## Calculated results that were wrong

No proof, no verdict and no proved bound rests on any of them.

| What the page showed | What was wrong with it | How it was found | Public |
|---|---|---|---|
| The grey curve of Planck's model next to a universe with another Hubble constant | It was drawn with the Hubble constant of that universe, and not with its own. So it was squeezed or stretched. Next to a constant of 80 it began 11.6 billion years ago, and next to one of 60 it was 15.5. Right is 13.8, whatever the other one is | While we planned how to compare any two universes | 30 December 2026 to 1 January 2027 |
| In the table below the curve: a smallest size of 0, for about one in 60 of the universes without a Big Bang that the sliders reach | They were never that small. They were smallest before the chart begins, where the table had no number and wrote 0. With dark energy 1.1 and no matter it was 0.3, and the text further down said so | In a review, by comparing random universes with another program | 30 December 2026 to 1 January 2027 |
| Sizes at the pointer and in the table | The third digit was wrong at about 2% of the places, nearly always by one. The page read them from a straight line between two points of the curve | While we planned the next version | 30 and 31 December 2026 |
| The curve of 98 universes that hold nothing but dark energy just below zero. Only a link leads to them, and no slider | It stopped soon after today, long before such a universe turns back | In a review | 30 and 31 December 2026 |
| No Big Bang for 96 universes without radiation and with at most 0.0000138 of matter. Again, only a link leads to them | They had one. Long ago, such a universe nearly stood still for a while, at less than a fiftieth of today's size. The page goes back in steps, and after 1,000 of them it gave up | While we tested the last sentence in the list below | 30 December 2026 to 2 January 2027 |
| The past of 3,578 universes right at the border between a Big Bang and none. Once more, only a link leads to them | 2,034 of them had a Big Bang, and the page said that they had none. For 8 it was the other way round. For the others it was right that there was none, but wrong about whether the universe was larger before. And 3,658 ages next to these were off by more than a thousandth, the worst by 3%. A universe at this border nearly stood still once, and there rounding decides. Now the page [says that it can't tell](docs/science.md#what-we-compared) for all 60,644 universes that are so close to it. It was right about most of them, but it can't know about which | In a review of the correction above | 30 December 2026 to 2 January 2027 |
| The grey curves far back in time, if the grey universe is right at that border, or has nothing but dark energy in flat space. One needs a link for these, too | The calculation stopped too early. From there, the curves fell to 0 in a straight line, as if there had been a Big Bang, and the page said of all moments before that: "it hadn't begun yet". With nothing but dark energy, the expansion rate was also up to 10% too low just before the calculation stopped. Now such a curve is exact, and one at the border begins where the calculation does | While we looked at the correction above in the charts | 1 to 2 January 2027 |

These are the three sentences:

- **The wrong source**, from 30 December 2026 to 1 January 2027. With the densities of one of the two models of our universe and another Hubble constant, the page still said that the numbers came from Planck's data. One of the four didn't. The verdict after these words was right, because no fate depends on the Hubble constant. We noticed it while we built the comparison of two universes.
- **The wrong label**, from 30 December 2026 to 1 January 2027. For a universe with a smallest size, the page said: "We know that our universe was much smaller than that once." That is so, but the label next to it was "Tested", and nothing here tests it. It follows from what others have measured. This came up in a review.
- **The wrong reason**, from 30 December 2026 to 2 January 2027. About universes without a Big Bang, the page said: "The background radiation is light from a time when our universe was about 1,100 times smaller than today. So no universe of this kind can be ours." But nine of them were that small once, too. They have no radiation and no matter, their dark energy is between 1 and 1.0000008, and only a link leads to them. They can't be ours either, because ours has matter, and now the page says that. This came up in the same review.

All of these dates are about the page online. The releases stay as they are, so a page that you build from one of them still has its mistakes. Releases 1.0 and 1.1 have all of these but the last one in the table, because they compare with nothing but Planck's model. Release 1.2 has the last three in the table and the last two sentences.
