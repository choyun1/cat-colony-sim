# Mothers eat first, and big colonies get more bowls

**Why.** In an old city without neutering, 44 of every 100 adult females starved
per year, against 12 of every 100 males (8 maps). A nursing mother used about
twice her normal energy, as real ones do, but ate only about a quarter more and
had stored nothing beforehand. `docs/design/starving-mothers.md` has the full
diagnosis and the options; this is options 1A, 2A and 3A.

**What real cats do.** Mothers eat about twice their normal food while nursing.
Queens gain about 40% of their weight in pregnancy, and the 60% of that gain
left after the birth is used up in nursing. Both are from *Small Animal Clinical
Nutrition*, 5th ed.,
[ch. 22](https://s3.amazonaws.com/mmi_sacn5/2019/SACN5_22.pdf), the second
citing Loveridge & Rivers 1989, which was not read. These were fed cats, not
street cats.

**What changed.**

- **Eating before nursing** (`src/sim/decisions.js`). A mother with 30 energy or
  less, out of 100, eats before she nurses again. Before, she went back to nurse
  even with no energy left, as long as her reserves were above 60%. The value 30
  is a guess.
- **Food far from the nest.** She no longer counts food more than 150 px from
  the nest as farther away than it is.
- **Reserves in pregnancy** (`src/sim/step.js`, `src/sim/genetics.js`). A
  pregnant cat fills her reserves up to 1.4 (1 is normal weight), keeps them
  until the birth and lives on them while she raises the kittens. The value 1.4
  is a guess: the 40% above is a share of weight, not of reserves.
- **Bowls** (`src/sim/caretaker-lives.js`). A caretaker sets out one bowl for
  every 30 cats seen on the last 7 rounds, from the Number of stations setting
  (2) up to 4. A bowl is taken away once 10 fewer cats are seen. The food is the
  same in all. For example, 65 cats seen means 3 bowls, and the third stays
  until 50 or fewer are seen. No source was found for bowls per cat, so all three numbers
  are guesses.

The caretaker's card on the page now shows how many bowls are out.

**Old city without neutering** (8 maps, 4 counted years each, paired by map,
mean ± standard error; per 100 is per 100 cats of that kind living one sim
year; bold is at least 2 standard errors from zero):

| Measure | Before | After | Difference |
|---|---|---|---|
| Females starved per 100 | 43.8 | 28.7 | **-15.1 ± 5.7** |
| Males starved per 100 | 12.1 | 15.6 | **+3.5 ± 1.5** |
| All adults starved per 100 | 27.3 | 22.7 | -4.6 ± 3.4 |
| All adult deaths per 100 | 52.5 | 47.4 | -5.1 ± 3.9 |
| Adults leaving per 100 | 43.3 | 52.0 | **+8.6 ± 3.4** |
| Adults | 93.5 | 95.5 | +2.0 ± 3.1 |
| Births a year | 201.9 | 239.2 | **+37.4 ± 9.2** |
| Kitten deaths per 100 born | 61.8 | 67.0 | **+5.2 ± 2.4** |
| Kittens starved per 100 born | 7.2 | 12.9 | **+5.7 ± 1.7** |

Fewer mothers starve, but the fall for all adults together is not clear, and
more kittens starve. The number of adults does not clearly change.

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008, paired by
map; an adult-year is one adult living for one sim year):

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 80.8 | 90.7 | **+9.9 ± 2.3** |
| Cats at the end | 83.9 | 97.5 | **+13.6 ± 5.0** |
| Cats, highest | 125 | 148 | **+23.0 ± 5.2** |
| Kittens born | 444 | 535 | **+91 ± 23** |
| Kittens surviving to adulthood | 0.365 | 0.348 | -0.017 ± 0.013 |
| Adults starved per 100 adult-years | 6.9 | 3.8 | **-3.1 ± 0.8** |
| Adult deaths per 100 adult-years | 24.4 | 20.6 | **-3.8 ± 0.9** |
| Adults leaving per 100 adult-years | 25.7 | 24.0 | -1.7 ± 1.6 |
| Kittens starved per 100 born | 5.8 | 7.0 | +1.2 ± 0.8 |
| Thin adults, share | 9.5% | 5.9% | **-3.6 ± 0.6 points** |
| Share that are Hiders | 15.6% | 20.8% | **+5.2 ± 1.9 points** |
| Share that are Loners | 12.6% | 16.9% | **+4.3 ± 1.5 points** |
| Share that are Bolds | 33.1% | 27.4% | **-5.7 ± 2.1 points** |

By landscape, 8 maps each:

| Landscape | Cats, average | Adults starved per 100 adult-years | Kitten deaths per 100 born |
|---|---|---|---|
| Farmstead | **+14.6 ± 4.6** | -2.2 ± 1.4 | -3.2 ± 3.7 |
| Industrial lot | +2.2 ± 5.5 | **-2.7 ± 1.1** | -0.4 ± 1.7 |
| Old city | **+13.6 ± 4.1** | **-6.4 ± 1.7** | **+7.0 ± 1.9** |
| Suburban edge | **+9.5 ± 3.1** | -1.3 ± 1.5 | +3.3 ± 2.8 |

- **More cats, and healthier adults.** Colonies average about 10 more cats
  (12%), and adults die and go thin less often.
- **More kittens die in the old city**: 60 per 100 born instead of 53. Of the 7
  extra deaths, 2.6 are from starvation. The rest were not traced.
- **The mix shifts toward shy cats.** The reason was not looked into. A guess is
  that more bowls and less competition help cats that give way at a bowl.
- **Which part does what was not tested.** The parts ran only together here. On
  their own, on the 8 untreated maps, none clearly lowered total starvation (see
  the design note).

**What this makes out of date.** The neutering runs compared with Miller et al.
2014 (`notes/2026-12-25-neutering-suburbs-and-farms.md`,
`notes/2026-12-26-neutering-old-city-rerun.md`) and the 100-map results page
used the version before this change.

**Checks.** The old replay traces fail, as expected, because behavior changed.
New ones are recorded, and the copy that was tested above replays them
identically, so the text and card changes made since did not move the sim. Smoke
test: `errors []`. Fuzz test: only the known `stalled` kind, 6 flags, as before.
Types, format and build checks pass.

These results were produced with AI help and are under review.

Files: `results/mothers-eat-first-2026-12-27/`.
