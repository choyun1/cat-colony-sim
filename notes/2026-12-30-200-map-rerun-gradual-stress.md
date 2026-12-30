# The results page shows 200 maps with gradual stress effects

**What changed.** The results page now shows 200 maps of 10 years
(`results/default-200-maps-2026-12-30-gradual-stress/`), 50 on each landscape, on the
simulator at 3f06f86. It showed the same 200 maps on 7608b53. Two behavior changes lie
between them: stress effects that build up gradually (PR 135), and fewer stress points for
seeing a coyote (PR 137). A counting fix (PR 134) lies between them too. The simulator does
not change here.

**What it can and cannot say.** The changes were run together, so a difference below is
their joint effect. Nothing here was tested to find its cause.

**Against the earlier run of 2026-12-30** (the same 200 maps; mean difference ± standard
error; an adult-year is one adult living for one sim year; bold is at least 2 standard
errors from zero):

| Measure | Before | Now | Difference |
|---|---|---|---|
| Cats, average over the run | 101.1 | 100.9 | -0.2 ± 1.7 |
| Cats at the end | 106.9 | 104.1 | -2.8 ± 3.2 |
| Adult deaths per 100 adult-years | 19.4 | 19.3 | -0.1 ± 0.3 |
| Adults starved per 100 adult-years | 4.1 | 4.4 | +0.2 ± 0.2 |
| Adults that left per 100 adult-years | 19.8 | 20.6 | +0.7 ± 0.5 |
| Kittens surviving to adulthood | 37.4% | 36.9% | -0.4 ± 0.3 points |
| Kittens starved per 100 born | 7.0 | 7.5 | **+0.5 ± 0.2** |
| Birds killed per cat per year | 29.3 | 28.2 | **-1.1 ± 0.5** |
| Mammals killed per cat per year | 186 | 184 | -2 ± 3 |

| By landscape | Before | Now | Difference |
|---|---|---|---|
| Cats on average: Farmstead | 90.2 | 86.9 | -3.3 ± 3.9 |
| Suburban edge | 85.3 | 89.2 | +3.9 ± 3.5 |
| Industrial lot | 79.8 | 78.2 | -1.6 ± 3.6 |
| Old city | 149.3 | 149.3 | +0.1 ± 1.7 |
| Cats at the end: Farmstead | 105.2 | 84.0 | **-21.3 ± 6.7** |
| Suburban edge | 82.4 | 93.4 | +10.9 ± 6.1 |
| Industrial lot | 82.2 | 80.4 | -1.7 ± 6.2 |
| Old city | 157.8 | 158.5 | +0.7 ± 5.8 |
| Birds per cat per year: Farmstead | 30.0 | 26.9 | **-3.1 ± 0.9** |
| Suburban edge | 29.2 | 28.6 | -0.6 ± 0.7 |
| Industrial lot | 38.9 | 39.3 | +0.4 ± 1.7 |
| Old city | 19.1 | 18.0 | **-1.1 ± 0.3** |

- **Cat numbers did not change measurably** over the run as a whole. A change of more than
  about 3 cats either way on average is unlikely.
- **Farmstead ends with fewer cats, after ending with more in the last run.** It ended at 87.4
  cats in the run of 2026-12-29, 105.2 in the next, and 84.0 now. The last note said that its
  rise could be chance, and its average over the run changed in neither step. That
  makes a chance high in the last run a likely reason for much of this fall, but
  a real effect is not ruled out.
- **Slightly more kittens starve and slightly fewer birds are killed.** Both are small, and just
  past 2 standard errors over all maps. The fall in birds is clearer in Farmstead and Old city.
  Old city is still below the real range (23 to 46 birds per cat per year, Loss et al. 2013).
- **How many differences to expect by chance:** `compare.txt` has 22 measures for each
  landscape and for all maps, 110 in all, and 12 are at least 2 standard errors from zero. About
  5 would be expected by chance if they were independent, which they are not.
- **The change from year 6 to year 10** is +0.7 ± 2.8 cats (it was +2.3 ± 2.8), so there is still no
  late decline.
- **Colonies that nearly vanish:** 15 of 200 maps were under 10 cats at some point, as
  before. None ran out of cats.
- **Seven of the eight measures in the page's reality check are in their plausible range.** The
  share of adults with FeLV at the end is 0.9% (95% interval 0.7 to 1.2%), just under the range of 1 to
  8%. It was 1.2%, and the change, -0.2 ± 0.2 points, is within chance.

**A bug, found but not fixed (#159).** On Old city 1035 the page's check found one cat fewer than the
records add up to. A dog was chasing a cat when the cat was taken to the vet or clinic. The dog kept
running to the place where the cat had been, and 20 ticks later (day 149) it "caught" the cat and
killed it, although the cat was away (`find-missing-cat.txt`). A chase in `src/sim/step.js`
ends when the cat dies or reaches safety, but not when it is taken away. The cat then never came
back, and its death was not counted, because since PR 134 a cat that is dead while away is taken off
the list without counting it. Before PR 134 the same cat would have come back dead and been
counted then. A dog that does not kill the cat would bite it instead, and how often that happens
was not measured. This is the only map of the 200 with a mismatch, against about
125,000 deaths in all, so it moves no result here. `dashboard/source.json` names this map and
the reason, and any other mismatch still stops the page from being built.

**How it was run.** All 200 maps were run, in 3 h 7 min. The run was stopped once by a 2-hour limit
and resumed; the 4 maps in progress were started again. The 32 maps that are also in the
coyote test (`results/coyote-sighting-points-2026-12-30/`) are identical to it over its 6 years,
in the season headcounts and in every yearly counter that both batches saved.

These results were produced with AI help and are under review.
