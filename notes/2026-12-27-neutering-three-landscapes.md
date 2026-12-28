# Neutering in three landscapes, rerun after the starving mothers fix

**Why.** Two changes since the last neutering runs move the number of cats: at most
two litters per nest (PR 112) and mothers eating before they nurse, with more
bowls for big colonies (PR 116). Cho asked for the runs again. The simulator does
not change here.

**What ran.** 216 maps on commit 3f39e7e with `tools/steady-neutering.mjs`: Old
city, Suburban edge and Farmstead, 6 rates x 2 conditions x seeds 1001 to 1006, 4
untreated years and then 20 with 0 to 50% of the intact adults neutered every half
year. The setup, terms and measures are those of
`notes/2026-12-25-neutering-suburbs-and-farms.md` and
`notes/2026-12-26-neutering-old-city-rerun.md`, which ran on 60f6c74 ("before"
below). Runs and all numbers: `results/neutering-three-landscapes-2026-12-27/`.

**With newcomers.** All cats in the last 5 years as a percentage of the same maps
untreated (± jackknife standard error, 6 maps):

| Neutered every half year | Old city, before | now | Miller | Suburban edge, before | now | Miller | Farmstead, before | now |
|---|---|---|---|---|---|---|---|---|
| 10% | 112 ± 4% | 92 ± 7% | 96% | 86 ± 10% | 76 ± 16% | 97% | 104 ± 20% | 95 ± 11% |
| 20% | 115 ± 4% | 91 ± 2% | 86% | 90 ± 7% | 110 ± 12% | 93% | 93 ± 20% | 97 ± 9% |
| 30% | 111 ± 6% | 95 ± 7% | 67% | 87 ± 5% | 115 ± 11% | 86% | 99 ± 18% | 75 ± 13% |
| 40% | 114 ± 4% | 95 ± 6% | 52% | 67 ± 14% | 88 ± 10% | 77% | 98 ± 16% | 85 ± 12% |
| 50% | 107 ± 5% | 85 ± 6% | 44% | 67 ± 6% | 104 ± 8% | 68% | 90 ± 16% | 95 ± 15% |
| All five together | 112 ± 3% | 92 ± 5% | | 79 ± 5% | 99 ± 8% | | 97 ± 17% | 89 ± 9% |

The last row averages each map over the five rates. It was added after seeing the
results, because the single rates swing without a pattern.

- **No clear drop in any landscape.** With all rates together, 92, 99 and 89% of
  the cats are left, each within 2 standard errors of 100%.
- **The gap between Old city and suburbs is gone.** On 60f6c74 Old city kept 24 to 46
  points more of its cats than suburbs at every rate. Now it is 7 ± 10 points
  fewer with all rates together. That finding should not be used.
- **Suburbs no longer fit Miller's small urban population** at 50%: 104 ± 8%
  against 68%.
- **Old city moved closer to Miller, but only because untreated colonies grew.** It
  has 166 cats untreated, up from 137. Neutered, it has 153 on average, against
  152 before.
- **Adults rise with neutering** in Old city (125 ± 6% of untreated, all rates
  together) and suburbs (128 ± 10%). On farms it is unclear (111 ± 11%). As before,
  fewer adults die and leave: from 0 to 50% in Old city, deaths fall from 47.8 to 18.4
  per 100 adult-years and leaving from 47.7 to 7.6.

**Isolated** (all cats, same measure):

| Neutered every half year | Old city, before | now | Suburban edge, before | now | Farmstead, before | now |
|---|---|---|---|---|---|---|
| 10% | 84 ± 4% | 100 ± 4% | 127 ± 37% | 71 ± 24% | 81 ± 23% | 131 ± 34% |
| 20% | 91 ± 8% | 106 ± 4% | 76 ± 9% | 81 ± 21% | 41 ± 17% | 117 ± 10% |
| 30% | 77 ± 16% | 103 ± 8% | 67 ± 31% | 57 ± 18% | 78 ± 18% | 52 ± 26% |
| 40% | 74 ± 15% | 74 ± 17% | 38 ± 20% | 28 ± 17% | 33 ± 11% | 24 ± 19% |
| 50% | 57 ± 17% | 55 ± 14% | 4 ± 2% | 5 ± 2% | 2 ± 1% | 16 ± 6% |

**This part holds up.** At 50%, none of the 12 suburban and farm colonies had an
intact female left on the last day, but 4 of 6 in Old city did. In Miller's model
every isolated colony is gone at 30% or more, so ours still resist longer.

**How far to trust this.** The two batches cannot show whether the suburbs changed
because of the simulator or by chance. With all rates together the change is +19 ±
10 points, just under 2 standard errors. Single rates do not rise or fall steadily
(suburbs now: 76, 110, 115, 88, 104%), which suggests that 6 maps per rate are too
few and that the standard errors, from 6 maps, are themselves rough. The two
changes were not tested apart. The other limits are those of the earlier notes:
20 years against the paper's 50, and one model compared with another, not with
real cats.

**Checks.** An untreated 2-year run in Old city and on Farmstead gave the same yearly
counters and headcounts with this script as with `tools/batch.mjs`. The first 4 years
are identical at all 6 rates on every map. The share neutered per round came out at
10.0, 19.9, 30.1, 39.8 and 50.0%.

These results were produced with AI help and are under review.
