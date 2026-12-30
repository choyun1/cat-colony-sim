# Prey-only cats: empty bowls and shorter hunts

Status: 1A, 1b A, 2A (scaled by hunger) and a faster final rush built
(2026-12-22); see "What came of it". Results here were produced with AI
help and are under review.

## In short

With no people and no newcomers, rural colonies in the sim die out
(15 of 32 maps in 6 years; `results/no-feeding-2026-12-21/`). Real
feral cats live on prey alone at low density (Liberg et al. 2000,
under 5 cats/km² on dispersed prey, and those populations persist), so
the sim is wrong here. A cat living on prey catches about 1.7 mice a
day. At 4 energy a mouse it needs about 7.5 a day, because it uses
about 30 energy a day. Mice are not scarce: about 37 a day die of other
causes on each rural map, against 12 caught by cats.

A time budget of prey-only adults found two causes:

1. A hungry cat spends **11% of its day walking to empty bowls**,
   because it forgets after 2 days that a bowl was empty.
2. Each hunt takes too long. **64 hunting ticks per kill**, counting the
   hunts that fail, against the roughly 600 × 30% = 180 ticks a day a
   cat spends hunting. **41% of hunting time goes to hunts the cat drops
   halfway**: every 15 ticks it chooses again, and nothing favors the
   mouse it is already after.

Proposal: fix both (decisions 1 and 2), then measure. Decisions 3 and 4
are fallbacks if that is not enough.

## Terms

- **Tick**: one sim step. A day (DAY) is 600 ticks.
- **Energy (E)**: a cat's stored energy, 0 to 100. A resting adult uses
  0.05 a tick, about 30 a day. A mouse gives 4 (PREY_V).
- **Hunt**: one stretch of ticks in which a cat targets one prey animal
  (`c.tgt.k === 'prey'`). It ends in a kill, a time-out (the chase
  passes 80 ticks and the cat gives up) or a switch (the cat's next
  choice picks something else).
- **Pounce**: the strike when the cat gets within 7 px. It succeeds or
  the mouse dodges and runs.
- **Prey-only maps**: Suburban edge, Farmstead and Industrial lot, seeds
  1001 and 1002, with `care autoBowls adopt kitadopt ac` off,
  `tnrMode=Off`, `imm=0`, `dump=0`.

## What was measured

Scripts and raw output:
`/mnt/project-files/diagnostics/timebudget-2026-12-22/` (throwaway; not
in the repo). The sample covers the first 10 days of each of the 6 maps,
fed (default settings) and prey-only, on main at d6c8506.

### Time budget (share of adult samples, every 10 ticks)

| Activity | Fed | Prey-only |
|---|---|---|
| Sleeping | 41% | 23% |
| Hunting, approaching (prey over 24 px away) | 4.5% | 19.7% |
| Hunting, close (within 24 px) | 2.6% | 9.7% |
| Walking to an empty bowl (stock under 3) | 0.5% | 11.1% |
| Walking to a stocked bowl | 9.0% | 0% |
| Going to a garbage pile | 2.4% | 7.9% |
| Bed, wander, drink, court, other | 40% | 28% |
| Pounces per adult-day | about 1.6 | about 6 |
| Mouse kills per adult-day | about 0.5 | about 1.8 |

### Anatomy of a hunt (prey-only maps, 9,642 hunts)

| How the hunt ended | Hunts | Mean ticks | Median start distance | Share of hunting ticks |
|---|---|---|---|---|
| Kill | 3,452 | 24.6 | 39 px | 38% |
| Time-out (chase over 80 ticks) | 1,731 | 26.5 | 30 px | 21% |
| Switched to another choice | 4,459 | 20.3 | 85 px | 41% |

That works out to 64 hunting ticks per kill. I did not check what the
switching cats chose instead (another mouse, a bowl, rest).

### Arithmetic

A prey-only cat needs 30 / 4 = 7.5 kills a day. At 64 ticks per kill
that is 480 ticks, 80% of a 600-tick day, while it actually hunts about
30% of the day. Real cats show this is feasible: McGregor et al. 2015
(PLoS ONE 10(8):e0133915) filmed feral cats in Australia making about
1.1 hunts an hour with 32% success, about 7.2 kills per cat per 24
hours, while walking, running or hunting about 35% of the time.

