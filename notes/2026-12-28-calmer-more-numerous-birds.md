# Calmer and more numerous birds

**Why.** In the 200 maps of 2026-12-27, cats killed 6.5 birds each per year,
down from 8.8 on 2026-12-25, against 23 to 46 for unowned cats in Loss et al.
2013. Two causes, measured on copies (8 maps x 3 years, paired by map, mean ±
standard error):

- **The drop** came from the extra bowls of 2026-12-27. Without them cats killed
  8.9 birds each instead of 5.8 (+3.1 ± 1.2), no different from the version
  before that change (-0.3 ± 0.5). More cats share the same birds, and
  better-fed cats hunt less.
- **The low level** came from birds that are hard to reach and few. Nearly half
  (49%) were scared off the map by a cat, and 8% were pounced on.

**What changed** (`src/sim/step.js`).

| Quantity | Before | After |
|---|---|---|
| A bird takes off when a fast-moving cat comes within (`BIRD_SCARE_DISTANCE`) | 60 px | 30 px |
| Average flight of a scared bird (`BIRD_FLIGHT`) | 170 px | 85 px |
| Birds arriving by day, per patch per 600-a-day tick (`BIRD_ARRIVALS`) | 0.08 | 0.16 |

**Sources.** The target is cited (Loss et al. 2013). The three values are not:
they were tuned to reach it. City birds take off about 8 m from a person, but
the sim has no scale in meters, so that can't set the 30 px. The flight stays
nearly 3 times the take-off distance, the cited ratio (see
`notes/2026-12-25-scared-birds-land-again.md`).

**Not chosen.** Making fed cats 3 times as interested in prey gave 10.3 birds,
but also 347 mice per cat a year, above the 329 mammals of Loss et al. Letting
half of the birds land near food gave fewer birds killed (4.0), because more
cats scare them there.

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008, paired by
map), against `main` at 3b49ae1:

| Measure | Before | After | Difference |
|---|---|---|---|
| Birds killed per cat per year, all maps | 7.3 | 32.6 | +25.2 ± 3.4 |
| Farmstead | 7.9 | 31.2 | +23.3 ± 4.9 |
| Suburban edge | 8.0 | 34.1 | +26.1 ± 3.0 |
| Industrial lot | 12.8 | 55.7 | +42.9 ± 9.1 |
| Old city | 0.6 | 9.2 | +8.6 ± 0.4 |
| Mice killed per cat per year | 231 | 195 | -36 ± 11 |
| Cats, average over the run | 90.7 | 92.9 | +2.2 ± 3.9 |
| Adults starved per 100 adult-years | 3.8 | 4.2 | +0.4 ± 0.5 |

"Per cat" is per adult cat, averaged over maps. The number of cats and
starvation show no clear change. In Farmstead, adult deaths rose by 2.7 ± 0.9
per 100 adult-years; the other landscapes show no such rise, and with this many
comparisons it can be chance.

**What is left.** Industrial lot is above the range. Old city is below it,
because its food scraps keep cats fed. The results page still shows the 200
maps from before this change.

Results: `results/calmer-birds-2026-12-28/`. Produced with AI help and under
review.

Checks: new replay traces recorded and checked (33 cases match). Smoke test:
`errors []`. Fuzz test: only the known `stalled` kind, 4 flags (6 before). Types
and format pass.
