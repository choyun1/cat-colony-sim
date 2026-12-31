# Five of the smaller bugs from the bug hunt fixed

Ticket [#169](https://github.com/choyun1/cat-colony-sim/issues/169) lists six smaller bugs left from the bug hunt of
2026-12-31. Five are fixed here, and one turned out to have no effect. Made with AI help and under review.

**What was wrong, and what changed** (`src/sim/step.js`, `src/sim/decisions.js`, `src/sim/cats.js`)

- **Dogs on their way home.** When a loose dog's time on the map was up it walked home, but the cat it had been chasing
  went on running from it. Now the dog lets the cat go when it turns for home.
- **Pregnant queens that leave.** A mother of unweaned kittens never leaves the area, but a pregnant queen could. Now she
  stays too. Females mostly stay where they were born (Liberg 2000). No source on pregnant ones was found, so this is an
  assumption, and it is the one change here with a measurable effect (below).
- **Play and mothers on guard.** Another cat could draw a mother into play while she was driving off a threat. Now nobody
  can draw in a cat that is defending or moving her kittens, or one in a trap.
- **Sleeping on a road.** A car could not hit a sleeping cat, but the real mistake was that cats slept on roads at all. A
  bed beside the mother or a friend, or a step short of the place picked, could be on the edge of a road. Now a cat goes
  to the nearest dry spot off the road before it lies down. With no cat asleep on a road, the skipped car check no longer matters.
- **An adopter out after dark.** While strolling, the adopter walked a little beside the line that had been checked for
  water, met a stream, and followed its bank away from the road just as the visit ended. Now an adopter who meets
  water while looking around stops and picks another spot.

**Left as it is: pregnancy pauses in a trap.** It has no effect. In 16 map-years, 24 pregnant queens were caught before the
change and 19 after it. Every one was spayed or removed when the trap was checked, so none came out still pregnant.

**How often each happened.** 8 maps (4 landscapes x seeds 1001 and 1002) x 2 years (`counters.mjs`).

| Count | Before | After |
|---|---|---|
| Ticks in which a dog on its way home was still after a cat | 2,827 of 25,081 | 0 of 30,450 |
| Pregnant queens among cats that left | 6 of 118 | 0 of 114 |
| Mothers pulled from defending into play | 13 | 0 |
| Trapped cats drawn into play | 7 | 0 |
| Times a cat fell asleep on a road | 276 of 92,712 | 0 of 93,838 |

Kittens in a nest beside a road can still lie up to 5 px over its edge. Cars do not affect them, so this was left.

The late adopter came from the fuzz test (run 3, seed 97278). With only the adopter fix added to the old version, that same
run has no late adopter. It is rare: 0 of 1,459 adopters were late in another 30 runs, before or after the change.

**Effect on the colony.** 6 years of 40 days, paired by map, mean ± standard error. The Default test (seeds 1001 to 1008)
showed more adult deaths (19.9 to 23.0 per 100 adult-years, +3.1 ± 1.0), so it was repeated on 32 new maps (seeds 1009
to 1016). The rise was there too (+1.7 ± 0.6). On all 64 maps:

| Measure | Before | After | After minus before |
|---|---|---|---|
| Cats, average over the run | 98.9 | 102.8 | +3.9 ± 1.9 |
| Litters born, per map | 164 | 175 | +11.1 ± 3.7 |
| Adult deaths per 100 adult-years | 18.5 | 20.9 | +2.4 ± 0.6 |
| Adults starved per 100 adult-years | 3.9 | 5.3 | +1.4 ± 0.4 |
| Adults that left, per 100 adult-years | 23.0 | 21.4 | -1.6 ± 0.9 |
| Kitten deaths per 100 born | 59.8 | 60.1 | +0.3 ± 0.5 |

To find the cause, the 32 new maps also ran with the other four fixes but without the rule for pregnant queens:

| Measure | The four other fixes | Pregnant queens stay, added to them |
|---|---|---|
| Cats, average over the run | -0.6 ± 3.6 | +6.2 ± 3.0 |
| Litters born, per map | -2.0 ± 5.9 | +14.6 ± 6.1 |
| Adult deaths per 100 adult-years | -0.2 ± 0.7 | +1.8 ± 0.7 |
| Adults starved per 100 adult-years | +0.6 ± 0.5 | +0.6 ± 0.5 |

So the four other fixes had no measurable effect, and the rise in adult deaths comes with the rule for pregnant queens. The
likely reason is that a hungry queen who would have left now stays, has her litter, and shares the same food with more cats.
That reason was not tested on its own, and the 32 maps cannot say which fix the extra starvation comes from.

**Checks.** The smoke test has a new part 12 for the first four fixes. It fails on the version before and passes now. The
check of the dashboard's sum (part 6) now runs until a caretaker has picked up a cat, because the first 20 days no longer
had one. The golden traces are recorded again. The results are in `results/smaller-bugs-2026-12-31/`.
