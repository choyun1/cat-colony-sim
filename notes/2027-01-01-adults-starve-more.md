# More adults starve since the changes of 2026-12-31, but starvation's share of deaths did not clearly rise

On seeds 1001 to 1008, starvation's share of deaths had risen from 12.7% to 16.5%. Cho asked for the newest version to be run on
32 other maps, to see if that was chance. The rise in the share did not repeat. Adults did starve more often on both sets of
maps. Nothing in the simulator is changed here. Made with AI help and under review.

"Before" is `main` on the morning of 2026-12-31 (d87a149, and bcfc1ec for seeds 1009 to 1016, as in
`notes/2026-12-31-starving-baseline.md`). "Newest" is `main` at bd408dd. Every batch is 4 landscapes for 6 years of 40 days.
Differences are paired by map, mean ± standard error. An adult-year is one adult cat for one simulated year.

| Measure | Seeds 1009 to 1016, before | Newest | Difference | Difference on seeds 1001 to 1008 |
|---|---|---|---|---|
| Starved, share of all deaths | 15.1% | 15.6% | +0.6 ± 1.2 points | +3.8 ± 1.1 points |
| Cats and kittens starved per 100 cat-years | 10.3 | 11.7 | +1.5 ± 1.0 | +4.0 ± 1.1 |
| Adults starved per 100 adult-years | 4.0 | 6.0 | +1.9 ± 0.6 | +2.8 ± 0.7 |
| Adult deaths of any cause per 100 adult-years | 17.2 | 19.6 | +2.3 ± 0.9 | +1.3 ± 1.2 |
| Kittens starved per 100 born | 7.8 | 7.4 | -0.5 ± 0.7 | +1.5 ± 0.6 |
| Kittens born, per map | 533 | 571 | +38 ± 22 | +57 ± 21 |
| Cats, average over the run | 97.4 | 100.2 | +2.8 ± 2.7 | +3.1 ± 3.5 |

The other maps are the fairer test, because they were not picked for showing a rise. They were also used in earlier tests
of some of these changes, so they are not wholly new.

**What this means.** About 1 adult in 17 now starves in a year, against 1 in 25 before. The number of cats did not clearly change.

**Where it came from.** The same 32 maps were run at two versions in between:

| Step | Adults starved per 100 adult-years |
|---|---|
| The five smaller bug fixes | +1.2 ± 0.4 |
| Cats stuck at water, and straight road crossings | -0.4 ± 0.4 |
| Drinking in passing, staying out of the rain, and quicker trips with more rest | +1.1 ± 0.8 |

Only the first step is clear. One of its five fixes keeps pregnant queens from leaving the area, and
`notes/2026-12-31-smaller-bugs.md` ties the rise in adult deaths to that rule. It could not tell which fix the extra starving
came from (+0.6 ± 0.5 for that rule, +0.6 ± 0.5 for the other four). The last step is not clear, and these batches cannot split
it into its three changes.

**Limits.** Split by landscape there are only 8 maps each, which is too few to say where the rise is largest. Seven measures were
compared, so one of them passing 2 standard errors by luck would not be surprising, but adults starving is 3.3 standard errors
on these maps and 3.8 on the first ones.

**Checks.** The longer meals setting (off by default) merged after the last batch on seeds 1001 to 1008. The newest version gave
the same results as that batch on the 4 maps of seed 1001, so the batch still stands for it. The numbers come from `rates.py` in
`results/starving-check-2027-01-01/`.
