# Cats no longer get stuck at corners of the water

A cat on its way to a bowl on the far side of a stream or pond could pace at the bank for a day or more, a few steps
from the way round, until it starved. This was found in the game clowder-city, which uses this simulator
([its ticket #9](https://github.com/choyun1/clowder-city/issues/9)).

## Why it happened

When water lies between a cat and its goal, the way round is planned once, as a few points joined by straight lines
(`route` in `src/sim/routing.js`), and the cat walks from point to point (`followRoute` in `src/sim/step.js`). Two
things went wrong, both seen by following single cats step by step in the game:

1. **Turning too early.** A cat turned toward the next point as soon as it was within 12 px of the one before. At a
   corner of the water, the straight line from there could still run into the bank. The cat then followed the shore,
   sometimes the wrong way, up to 70 px back, planned the same way again, and came back to the same corner.
2. **Lines that clip the water.** Whether a straight line is dry was checked every 8 px (`crossesWater`), but a cat takes
   steps of 1 to 2 px. A line could cut a corner of the water between two checks. The cat walked into it and followed
   the shore away, in one case for more than half a day.

## What changed

1. A cat turns toward the next point only once the straight line there is dry, or once it is within 2 px of the point it
   is at.
2. `crossesWater` checks every 2 px. The maps themselves are the same: houses, roads, and bowls were identical on all 96 maps
   compared (4 landscapes x seeds 1001 to 1024).

This makes cats do what the planned way was meant to do, so no source applies. The 2 px in both is a choice, close to
the length of a cat's step.

## Results

**Stuck trips** (`tools/stuck-at-water.mjs`, new; 4 landscapes x seeds 1001 to 1004, 20 days). A trip counts from when a
cat heads for a bowl with water in between. It is stuck once it has lasted a quarter of a day without the cat coming
within 30 px of the bowl.

| Measure | Before | After |
|---|---|---|
| Trips across water | 1,432 | 1,229 |
| Of those, stuck | 133 (9.3%) | 42 (3.4%) |
| Time on stuck trips, after the first quarter of a day | 19.9 cat-days | 2.8 cat-days |

Most of the 42 left (31) are on two maps, Industrial lot 1003 and 1004. They last a short time, and why they happen was not looked into.

**The 32-map Default test** (6 years, paired by map, after minus before; `results/stuck-at-water-2026-12-31`):

- Cats and kittens that starved, a map over the 6 years: 55.4 to 59.9 (+4.4 ± 4.8), of about 535 born. This is no clear change.
- Cats, average over the run: 99.3 to 97.3 (-2.0 ± 3.2), no clear change.
- Cats taken by animal control: 14.0 to 10.7 (-3.3 ± 1.6). It is the only one of the 26 summary measures that moved by 2 standard errors or more.
  One in 26 is about what chance gives, and no cause was looked for.

**In the game** (24 streets, a year of 56 days, two ways of playing, averaged by street): 9.2 to 6.8 starved a year (-2.5 ± 0.9).
A likely reason for the difference is that the game's player moves bowls, which can put one across the water from the cats
that use it. That was not tested apart. The correction was tuned while looking at 4 of those streets; without them it is -2.5 ± 1.0.

**Limits:** 32 maps cannot rule out a change of a few cats, or of up to about 14 more starved a map over 6 years. Results are under review (produced with AI help).

**After merging #173 and #174** (animal sizes, and five smaller bugs): the traces were recorded again. The stuck trips,
the 32 maps, and the game were not run again on the merged version.
