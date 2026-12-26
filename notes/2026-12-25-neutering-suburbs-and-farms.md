# Neutering in suburbs and farms against Miller 2014

**Why.** The comparison with the population model of Miller et al. 2014 (PLOS
ONE 9(11):e113553) covered only Old city (`notes/NOTES.md`, 2026-12-22,
"neutering check against Miller 2014"). This adds Suburban edge and Farmstead.
The simulator does not change.

**What ran.** 144 maps on commit 60f6c74 with `tools/steady-neutering.mjs`: 2
landscapes x 6 rates x 2 conditions x seeds 1001 to 1006, 4 untreated years and
then 20 with 0 to 50% of the intact adults neutered every half year. "Isolated"
has no strays and no abandoned pets; "newcomers" has the default ones. TNR,
adoption, homes found by caretakers and animal control are off. The plan said
144 maps, but the Old city setup of 8 seeds needs 192, so this has 6 seeds.
Runs and all numbers: `results/neutering-suburbs-farms-2026-12-25/`.

**Result.** Cats in the last 5 years as a percentage of the same maps untreated
(average over the maps divided by the untreated average, ± jackknife standard
error, 6 maps). Adults are 0.45 `YEAR` or older. Miller: year 50, kittens and
adults both treated, divided by the untreated count. Miller counts all cats, so
"all cats" is the column to set beside it.

Suburban edge, beside Miller's small urban population (Table S9):

| Neutered every half year | Newcomers: Miller | all cats | adults | Isolated: Miller | all cats | adults |
|---|---|---|---|---|---|---|
| 10% | 97% | 86 ± 10% | 101 ± 10% | not given | 127 ± 37% | 150 ± 44% |
| 20% | 93% | 90 ± 7% | 111 ± 7% | not given | 76 ± 9% | 98 ± 14% |
| 30% | 86% | 87 ± 5% | 111 ± 8% | 0% | 67 ± 31% | 89 ± 41% |
| 40% | 77% | 67 ± 14% | 94 ± 18% | 0% | 38 ± 20% | 55 ± 29% |
| 50% | 68% | 67 ± 6% | 96 ± 8% | 0% | 4 ± 2% | 6 ± 4% |

Farmstead, beside Miller's rural population (Table S13), which is isolated only:

| Neutered every half year | Newcomers: all cats | adults | Isolated: Miller | all cats | adults |
|---|---|---|---|---|---|
| 10% | 104 ± 20% | 120 ± 24% | 0% | 81 ± 23% | 93 ± 27% |
| 20% | 93 ± 20% | 113 ± 26% | 0% | 41 ± 17% | 52 ± 21% |
| 30% | 99 ± 18% | 124 ± 25% | 0% | 78 ± 18% | 107 ± 24% |
| 40% | 98 ± 16% | 130 ± 22% | 0% | 33 ± 11% | 51 ± 17% |
| 50% | 90 ± 16% | 125 ± 24% | 0% | 2 ± 1% | 3 ± 2% |

- **Suburbs with newcomers fit the paper** within about 1.1 standard errors at
  every rate. But the drop is all kittens: births fell from 109 a year to 20 at
  50%, while the number of adults shows no clear change at any rate.
- **Farms with newcomers show no clear change** in all cats or in adults. The
  error is 16 to 20 points for all cats, so a real drop of a third could be
  missed at some rates.
- **Isolated colonies resist neutering more than the paper's.** Only 50% every
  half year brought all 12 to the brink: none had an intact female left and all
  were under 5 cats. In the paper, every isolated colony is gone at 30% or more
  (small urban) or at 10% or more (rural), after about 7 to 21 years on average.
- **Survival again offsets births.** With newcomers, from 0% to 50%, adult deaths
  fell from 33.5 to 18.5 per 100 adult-years in suburbs and from 33.0 to 16.3 on
  farms. Adults leaving fell from 65.4 to 15.1 and from 55.5 to 10.1. (An
  adult-year is one adult living for one sim year.)

**Isolated results are noisy because one caretaker feeds each colony.** Two of
the 6 untreated, isolated suburban colonies died out. Replayed, both did so when
the only caretaker left: one went from 136 cats to 10 in 6 days, the other from
51 to 7. When a caretaker leaves depends on the run's random numbers, which
differ between rates, so pairing by seed does not cancel it. That is why
Farmstead at 30% looks better than at 20%, and why no halving rate is given for
farms.

**What can be said about landscapes.** Old city ran on 6c9dea9, from Dec 22.
Since then days became twice as long in ticks, caretakers feed by colony size,
cat flu immunity lasts longer, cats share spots less and scared birds land
again. So:

- Suburban edge against Farmstead is a fair comparison: same version, same
  seeds. With newcomers their results do not clearly differ.
- Each landscape against Miller is fair on its own version.
- Old city against these two is not. With newcomers at 50%, Old city kept 92 ± 4%
  of all cats and suburbs 67 ± 6%, but the gap could come from the landscape, the
  version or both. Only new Old city runs can tell.

**Limits.**

- 20 years here against 50 in the paper, so slow declines look smaller here.
- The paper's populations are not our maps: its rural one has room for 25 cats and
  no newcomers, and our untreated farms hold about 90 cats, fed by a caretaker.
- Agreement is a cross-check between two models, not evidence about real cats.

**Checks.** An untreated 2-year run on each landscape gave the same yearly
counters and headcounts with this script as with `tools/batch.mjs`. The first 4
years are identical at all 6 rates on every map. The share neutered per round
came out at 9.7, 19.9, 29.8, 40.4 and 50.3%.

These results were produced with AI help and are under review.
