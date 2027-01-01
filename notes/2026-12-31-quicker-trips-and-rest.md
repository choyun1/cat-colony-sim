# Cats make quicker trips, and rest until they are hungry

Cats used to stroll to food, water, and bed, and to set off for food whenever they were not quite full, so each need met
led straight to the next. Cho asked for this to be eased, and chose this way of doing it. The reasons, sources, and
options are in `docs/design/pace-of-needs.md`. Produced with AI help and under review.

## What changed

- **Quicker trips:** a cat goes to a bowl, water, bed, or a caretaker's breakfast at 1.6 times its walking speed until it
  is 40 px away (`TRIP_PACE`, `TRIP_SLOWS_AT`). The energy a trip costs does not change. Birds and rabbits notice such a cat from
  farther off. Dogs do not take it for one that is running away.
- **Resting:** a healthy grown cat with 60 energy or more (`HUNGRY_AT`) does not set off for food, unless it is within
  80 px of it (`EATS_WITHIN`). A tame cat still meets its caretaker at breakfast, and a cat at 90 or more still tops up at a
  bowl within 150 px now and then. If it has nothing else to do it rests, under cover if there is some within 120 px. Once it
  has been under 60 it looks for food, and keeps on for 200 steps after it is back over 60. Thin, young, pregnant, and
  nursing cats look for food as before.
- **Text:** the cat's panel says "Resting, awake" for this. The old text, "Too weak to roam", now shows only for thin,
  starving cats. The help has a paragraph on it.

The 1.6 follows from two measured speeds (Verdugo 2013; Bishop 2008). The other numbers are guesses.

## How adults spend their day

These are 16 maps (4 landscapes, seeds 1001 to 1004) of 40 days, run in Node by
`results/pace-of-needs-2026-12-31/time-budget.mjs`. Differences are paired by map, ± standard error. "Before" is `main` at
051aba1, which includes cats that drink in passing and cats that stay out of the rain.

| Measure | Before | After | Difference |
|---|---|---|---|
| Resting, asleep or awake, share of the day | 62.5% | 68.1% | +5.5 ± 0.5 points |
| Moving, share of the day | 31.8% | 26.2% | -5.6 ± 0.6 points |
| Time awake spent on the way to food, water, or bed | 56.0% | 46.6% | -9.4 ± 0.8 points |
| A trip to food that ended in a meal (median) | 1.4 hours | 1.0 hours | -0.36 ± 0.04 hours |
| Trips to food that ended in a meal | 49% | 53% | +3.6 ± 1.2 points |
| Trips to food dropped for another need | 27% | 21% | -5.3 ± 0.9 points |

Cats that rest do not stay out in the rain: they were under cover 71% of rainy time, against 72% before (8 maps for a
year, `tools/cats-in-rain.mjs`; -0.3 ± 2.3 points, averaged over maps).

## The 32-map Default test

6 years a map, seeds 1001 to 1008, after minus before, ± standard error, on the same two versions.

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 103.6 | 102.0 | -1.7 ± 3.4 |
| Cats at the end | 116 | 117 | +1.6 ± 7.4 |
| Kittens born | 582 | 596 | +13 ± 26 |
| Adults starved per 100 adult-years | 5.7 | 6.6 | +0.9 ± 0.7 |
| Share of deaths from starvation | 16.2% | 16.5% | +0.3 ± 1.3 points |
| Share of deaths from predators | 20.8% | 21.5% | +0.7 ± 0.9 points |
| Food eaten by bowl raiders | 9,009 | 8,717 | -292 ± 535 |

None of the 26 measures that `tools/batch.mjs compare` prints moved by 2 standard errors or more. So the number of cats and
starving did not clearly change.

**Dogs and quicker cats.** Dogs go after a cat that runs, and at first they took this quicker walk for running. The review
of the design note found it: dogs chased cats 155 times instead of 44 on 3 maps. Now they go by the cat's pace. On 12 maps of 40 days
(Suburban edge, seeds 1001 to 1012, `dog-chases.mjs`) they chased 32 times a map, against 31 before (+1.0 ± 4.8).

**An earlier run looked better.** On `main` at 5a697dd, without the changes for drinking and rain, and before the correction for dogs, the same 32 maps gave
+7.9 ± 2.6 cats on average, from 97.0, and starvation's share of deaths fell from 18.3% to 14.4% (-3.8 ± 1.0 points). That did
not repeat on the newer version, so this change should not be credited with more cats or fewer starved ones.

A first version, in which a cat that was not hungry passed by every bowl, had fewer cats (-5.7 ± 2.9), mostly in the old
city. That is why cats eat at bowls they are close to.

## In the game Clowder City

24 streets (seeds 1101 to 1124), one game year each with two staff and a scripted player, on the same two versions put
into the game. Differences are paired by street, ± standard error.

| Measure | Before | After | Difference |
|---|---|---|---|
| Resting, share of adults' day | 59.1% | 65.4% | +6.3 ± 0.4 points |
| Moving, share of adults' day | 35.1% | 28.9% | -6.2 ± 0.4 points |
| Set off for the next need within 2 hours | 89.1% | 86.2% | -2.9 ± 0.3 points |
| Cats, average over the year | 62.4 | 62.2 | -0.2 ± 1.3 |
| Starved in the year | 4.0 | 5.4 | +1.4 ± 1.2 |
| All deaths in the year | 62.2 | 69.5 | +7.3 ± 4.0 |
| The city's confidence at the end (0 to 100) | 66.4 | 62.0 | -4.4 ± 3.3 |

A cat that has just met a need still sets off for another within 2 hours most of the time, so the cycle is eased and not
gone. The trial before anything was built had fewer starved cats (-3.4 ± 1.1) and more confidence (+10.0 ± 3.2). Neither
repeated here, so neither should be expected.

## Other checks

- The smoke test reports `errors []`.
- The fuzz test reports `stalled` 8 times and nothing else. `main` at 051aba1 reports 4, and this change before the
  correction for dogs also gave 4. The new resting rule cannot be the direct cause, because the test flags only thin cats, and thin cats never
  follow that rule.
- The golden traces were recorded again, since this is a change in behavior.
