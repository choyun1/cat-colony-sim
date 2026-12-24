# Caretakers put out food by colony size

**Why.** A caretaker put out the same food however many cats there were:
2,520 energy a day at the default settings, before generosity and season. On
16 maps, colonies of 30 to 44 cats got 38 energy per cat a day, and colonies
of 110 or more got 14. In a survey of 222 people who feed cats, those with
more cats put out more in all but less per cat: 62 g of dry food per cat a day
at 3.3 cats, 38 g at 55 (Gunther et al. 2016, *Front Vet Sci* 3:21). That is
total food rising as cats to the power 0.83. Design note:
`docs/design/caretaker-food.md`.

**What changed** (`updateFoodScale` in `src/sim/caretaker-lives.js`).

- A caretaker counts the cats seen within 250 px on the last 7 rounds. Food is
  a normal fill x (cats seen / 54)^0.83, at most 1.5 times a normal fill. 30
  seen gives 0.61 times, 54 gives 1, and 88 or more gives 1.5.
- 54 seen is a colony of about 60: caretakers saw 53.6 cats in a week when 59.2
  were there (16 maps x 2 years).
- In the first 7 rounds a caretaker puts out a normal fill.
- The evening extra, food left before a trip, stand-ins and neighbors follow
  the same amount. Bowls hold up to 1.5 times more when more is put out.
- The caretaker's card shows the multiple as "Food for colony size".

The 1.5 limit and the 7 rounds are guesses. The survey compares different
feeders in one city and is self-reported; no study was found that followed one
feeder as a colony grew.

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008, paired by
map, mean ± standard error; an adult-year is one adult living for one sim
year):

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 76.1 | 77.9 | +1.8 ± 2.3 |
| Cats at the end | 76.9 | 80.7 | +3.8 ± 4.9 |
| Cats, highest | 113.3 | 123.4 | +10.1 ± 3.8 |
| Adults starved per 100 adult-years | 5.0 | 4.2 | -0.8 ± 0.8 |
| Adults that left per 100 adult-years | 19.3 | 18.0 | -1.3 ± 2.3 |
| Kittens born per map | 420 | 435 | +15 ± 18 |
| Largest fall from a peak (% of the peak) | 42 | 39 | -3 ± 5 |
| Food eaten by bowl raiders (energy per map) | 9,077 | 10,129 | +1,053 ± 462 |
| Food eaten by rats (energy per map) | 1,457 | 1,734 | +277 ± 93 |

So the number of cats does not clearly change. Peaks are about 9% higher, and
raiders and rats get a bit more. No single landscape shows a clear change in
average cats.

**Food put out** (16 maps x 3 years, not paired by day): with 80 to 109 cats,
2,591 a day instead of 2,082; with 110 or more, 2,462 instead of 1,901. With
30 to 44 cats it is about the same, 1,371 instead of 1,426, because the fuller
bowls used to leave no room for part of the fill.

**Small colonies** (24 maps from 8 cats, 4 years, no Old city): 46.0 cats at the
end instead of 49.3, -3.3 ± 4.4, so no clear change.

**One collapse.** On Industrial lot seed 1006 the colony fell from 90 to about 10
cats in the second year and never recovered. The caretaker had moved
away, no neighbor fed the cats, and nobody put out food for about 18 days. That
risk was there before. After it, the bowls were rarely empty, so the smaller
fill is not an obvious cause of the slow recovery, but that was not tested.

**Checks.** The golden traces are re-recorded, because behavior changed.
Smoke test: `errors []`. Fuzz test (16 runs x 20 days): only the known
`stalled` kind, 36 flags, as before. Types, format and build checks pass. The
test ran on a copy; 4 maps run again on the final page gave identical results.

These results were produced with AI help and are under review.

Files: `results/feeding-by-colony-size-2026-12-24/`.
