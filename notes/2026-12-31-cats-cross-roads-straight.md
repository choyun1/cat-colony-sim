# Cats cross roads straight instead of walking along them

Made with AI help and under review.

**Why.** Cho saw cats in Clowder City, the game that uses this simulator, walk on or beside the road for no reason. A cat
heads in a straight line for where it is going, so when that line runs along a road, the cat does too.

**What changed** (`src/sim/routing.js`, `followRoute` and `takeStep` in `src/sim/step.js`)

- A cat whose way touches a road now plans it, as it already did for water. In the plan, 1 px on a road counts as 5 px of
  open ground, and 1 px within 10 px of a road as 2. Turns on or beside a road are left out where possible, so a road is
  crossed in one go. How a cat looks out for cars at the curb is as before.
- A route is planned again once its target, such as another cat, has moved 64 px. Before, the cat first walked to where the
  target had been.
- A cat that keeps clear of a person goes along the curb and not into the road.
- A cat after prey or a playmate, or running from a predator, takes no notice of this.

**Source.** None for the prices, which are guesses. A web search found GPS studies of how often cats cross roads, but none of the
angle at which they do. One reports that owned cats in Ontario used roads less than expected by chance
(PeerJ 2024, article 17159). Only the search summary was read, not the paper.

**Time on roads** (`tools/road-visits.mjs`, seeds 1001 and 1002, 4 days each, in ticks of all cats together). "Along" means that the cat
left on the other side after walking more than 1.5 times the road's width. "Back" means that it left on the side it came from.

| | Before | After |
|---|---|---|
| Farmstead, Suburban edge, and Industrial lot: across | 1,773 | 1,595 |
| along | 741 | 68 |
| back | 572 | 371 |
| Old city: across | 4,549 | 6,237 |
| along | 3,782 | 2,104 |
| back | 3,270 | 4,609 |

In the old city, where cats live among alleys 24 px wide, only the walks along roads became fewer. Much of "back" there is toms that
stand still in an alley while they court a queen. That is not changed here.

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008, paired by map, mean ± standard error;
`results/cats-cross-roads-straight-2026-12-31/`)

| Measure | Before | After | Difference |
|---|---|---|---|
| Cars' share of deaths | 0.057 | 0.035 | -0.022 ± 0.004 |
| Starvation's share of deaths | 0.148 | 0.176 | +0.028 ± 0.011 |
| Cats, average over the run | 101 | 96 | -5.1 ± 3.8 |
| Kittens surviving to adulthood | 0.371 | 0.367 | -0.004 ± 0.009 |

Fewer cats die by car. More starved, which came mostly from the 8 Old city maps: 9.1 ± 3.4 more adults and 22.1 ± 8.9 more kittens a map.
That did not repeat on 8 new Old city maps (seeds 1009 to 1016): 2.0 ± 7.7 fewer adults and 13.6 ± 12.6 fewer kittens. Cars again killed fewer
adults there, 16.1 instead of 23.2 a map (-7.1 ± 2.7). So the rise in starving is probably chance, though 16 maps cannot rule out a small one.
The other landscapes were not repeated on new maps.

These runs do not have the correction for cats stuck at corners of the water, which was merged while they ran.

**In the game**, with that correction in both versions (Clowder City's `tools/play-check.mjs`, plan `2`, streets 1001 to 1024, a game of up to
56 days each): cars killed 2.0 cats a game before and 1.6 after (-0.5 ± 0.3), 10.9 and 6.0 starved (-4.9 ± 2.8), and 64 and 69 cats were left
(+5.1 ± 3.4). None of these passes 2 standard errors, and starving again does not rise.

**Fuzz test:** `stalled` six times, the known kind; main reports it five times (`notes/2026-12-31-cats-walk.md`).
