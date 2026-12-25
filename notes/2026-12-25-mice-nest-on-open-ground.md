# Mice nest on open ground by day

**Why.** Mice in cover (meadow, grain, woods, hedgerows, piles) could go to a
nest by day, but mice on open ground never did, so they foraged in plain sight
all day. On a farmstead that was 72% of the mice. House mice do live in burrows
in the open: at least 18 of 20 radio-tracked mice that survived the harvest kept
burrows out in the harvested paddocks, and a daytime fix was how the
researchers found each mouse's home burrow (Ruscoe et al. 2023, doi
10.1002/ps.7670; abstract and the passages on burrows read).

**What changed** (`updatePrey` in `src/sim/step.js`). By day a mouse can go to
its nest anywhere but on a road. The chance is the one mice in cover already
had. A mouse in its nest is harder for a cat to notice, hawks do not take it,
and since PR 109 the map does not draw it. It still bolts if a cat comes close.

**Where mice are by day** (one map per landscape, seed 1001, days 5 to 20):

| Landscape | In a nest, before | after | In the open, before | after |
|---|---|---|---|---|
| Farmstead | 10% | 38% | 72% | 45% |
| Suburban edge | 15% | 32% | 51% | 34% |
| Industrial lot | 17% | 37% | 62% | 42% |
| Old city | 30% | 27% | 0% | 0% |

Nights are unchanged: mice leave the nest at dusk.

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008, paired by
map, mean ± standard error;
`results/mice-nest-on-open-ground-2026-12-25/`):

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 79.3 | 80.1 | +0.7 ± 2.2 |
| Cats at the end | 77.1 | 90.6 | +13.5 ± 6.5 |
| Cats, lowest | 27.2 | 31.3 | +4.2 ± 1.7 |
| Average age at death, adults (years) | 2.46 | 2.61 | +0.15 ± 0.07 |
| Mice killed per cat per year, all maps | 310 | 300 | -11 ± 9 |
| Farmstead | 391 | 377 | -14 ± 23 |
| Suburban edge | 387 | 405 | +18 ± 19 |
| Industrial lot | 456 | 409 | -47 ± 16 |
| Old city | 7 | 7 | +0.2 ± 0.4 |
| Mice on the map | 116 | 115 | -0.8 ± 2.3 |

No clear change in the average number of cats, mice killed or mice alive. Three
of the 26 measures compared pass 2 standard errors (cats at the end, fewest
cats, age at death). They are not independent, about one would pass by chance,
and nothing in the change explains more cats, so treat them as unproven. Cats on
industrial lots seem to catch about 10% fewer mice (8 maps, one of four
landscapes looked at).

**What is left.** Real mice are mostly nocturnal, so probably more than a third
should be in the nest at a given moment of the day. The chance of going to the
nest is a tuning guess and was left alone.

**A rare older bug seen on the way.** The fuzz test flagged
`adopter-after-dark` twice (an adopter still on the map at night). The version
before this change does the same with fuzz seed 5 (12 runs), so it is not new.
Not fixed here.
