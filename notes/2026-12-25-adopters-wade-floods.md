# Adopters wade a flood's shallow edge

**Why.** Adopters should be back at the road before dark, but the fuzz test
found three who were not. Replaying them showed the same cause each time: a
flood. A flood widens a stream or pond by one 10 px cell all round and covers
the footbridges. Adopters plan a walk that stays clear of the normal water, but
they were moved as if the flooded edge could not be crossed. Where the walk ran
close to a stream, they paced along the bank until the flood ended, the rescue
check moved them, or their time (2,400 ticks, two days) ran out.

**What changed** (`moveCaretakersAndAdopters` in `src/sim/step.js`,
`moveAround` in `src/sim/movement.js`). Only for adopters, the flooded edge no
longer blocks a step. Water that is there without a flood still does. That a
person wades a few steps of shallow floodwater is an assumption, not from a
source. Cats, caretakers and other animals move as before.

**Forced floods** (12 maps of 2x2 Classic patches, 8 days, a flood from 20% to
95% of every day; `results/adopters-wade-floods-2026-12-25/`):

| | Before | After |
|---|---|---|
| Adopters | 331 | 333 |
| Blocked by water at some point | 8 | 0 |
| Still on the map after dark | 2 | 0 |
| Stood in the normal stream or pond | 0 | 0 |

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008): 30 maps
are identical to the version before, and 2 differ (Suburban edge 1002, Old city
1004). Cats on average +0.16 ± 0.16, adopted -0.6 ± 0.4 per map over 6 years
(paired by map, mean ± standard error). No measure passes 2 standard errors.
