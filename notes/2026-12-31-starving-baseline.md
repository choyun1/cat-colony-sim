# The jump in starving did not repeat on new maps

`notes/2026-12-31-drinking-in-passing.md` reported that `main` starved many more cats than earlier the same day. On 32 other
maps it did not. No bug was found, and nothing in the simulator is changed here. Made with AI help and under review.

"Starved" is cats and kittens that starved per 100 cat-years, where a cat-year is one cat for one simulated year. The versions are
`d87a149` and `e20ba48`. Between them came the five smaller bug fixes, the fix for cats stuck at water, and the straight
road crossings. Every batch is 4 landscapes for 6 years, compared by map, mean ± standard error.

| Maps | Before | After | Difference |
|---|---|---|---|
| Seeds 1001 to 1008 (32 maps, where the jump was noticed) | 8.7 | 14.1 | +5.3 ± 1.0 |
| Seeds 1009 to 1016 (32 other maps) | 10.3 | 9.5 | -0.8 ± 1.0 |
| All 64 | 9.5 | 11.8 | +2.3 ± 0.8 |

The second row is the fairer test, because those maps were not picked for showing a rise. For the same reason the last row
probably overstates it. Adult deaths per 100 adult-years did not change on the other maps either (17.2 to 17.1, -0.1 ± 0.7),
and there were more cats (97.4 to 104.7, +7.3 ± 3.0).

**The first maps were probably lucky before.** All the pull requests of that day compared themselves with the same run of the
old version on seeds 1001 to 1008. On it 8.7 starved, and each of the four changes tried against it or built on top of it, which includes
drinking in passing, showed more. Over the 64 maps, starving rose most where it had been lowest (correlation -0.52), which is what
happens when a low start is partly luck. This does not explain everything: the two sets of maps differ by more than their
standard errors allow for (4.3 standard errors), and the reason is not known.

**A small part is probably real.** On the 32 other maps, the five smaller fixes alone raised adults starved per 100
adult-years by 1.2 ± 0.4. Their note links the rise in adult deaths to the rule that pregnant queens stay. With all three changes the difference on those
maps is 0.8 ± 0.6.

**Fewer cats killed by cars does not explain the rise.** Cars killed 18.2 cats a map before and 11.8 after, but starving did
not rise more on the maps where cars killed fewer (correlation -0.09).

## What this means for later tests

- Compare with `main` as it is now, not with an older batch. With cats that drink in passing (the same simulation as `eba7f7f`), 11.9 starved on seeds
  1001 to 1008. That version has not run on seeds 1009 to 1016.
- For starving, a standard error of about 1 on 32 maps can mislead. Repeat a surprising result on seeds 1009 to 1016 before acting on it.
- The gain in starving that drinking in passing showed on seeds 1001 to 1008 (-2.2 ± 1.1) was measured against the high 14.1, so it may be luck
  too. Its note already says not to credit it.

The batches and the script that makes these numbers are in `results/starving-baseline-2026-12-31/`. The two correlations and the
4.3 were worked out separately and are printed by `spread.py` there.
