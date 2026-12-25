# At most two litters share a nest

**Why.** The limit on cats sharing a spot
(`notes/2026-12-24-cats-sharing-a-spot.md`) leaves out mothers and kittens.
Every mother picked a place near the middle of the nearest good building, taken
or not, and a cat house is so small that all its nests are one. So up to 7
litters lay in one nest, and 93% of nest mates came from different female
lines.

**What real cats do.** Mothers do share nests and nurse each other's kittens,
but the studies describe pairs that know each other. At Church Farm, 8 of 9
pairs of mothers shared a nest (Macdonald et al. 1987). On Ainoshima, 14 of 19
cases of shared care were between mother and daughter or littermates (Izawa &
Ono 1986). Both are as reported in Vitale 2022, *Animals* 12:126; the originals
were not read. In large groups such sharing tends to be between mother and
daughter (Bradshaw 2012, ch. 8). No count of litters per nest was found, so the
limit of 2 is a reading of these studies, not a measured value.

**What changed** (`findNest` in `src/sim/disease-and-life-cycle.js`, used for
births and for moving a litter).

- At most 2 litters share a nest, and only if their mothers are of one female
  line or friends (friendship over 0.1, as for guarding a shared nest).
- Nests closer than 24 px count as one: a mother nurses kittens within 22 px. A
  cat house (22 x 16 px) is therefore one nest.
- In a building, a mother nests anywhere inside, not just near the middle, so a
  barn or warehouse holds several nests.
- If a place is full she takes the next best: another building, a brush pile,
  the woods' edge or a hedgerow. At home, the last resort, she moves up to 60 px
  off if someone already nests there.

**Nests** (8 maps x 6 years, mean ± standard error over the maps, counting
litters 4 times a day):

| Share of litters | Before | After |
|---|---|---|
| Sharing a nest (another litter within 16 px) | 36.6% ± 7.2% | 8.2% ± 1.3% |
| With 2 or more others | 14.9% ± 4.2% | 0.2% ± 0.1% |
| With 3 or more others | 6.2% ± 2.0% | 0 |

The few groups of 3 that remain were not traced. Floods, which move a nest
without this check, may explain them.

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008, paired by
map, mean ± standard error; an adult-year is one adult living for one sim
year):

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 80.2 | 80.8 | +0.6 ± 3.3 |
| Cats at the end | 90.2 | 83.9 | -6.3 ± 6.0 |
| Kittens surviving to adulthood | 0.347 | 0.365 | +0.018 ± 0.014 |
| FeLV cases per adult-year | 0.12 | 0.04 | -0.09 ± 0.03 |
| Cat flu cases per adult-year | 0.93 | 0.85 | -0.08 ± 0.04 |
| Adult deaths per 100 adult-years | 22.9 | 24.4 | +1.5 ± 1.3 |
| Adults starved per 100 adult-years | 5.4 | 6.9 | +1.6 ± 0.9 |
| Starvation's share of deaths | 0.111 | 0.140 | +0.030 ± 0.012 |
| Average age of adults at death, years | 2.62 | 2.47 | -0.15 ± 0.05 |

So the number of cats does not clearly change.

**Old city changes most** (8 of those maps). It had the fullest nests:

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 130.8 | 133.8 | +3.0 ± 5.4 |
| Kittens dying of illness, per 100 born | 51.9 | 40.9 | -11.0 ± 2.4 |
| Kittens starved, per 100 born | 1.7 | 5.0 | +3.4 ± 0.8 |
| FeLV cases per adult-year | 0.38 | 0.08 | -0.29 ± 0.08 |
| Adults starved per 100 adult-years | 7.9 | 12.9 | +5.0 ± 1.8 |
| Adult deaths per 100 adult-years | 26.7 | 31.7 | +4.9 ± 1.8 |

Starvation rises in every group, toms (2.7 to 5.3 per 100 cat-years) and weaned
kittens included, not only in mothers. The likely reason is the one found for
the limit on resting spots: fewer die of illness, so more compete for the same
food. Less shared milk (energy given to other mothers' kittens falls from 56 to
11 per litter) probably adds to it for kittens. Neither was tested on its own.

In a separate look at one more seed over 2 years, 9% of Old city litters were in
the open near the mother's home, against none before, because every covered place
in reach was full.

**Checks.** The golden traces are re-recorded, because behavior changed. The
smoke test's dashboard check moved from map seed 3003 to 3005: with the new
version, 3003 no longer has a cat picked up by hand or taken to the vet, which
that check needs to see. Smoke test:
`errors []`. Fuzz test: only the known `stalled` kind, 6 flags. Types, format
and build checks pass, and the new traces replay identically.

These results were produced with AI help and are under review.

Files: `results/litters-per-nest-2026-12-25/`.