If switching were removed and the time spent on it went into finishing
hunts, ticks per kill would fall to about 38 (64 × 0.59). Then 7.5 kills
take about 285 ticks, 47% of the day. With the 11% now spent on empty
bowls added to hunting, a cat that hunts about 40% of the day would get
about 6.3 kills, roughly 25 energy a day. That is close to break-even
but probably still a little short. These are estimates from the shares
above, not a run.

## Decisions

### 1. Remembering empty bowls

Now (`src/sim/decisions.js`, the bowl loop in `choose()`): a cat stores
what it saw at a bowl. After 2 days without seeing it, it assumes the
bowl holds 30 (15 for a garbage pile) and may walk there again.

- **A. Remember empty until seen again, unless the bowl has ever had
  food while the cat watched.** A bowl the cat has never seen stocked
  stays "empty" in memory. A bowl it has seen stocked returns to the
  2-day rule, so fed cats keep checking bowls that a caretaker fills.
- B. Lengthen the 2-day memory to, say, 7 days for everyone. This is
  simpler but also changes fed colonies, where bowls do refill.
- C. Leave it.

Recommendation: **A**. It changes only bowls that have never been fed,
so the default maps should hardly move. The 2-day rule itself is a
tuning guess. I found no source for how long cats keep checking an
empty feeding site.

How a cat finds out that an empty bowl has started to fill, under 1A:

- **By chance (already in the code).** Whenever a cat comes within its
  sight range of a bowl, it reads the bowl's stock right then and
  updates its memory. A cat that passes a bowl a new caretaker has
  started filling sees the food, and from then on that bowl follows the
  2-day rule. The only thing 1A removes is a special trip to a bowl the
  cat has only ever seen empty.
- **By following other cats (not in the code; decision 1b).**

### 1b. Learning a bowl from other cats

Cho asked (2026-12-22) whether cats should also rediscover a bowl by
following the crowd. Now a cat notices other cats at a bowl only when
the bowl itself is in sight, so the crowd tells it nothing it would not
see anyway.

Sources: evidence for cats learning from other cats is thin and mostly
about lab tasks, not feeding sites. Chesler 1969 (Science
166:901–903) found kittens learned a lever press for food faster by
watching their mother than an unfamiliar cat. Fugazza et al. 2021
(Animal Cognition 24:121–131) review the cat work and call it limited
and specific to the setting; they note the older studies cannot tell
copying apart from simply being drawn to the place or object another
cat used ("local" or "stimulus enhancement"). I found no study of feral
cats learning feeding sites from each other.

- A. **Seeing cats eat counts as seeing food.** When a cat sees another
  cat eating (within its sight range) at a bowl it remembers as never
  stocked, it marks the bowl as stocked and may go there. This is
  local enhancement in its simplest form.
- B. **Kittens learn their mother's bowls.** A kitten copies the bowl
  memory of its mother at weaning. Closest to Chesler 1969, but it
  does not help adults find a new bowl.
- C. Leave it; chance discovery only.

Recommendation: **A**, as a tuning-level rule with the two citations
above and marked as such. It is small, only affects bowls a cat
remembers as never stocked, and lets news of a new feeding spot spread
through a colony. B could come later.

### 2. Sticking with a hunt

Now: every 15 ticks the cat runs `choose()` again. A bowl it is already
heading to gets a +3 bonus (`if (c.tgt && c.tgt.s === s) v += 3`), but
the mouse it is already after gets none. 41% of hunting ticks are spent
on hunts that end this way, at a median 85 px from the mouse.

- **A. Give the current prey the same kind of bonus (+3 to its value
  while the cat keeps it).** Small change, same pattern as bowls. The
  cat still drops a hunt for something clearly better, such as a
  threat or an urgent drink.
- B. Commit fully, like urgent drinks: no new choice while hunting until
  kill, time-out or the mouse leaves sight. Bigger effect, but the cat
  can't break off for something better.
- C. Leave it.

Recommendation: **A**. The +3 is a tuning guess, matched to the bowl
rule. I have no source with a number for how often real cats abandon
a stalk.

### 3. Fallback if 1 and 2 are not enough: more hunting when hungry

Now: hunger raises the value of prey by up to 30%
(`1 + 0.3 * desperation(c)`), but resting and sleep still take most of
the day.

- A. Raise it to up to 100% (`1 + 1.0 * desperation(c)`), so a thin cat
  spends more time hunting.
- **B. Decide after measuring 1 and 2.**

Recommendation: **B**.

