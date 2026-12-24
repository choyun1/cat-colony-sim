# A limit on how many cats share a spot

**Why.** Nothing kept cats apart at perches, trees and buildings: every cat
walked to the same exact point, full or not. On 8 maps, 16% of sleeping cats
were in groups of 10 or more. Real cats do sleep in contact, but mostly alone
or in small groups: on a farm, cats were asleep alone in 31.7% of
observations and in contact with others in 16% (Macdonald et al. 1987, as
reported in Vitale 2022, *Animals* 12:126). Design note:
`docs/design/cats-sharing-a-spot.md`.

**What changed** (`src/sim/resting-spots.js`, used for beds, naps, perches,
shade and rain).

- At most 2 cats rest on a perch or at a tree, and 5 in any other group (cats
  within 16 px). Nursing mothers and kittens still with their mother are never
  turned away and do not count.
- A cat that finds a spot full takes the next nearest one, within the same
  distance as before. If all are full it sleeps at home, or skips a nap. It
  checks again on arrival.
- In a building, cats lie anywhere inside, not at the center.
- Cats at one spot lie at least 6 px apart where they can.
- A cat fleeing a predator uses the nearest refuge, full or not. In rain, a cat
  with no free spot and no woods in reach squeezes into the nearest one.

5 is the top of Alley Cat Allies' advice of room for 3 to 5 cats in an outdoor
shelter. 2 is a guess: no count of cats sleeping together in a large outdoor
colony was found.

**Group sizes** (8 maps x 6 years, mean ± standard error over the maps):

| Measure | Before | After |
|---|---|---|
| Sleeping cats in groups of 10 or more | 16% ± 2% | 1% ± 1% |
| Sleeping cats alone | 23% ± 2% | 44% ± 4% |
| Cats within 1 px of another cat | 20% ± 1% | 2.5% ± 0.5% |

The big groups that remain are mostly litters: several mothers can nest at the
center of the same building. Without mothers and their kittens, 1% ± 1% of
sleeping cats are in groups of 6 or more.

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008, paired by
map, mean ± standard error; an adult-year is one adult living for one sim
year):

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 77.9 | 78.7 | +0.8 ± 3.5 |
| Cats at the end | 80.7 | 75.9 | -4.8 ± 5.1 |
| Kittens surviving to adulthood | 0.308 | 0.361 | +0.053 ± 0.012 |
| FeLV cases per adult-year | 0.240 | 0.116 | -0.124 ± 0.025 |
| Cat flu cases per adult-year | 1.23 | 0.94 | -0.29 ± 0.06 |
| Adults that left per 100 adult-years | 18.0 | 25.9 | +7.9 ± 2.2 |
| Fights per adult-year | 1.83 | 2.34 | +0.51 ± 0.14 |
| Play bouts per adult-year | 211 | 133 | -78 ± 7 |
| Predators' share of deaths | 0.234 | 0.247 | +0.013 ± 0.015 |
| Share that are Hiders | 0.209 | 0.145 | -0.064 ± 0.022 |
| Share that are Bolds | 0.231 | 0.312 | +0.081 ± 0.026 |

So there is less disease, but the number of cats does not clearly change. The
extra adults that leave go almost only because of hunger, so food may now be
the limit instead of illness; that was not tested. Cats play less, probably
because fewer friends are close by.

**Checks.** The golden traces are re-recorded, because behavior changed.
Smoke test: `errors []`. Fuzz test (16 runs x 20 days): only the known
`stalled` kind, 32 flags (36 before). Types, format and build checks pass. The
test ran on a copy; 2 maps run again on the final page gave identical results.

These results were produced with AI help and are under review.

Files: `results/cats-sharing-a-spot-2026-12-24/`.
