# Scared birds land again instead of leaving

**Why.** Cats killed about 5 birds a year each, against 23 to 46 in studies of
unowned cats (Loss et al. 2013). On 8 maps over 3 years, 72% of 20,010 birds
were scared off the map by a cat that was not hunting them, and only 5% were
ever pounced on. A pounce succeeded about half the time, so the pounce was not
the problem.

**What changed** (`birdLandsAgain` in `src/sim/step.js`). A bird scared by a cat
flies away from it, 170 px on average, and lands. If the flight leaves the map,
the bird is gone, as before. Cats hunting it lose it. A bird that dodges a
pounce still leaves for good. When a cat scares a bird is unchanged.

**How far they fly.** City birds flew about 23 m on average, with a standard
deviation of 26 m (preprint, doi 10.21203/rs.3.rs-3677253/v1). They take off
about 8 m from a person: 8.7 m over 34 species in Madrid (Díaz et al. 2022, doi
10.1016/j.scitotenv.2022.154401). Both numbers were read in search excerpts, not
in the papers. The sim has no scale in meters, so the ratio was kept, nearly 3
times the take-off distance, and applied to the 60 px at which birds here can
take off. Applying a ratio measured with people to cats is an assumption.

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008, paired by
map, mean ± standard error), against the version with the limit on cats sharing
a spot:

| Measure | Before | After | Difference |
|---|---|---|---|
| Birds killed per cat per year, all maps | 4.5 | 9.8 | +5.3 ± 0.8 |
| Farmstead | 5.6 | 10.6 | +5.0 ± 0.7 |
| Suburban edge | 5.6 | 11.7 | +6.1 ± 1.3 |
| Industrial lot | 6.4 | 16.1 | +9.7 ± 1.3 |
| Old city | 0.4 | 0.7 | +0.3 ± 0.1 |
| Mice killed per cat per year | 290 | 310 | +20 ± 9 |
| Cats, average over the run | 78.7 | 79.3 | +0.7 ± 2.9 |

No clear change in the number of cats. Illness's share of deaths fell by 0.022 ±
0.009; with 26 measures compared, one such result can be chance.

**What is left.** Birds are still below the range, and 3% of kills against 13%
of the prey seen on cameras in Washington, DC (Herrera et al. 2022). Old city
cats hunt almost nothing, mice included: when one notices a bird it goes to a
bowl 78% of the time.

The results page still shows the 100 maps from before this change and before the
limit on cats sharing a spot.

Results: `results/scared-birds-2026-12-24/`. Produced with AI help and under
review.