### 4. Fallback: hunt-length details

Time-outs take 21% of hunting time, and approaches start a median
39–85 px away at cat walking speed. Shortening those (for example a
faster stalk or a shorter chase limit) would need sources on stalk
speed and chase length that I have not found yet. Recommendation: no
change now; revisit only if 1 to 3 fall short.

## How it will be checked

For each change: rebuild, trace check (expected to fail, then
re-record), smoke, fuzz, and these runs before and after, compared
paired by seed:

1. the 32-map Default test (`node tools/batch.mjs run`), about 12
   minutes, to see the effect on fed colonies;
2. the 32-map prey-only test (same with the prey-only settings above),
   about 12 minutes, for extinctions (now 15/32), cats on average (now
   13.5) and kills per adult-day (now about 1.7).

Success would be: few or no prey-only rural colonies dying out within 6
years, kills per adult-day closer to McGregor's 7.2, and fed maps
changing little. The extinctions on Suburban maps may stay higher, since
real suburban cats rely on people.

## What came of it

- **2026-12-22 (PR #40):** Cho approved 1A, 1b A and 2A, and they are in
  the sim. The goal is not met: 15 of 32 prey-only colonies still die out
  within 6 years, although they hold more cats on average (13.6 to 15.6,
  +2.0 ± 0.9). Fed Old city maps lost 15.5 ± 3.1 of 90.7 cats, mostly
  because of 2A, whose bonus also goes to well-fed cats. Decision 3A made
  no difference in a short trial. A faster final rush (decision 4) helped
  most. Numbers and trials are in `notes/NOTES.md`, 2026-12-22.
- Correction: the 11.1% of time on "empty bowls" above is 7.5% bowls and
  3.6% emptied garbage piles.
- **2026-12-22, second round (PR #40):** Cho chose to scale 2A's bonus by
  hunger and to speed up the final rush from 1.6 to 2.4 times walking
  speed. Prey-only colonies dying out fell from 15 to 6 of 32, and cats on
  average rose from 13.6 to 17.4 (+3.8 ± 0.8). Fed maps show no clear
  change on average (+0.6 ± 1.6), but Old city holds 7.4 ± 3.1 fewer cats.
  Surviving rural colonies are still tiny, about 1 to 4 cats after 6
  years.
- **2026-12-22, retest on the current main (PR #40):** with the new leaving
  age and older replacement toms merged in, 11 of 32 prey-only colonies die
  out against 15 on main, which could be chance. Cats on average rise by
  3.6 ± 0.9. Fed maps, Old city included, show no clear change.

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review. The
time budget and the number of colonies that died out came out the same. The text above is left as it
was written, so read it with these corrections. Scripts:
`results/design-note-reviews-2026-12-30/prey-only-hunting/`.

1. **"64 hunting ticks per kill" is wrong. It is about 96.** The script counted every hunt whose
   target was gone, including birds that flew off, and credited each cat chasing the same mouse. A
   rerun of the six maps gives the same 3,452 such endings but only 2,296 kills. So 7.5 kills a day
   needed about 723 ticks, more than the 600-tick day, not 480. Without switching it is about 57
   ticks per kill, not 38, and hunting 40% of the day gives about 4.2 kills, not 6.3. "Close to
   break-even" does not hold. The "64 to 59" in `notes/NOTES.md` should be about 96 to 88.
2. **"So the sim is wrong here" does not follow.** Liberg's figure is cats per area, and the note
   never checked the size of a map. `docs/design/rabbits.md` did later: at a guessed 2 to 4
   hectares, a patch would hold 0.1 to 0.2 cats. It also found that 74% of these cats' energy came
   from garbage. So Liberg does not support the aim that few or no rural colonies die out.
3. **Most time-outs are missed pounces, not long chases.** Only 25 of 1,731 lasted over 80 ticks.
   Each miss adds 25 to the chase counter, and 83% had at least two misses. Decision 4 should have
   considered pounce success.
4. **"About 1 to 4 cats" are averages that include dead colonies.** The 18 surviving rural maps
   ended with 1 to 8 cats.
5. **Smaller:** the median of 85 px is the distance when a hunt starts, not when it ends. "37 a day
   die of other causes against 12 caught" is year 1; over six years it is 38.5 and 4.0.

**Changed since:** a day is 1,200 ticks (2026-12-22).

**Not verified:** the full text of Fugazza 2021. The 20-day trials were not rerun.
