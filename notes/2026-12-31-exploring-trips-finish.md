# Exploring trips run on until they are over

An exploring trip is a walk of 180 to 380 px that a cat takes to look for food or water it does not know of. This note
says why trips rose tenfold when the day got longer (ticket #141), and what was changed.

## Why trips rose

At the switch from 600 to 1,200 ticks a day (2026-12-22), trips rose from 79 to 761 a year per map on 32 maps. Each
possible cause was switched on and off on 16 maps for 1 year (paired by map, mean ± standard error):

| Version | Trips a year per map |
|---|---|
| 600-tick day | 62 |
| 600-tick day, with the rule that fed cats hunt less | 199 |
| 1,200-tick day, without the rule | 242 |
| 1,200-tick day, with the rule (what was merged) | 656 |

- **The main cause is the rule that fed cats hunt less** (`FED_HUNTING`), added in the same change as the longer day.
  Prey loses its pull as energy goes from 10 to 35. A hungry cat with no bowl worth going to
  then passes up a mouse it could catch, has nothing to do, and explores. In 74% of the trips by hungry cats, some prey nearby would have
  been worth hunting without the rule. The rule accounts for 414 ± 72 of the rise of 594 ± 113.
- **Cats also choose twice as often in a longer day,** and setting out has a chance per choice. Without the rule, half
  as many choices brought trips from 242 to 151.
- **The rest,** 151 against 62, was not pinned down. Fewer mice nearby is a guess.

No missed clock number was found, so earlier results stand as they are.

## What changed

A hungry cat with nothing better to do sets out exploring half the time. The code meant a trip to last up to 400 ticks,
but the cat made that same 50% choice again every 15 ticks and often turned back. Now it makes the choice only when
it sets out. The trip ends within 15 px of the target, after 400 ticks, or when something better turns
up, such as food, prey, or a nap (`isExploring` in `src/sim/knowledge.js`). There is no source for this; it makes the code do
what its comment said. The rule that fed cats hunt less stays as it was.

## Results

**The trips** (16 maps, 1 year):

| Measure | Before | After |
|---|---|---|
| Trips a year per map | 712 | 528 (-184 ± 109) |
| Trips over within 30 ticks | 82% | 53% |
| Trips that arrive (within 20 px) | 5% | 16% |
| Average length, straight line | 44 px | 87 px |
| Time exploring, as a share of adults' time (young cats' trips included) | 1.0% | 1.4% (+0.40 ± 0.14 points) |

Most trips still stop early, now mostly because the cat finds prey (25%), goes to bed (20%), or goes to a bowl or scraps (17%).

**The 32-map Default test** (6 years, paired by map, after minus before):

- Trips a year per map: 1,132 to 866 (-266 ± 88).
- Cats, average over the run: 93.2 to 91.7 (-1.5 ± 3.2), not a clear change. By landscape: Farmstead +6.2 ± 5.2,
  Suburban edge +0.9 ± 7.9, Industrial lot -4.3 ± 7.1, Old city -8.8 ± 4.6.
- Adults that starve, per 100 adult-years: 3.6 to 3.7 (+0.1 ± 0.5).
- Killed per adult per year (365 days): mice 181 to 183 (+2 ± 8), birds 28.6 to 27.9 (-0.7 ± 1.2).
- Bowls and scraps found by adults new to them, a year per map: 155 to 160 (+4 ± 5). So longer trips did not clearly help cats find food.
- The share of cats that are Loners rose from 15.6% to 20.0% (+4.5 ± 1.7 points). It is the only one of the 26 summary
  measures that moved by 2 standard errors or more. One in 26 is about what chance gives, and no cause was looked for.

**Limits:** 32 maps cannot rule out a change of a few cats. Results are under review (produced with AI help).
