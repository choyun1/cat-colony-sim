# Caretakers' rounds take about 3 hours, not 8

The last step of `docs/design/longer-days.md` (decision 6).

**What changed.** Caretakers walk 6 px a tick instead of 2.4, and wait 10 to
30 ticks at each bowl instead of 30 to 90. Their looks at which cats are
near, their treats and their chances to pick a cat up come about 3 times as
often while they wait (every 3 ticks instead of 8, and every 13 instead of
40), so that a shorter wait still holds as many. The food they put out does
not depend on how long they stay. Adopters keep their old pace.

**Why.** A round took most of the daylight. All these numbers, and the goal
of 2 to 3 hours, are guesses at what looks right, not from a source.

**What a round is like now** (16 maps x 1 year, after minus before, paired by
map, mean ± standard error):

| Measure | Before | After | Difference |
|---|---|---|---|
| Length of a round, hours | 7.7 | 3.1 | -4.7 ± 0.3 |
| Treats handed out per day, whole map | 7.4 | 7.6 | +0.2 ± 0.4 |
| Cats that come within 80 px, per round | 11.7 | 12.5 | +0.8 ± 0.5 |
| Trust gained per day, summed over cats (each cat 0 to 1) | 0.68 | 0.73 | +0.05 ± 0.03 |
| Cats taken to the vet per day | 0.016 | 0.030 | +0.014 ± 0.007 |
| Rounds per day | 0.69 | 0.77 | +0.09 ± 0.03 |

The design note expected that trust rates would have to rise. They did not:
making the checks more frequent was enough. Rounds per day rose, but nothing
in this change makes a caretaker go out more often. In these runs caretakers
happened to be away for fewer days (30 against 49 in total) and one moved
away instead of three, so I read it as chance. It also accounts for some
of the extra trust and treats. The vet difference rests on about 10 trips
against 19.

**32-map Default test, 6 years** (after minus before):

- Cats on average 62.5 to 63.9 (+1.3 ± 2.5), at the end 61.7 to 69.2
  (+7.5 ± 4.1). No clear change.
- Kittens reaching adulthood +0.5 ± 0.9 points; adopted +0.7 ± 1.7.
- Three of 26 measures moved by more than 2 standard errors: litters per
  breeding queen per year 1.27 to 1.32 (+0.05 ± 0.02; source 1.4), average
  age of adults at death 3.0 to 2.8 years (-0.17 ± 0.08), and the share of
  deaths from cars 4.5% to 3.7% (-0.9 ± 0.4 points). With 26 measures, one
  such difference is expected by chance alone.

**Checks.** The 33 golden traces are re-recorded, because behavior changed.
Smoke test: `errors []`. Fuzz test (16 runs x 20 days): only the known
`stalled` kind, 12 flags. Types, format and build checks pass.

Files: `results/caretaker-rounds-2026-12-22/`.
