# Fed cats hunt for fun

**Why.** Cho pointed out that sim cats hunted only to feed, while real cats also hunt when
they are full. Old city cats, who live on food scraps, killed about 9 birds each per year;
unowned cats kill 23 to 46 (Loss et al. 2013). (Per adult cat, daily rate x 365.)

**What changed**, in `src/sim/decisions.js`, as recommended in
`docs/design/hunting-for-fun.md`:

- **An urge to hunt.** About once a day, a fed (energy 35 or more), healthy, rested adult
  goes for the nearest prey it notices within 200 px, whatever its hunger. It gives up
  after 300 ticks (6 hours). If it notices no prey, the urge stays until it does.
- **Personality sets how often.** The wait is divided by (0.5 + playfulness) x
  (1.25 - caution), scaled to average 1 over the six types. A typical Gremlin feels like
  hunting about twice a day, a typical Hider about once in 4 days.
- **Other hunting by fed cats drops.** Prey is now worth 0.03 as much to a fed cat as to a
  starving one (`FED_HUNTING`, was 0.1), so the same behavior is not counted twice.

Hungry cats hunt as before, and a catch is eaten as before. The help text ("Hunting
rhythms") says so.

**Sources.** Cats that are not hungry also kill (Biben 1979), and hungry cats leave their
food to kill a rat (Adamec 1976). Pet cats that bring home prey score high on extraversion
or low on neuroticism (two studies, linked in the design note). Most were read only as
abstracts or summaries. The rate, reach, time limit and personality formula are guesses,
checked against the yearly kills.

**Result**, 96 maps x 6 years (4 landscapes x seeds 1001 to 1024), paired by map, mean ±
standard error:

| Measure | Before | After | Difference |
|---|---|---|---|
| Birds per cat per year, all maps | 27.6 | 28.2 | +0.6 ± 0.8 |
| Farmstead | 30.9 | 29.3 | -1.6 ± 1.7 |
| Suburban edge | 30.3 | 27.6 | -2.7 ± 0.9 |
| Industrial lot | 40.3 | 38.0 | -2.3 ± 1.8 |
| Old city | 9.0 | 17.9 | +8.9 ± 0.4 |
| Mammals per cat per year, all maps | 177 | 188 | +11 ± 4 |
| Old city | 7.6 | 11.3 | +3.8 ± 0.5 |
| Cats, average over the run | 100.7 | 97.7 | -3.0 ± 1.9 |
| Adult deaths per 100 adult-years | 19.6 | 20.2 | +0.6 ± 0.6 |
| Adults starved per 100 adult-years | 4.2 | 4.4 | +0.1 ± 0.4 |

Old city birds double and come close to the real range. The other landscapes stay inside
the ranges for birds and mammals (139 to 329). The total hardly moves because fun hunts
replace kills that fed cats made before.

**Cat numbers.** The 32-map Default test alone (seeds 1001 to 1008) gave -8.2 ± 3.7 cats, so
64 more maps were run. Those gave -0.4 ± 2.2, so the first result was mostly chance. A
loss of up to about 5 cats is not ruled out. The 96-map figure leans low, because the first
32 maps are what raised the question.

**Personality.** Fun hunts per cat per day: Gremlin 0.75, Bold 0.42, Mellow 0.42, Bully
0.32, Loner 0.24, Hider 0.18. The average is 0.5, not 1, because a cat with the urge often
has no prey near or is busy.

**What is left.** Old city birds are still a little low, and Old city mammals very low,
because only about 10 mice live there. The results page still shows the 200 maps from
before this change and the 4 bowls.

Results: `results/hunting-for-fun-test-2026-12-29/`. The new baseline for later changes is
`default-after.jsonl.gz` there.

**Checks.** The new version gives the same cats, kills and deaths as the tested copy on 6 maps
x 6 years (Farmstead and Old city 1001 and 1002, Suburban edge and Industrial lot 1003). New
replay traces recorded and checked (33 cases match); all 33 changed, as expected. Smoke test:
`errors []`. Fuzz test: only the known `stalled` kind, 5 flags (6 before). Types, format and
build checks pass.

These results were produced with AI help and are under review.
