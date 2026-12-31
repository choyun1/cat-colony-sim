# Cats drink in passing, and prey gives less water

Cats used to set off for water up to 650 px away while they still had plenty in them. Now they turn aside for water that
is close, and go any distance only when nearly dry. Cho asked for this after seeing cats cross the map to drink. The
reasons, sources, and options are in `docs/design/drinking-in-passing.md`. Produced with AI help and under review.

## What changed

"Water" is how much is left in a cat (`c.hyd`), as a share of full.

- **Drinking:** below 80% water, a cat turns aside up to 60 px for water it knows of. This grows from 60 px at 50% to
  200 px at 15%, and doubles in full heat. Shy cats no longer have their own levels, but they still prefer water with
  no strangers near it by day. These numbers are guesses.
- **Badly thirsty:** 15% instead of 30% (`BADLY_THIRSTY`). Below it a cat drops what it is doing and goes for a drink.
- **Looking for water:** a cat that knows of none starts to explore for some at 15%, not at 40%.
- **Prey:** water in prey follows its energy, 0.01 per point (`PREY_WATER`). A mouse gives 0.04 instead of 0.15.

## The 32-map test

6 years a map, paired by map, after minus before, mean ± standard error. A cat-year is one cat for one simulated year.

On the newest simulator (`e20ba48`; later commits on `main` up to `cc6c9bd` do not touch `src/sim/`):

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 97.0 | 102.6 | +5.6 ± 3.7 |
| Cats at the end | 92.5 | 110 | +17.5 ± 7.8 |
| Deaths per 100 cat-years | 76.9 | 74.6 | -2.3 ± 2.6 |
| Starved per 100 cat-years | 14.1 | 11.9 | -2.2 ± 1.1 |
| Adults starved per 100 adult-years | 7.0 | 5.6 | -1.4 ± 0.7 |
| Kittens starved per 100 born | 9.0 | 7.9 | -1.1 ± 0.8 |
| Died of thirst, all maps | 6 | 1 | |
| Drinks a year per map | 1,977 | 3,081 | +1,105 ± 125 |
| Taken by animal control, per map | 11.2 | 14.9 | +3.8 ± 1.4 |

Of the 26 measures that `tools/batch.mjs compare` prints, three moved by 2 standard errors or more: cats at the end, cats
taken by animal control, and starvation's share of deaths (18.3% to 15.7%). About one would be expected by chance.

**An older version gave the opposite sign for starving.** On `d87a149`, before the fixes for cats stuck at water and for
crossing roads, starved per 100 cat-years went from 8.7 to 11.4 (+2.7 ± 0.9). A second set of 32 new maps (seeds 1009 to
1016) gave +1.2 ± 0.9. Both sets together: 9.5 to 11.4 (+1.9 ± 0.7), and cats 98.0 to 95.0 (-3.1 ± 2.5).

A guess at why: cats now go to water more often, and before the fix some got stuck there. This was not tested on its
own. In 12 two-year runs of Industrial lots on the older version, 6 with this change and 6 without, adults that starved had spent
5% or less of their thin time below 15% water, so thirst itself was probably not the cause. Because the two versions
disagree, this change should not be credited with fewer starved cats.

## The simulator itself starves more cats than earlier the same day

**Corrected later the same day:** this did not repeat on 32 other maps (`notes/2026-12-31-starving-baseline.md`).

The "before" runs on the two versions use the same 32 maps, so they also compare the simulator with itself, without this
change. From `d87a149` to `e20ba48`, starved per 100 cat-years rose from 8.7 to 14.1 (+5.3 ± 1.0), adults starved per 100
adult-years rose from 3.8 to 7.0 (+3.1 ± 0.7), and the average number of cats did not clearly change (-3.0 ± 2.9). The notes on the
three changes to `src/sim/` in between (`2026-12-31-smaller-bugs.md`, `2026-12-31-cats-stuck-at-water.md`, and
`2026-12-31-cats-cross-roads-straight.md`) each report a smaller rise or no clear one. Which of them matters was not
looked into.

## In the game Clowder City

12 streets, up to one game year each, on the older version: walking for water fell from 66 to 44 px per cat a day
(-22 ± 5), and drinks from over 200 px away fell from 7.0 to 2.2 per 100 cats a day (-4.7 ± 1.1). Time spent below 15% water
rose from 0.20% to 0.72%. Deaths did not clearly change. The full table is in the design note.

## Other checks

- The smoke test reports `errors []`.
- The fuzz test reports `stalled` 6 times, 3 in run 10 and 3 in run 13, and nothing else. `main` without this change
  reports the same 6.
- The golden traces were recorded again, since this is a change in behavior.
