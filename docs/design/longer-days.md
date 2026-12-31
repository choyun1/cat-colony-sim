# Longer simulated days

Status: accepted by Cho on 2026-12-22, built the same day (see "What came of it").
Written with AI help and under review.

## In short

A day is 600 ticks, so one tick is 2.4 minutes, but cats and people
walk only 1 to 3 px in it. Crossing a patch takes most of a day. That is
why visits and rounds look wrong: a caretaker's morning round takes about
13 hours.

Proposal: make a day 1,200 ticks and keep the 40-day year. Do it in two
steps. First rewrite every number that is tied to the tick so that it
follows the day length, and prove at 600 ticks that nothing changed. Then
switch to 1,200 and retune.

**Changing only the constant would not work.** In a small probe it cost 8
of 49 cats on average and nearly tripled the mice each cat killed.

The adopters who stay until night are being fixed on their own in another
thread. Most of that problem is one fixed number, not the length of the day.

## Terms

- **Tick**: one step of the simulation. The page shows 60 a second at 1x.
- **`DAY`**: ticks per day, now 600. **`YEAR`**: 4 seasons x 10 days x
  `DAY`, now 24,000 ticks.
- **Patch**: one map tile, 1000 x 650 px.
- **Energy**: a cat stores 0 to 100 and burns about 30 a day at rest.
- **Adult-day**: one adult cat alive for one day.

## What a day looks like now, and with only the constant changed

A probe of 8 Default maps (4 landscapes x seeds 1001 and 1002), 1 year each,
on main at f46626a. The second column is a throwaway page with `DAY = 1200`
and nothing else changed. Script and raw output:
`/mnt/project-files/diagnostics/longer-days-2026-12-22/`.

| Measure | 600 ticks | Only `DAY` = 1,200 |
|---|---|---|
| Caretaker's round, median | 317 ticks, 12.7 hours | 322 ticks, 6.4 hours |
| Adopter's whole stay, median | 645 ticks, 26 hours | 659 ticks, 13 hours |
| Distance an adult walks per day | 518 px | 894 px |
| Share of the day an adult is moving | 41% | 35% |
| Share of the day an adult sleeps | 40% | 48% |
| Mice killed per adult per 365 days | 201 | 551 |
| Cats, average over the year | 49.5 | 41.2 |

Paired by map, second column minus first, mean ± SE over the 8 maps: cats
-8.3 ± 2.1, kittens born -19 ± 4.5 (from 70), mice +349 ± 85, distance
+375 ± 22 px. Eight maps for one year is a small test. It shows the
direction of what breaks, not the size a tuned version would have.

**Do cats walk too little?** Probably, though the map has no stated scale.
If the 40 px road is 7 to 10 m wide (the guess used in `rabbits.md`), a
patch is 175 to 250 m wide and an adult walks about 90 to 130 m a day.
Tracked cats go much farther:

| Cats | Distance per day | Source, and what was read |
|---|---|---|
| 15 free-roaming cats, Cyprus | median 1,233 m for males, 538 m for females | Zacharia et al. 2026, Animals 16(7):1101; most of the page, through a page reader |
| 95 pet cats with outdoor access, Denmark | median 2.4 km (middle half 1.3 to 3.7 km) | Jensen et al. 2022, Animals 12(14):1748; most of the page, through a page reader |

At 1,200 ticks the sim's cats would walk roughly 160 to 220 m a day. That is
closer but still short, so real distances don't argue against longer days.

## What is tied to the tick

1. **Already follows the day.** About 90 lines in `src/sim/` use `DAY`,
   and ages, pregnancy and life span use `YEAR`. Cat flu also scales itself
   (`catFluRateScale`), so it must not be scaled a second time.
2. **Rates written per tick.** Energy use (0.05 a tick, so 30 a day would
   become 60), wound healing, abscesses, background illness, mouse births,
   hawks and owls taking mice, passers-by in Old city, the fading of rank,
   friendship and fear.
3. **Checks made every so many ticks.** About 45 places, such as
   passing on FeLV (every 20 ticks) or making friends (every 60). Twice the
   ticks means twice the checks a day.
4. **Clock times written as tick numbers.** Street dogs come and go at tick
   450, three quarters of the way through the day and after dark. At 1,200
   ticks that would be in the middle of the daylight. Neighbors are checked
   every 300 ticks, twice a day now and four times a day then.
5. **How long an action takes.** Self-grooming lasts 30 to 70 ticks, which
   is 1.2 to 2.8 hours. A caretaker waits 30 to 90 ticks at each bowl, 1.2
   to 3.6 hours.
6. **Movement.** Speeds in px per tick, chases, pounces, steering.

Groups 2 to 5 have to be found and sorted by hand. Missing one would not
crash anything; it would quietly double a rate. That is the main risk.

## Decisions

### 1. Should days be longer at all?

- **A. Yes.**
- B. No. Keep 600 and fix odd behaviors one at a time, as with the adopters.
  Much cheaper, and enough if people are the only thing that looks wrong. But
  a fixed visit has to stay short in ticks: 2 hours is 50 ticks, which shows
  for less than a second at 1x.

Recommendation: **A**, but only if the look of the day matters to you beyond
the adopters. If it doesn't, B is the better deal.

### 2. How long?

| Ticks per day | One tick | Day at 1x | Caretaker crosses a patch in | Ticks per year |
|---|---|---|---|---|
| 600 (now) | 2.4 min | 10 s | 17 h | 24,000 |
| **A. 1,200** | 1.2 min | 20 s | 8 h | 48,000 |
| B. 1,800 | 48 s | 30 s | 5.6 h | 72,000 |
| C. 2,400 | 36 s | 40 s | 4.2 h | 96,000 |

Recommendation: **A**. After step 1 the length is a single number, so going
further later would need only the switch and the retuning.

**Run time:** the 32-map test takes about 12 minutes now (86 seconds a map
with 4 at once, timed on 2026-12-21). Twice the ticks should make that at most about 23. The
probe ran only 1.25 times as long, but its cats were fewer and slept more,
so a tuned version will probably land between the two.

### 3. How long is a year?

- **A. Keep 40 days.** Results per day and per year stay comparable with the
  old ones. Costs the extra run time.
- B. Halve it to 20 days of 1,200 ticks. No extra run time, but half as many
  feedings, nights, trapping days and storms each year, and every rate given
  per day would need a second look.

Recommendation: **A**.

### 4. What should stay the same per day, and what per tick?

- **A. Sort by kind.** Rates, checks and clock times (groups 2 to 4) keep
  their value per day. Movement, chases and pounces (group 6) keep their
  value per tick, so animals look the same on screen. Actions (group 5) keep
  their ticks, so grooming takes half as many hours as now, which is nearer
  to real.
- B. Keep everything per day, by halving walking speed too. Results would
  barely move, but neither would the problem: crossing a patch would still
  take 17 hours.

Recommendation: **A**.

### 5. What to retune to

With A above, cats walk farther each day and so meet more mice, rivals, cars
and sick cats.

- **A. Sourced numbers go back to their sources; the rest go back to today's
  value per day.** Sourced ones include mammals killed (139 to 329 per cat
  per year, Loss et al. 2013), pounces that succeed (32%, McGregor 2015),
  litters (1.4 per queen per year, Nutter 2004) and sleep (8.9 to 12.2 hours
  a day, Guitterres-Rivas 1980). Fights and contests at food have no source.
- B. Accept whatever comes out.

Recommendation: **A**. If a choice is left between slightly more and slightly
fewer cats, take more.

### 6. Caretakers' rounds

- A. Leave them at about 6 hours, as the longer day gives.
- **B. Aim for about 2 to 3 hours**, with a faster walk and shorter waits.
  Caretakers hand out treats and build trust while they wait, so those rates
  would have to rise to keep each day's total the same.

Recommendation: **B**, as its own change after the switch, so that its effect
can be told apart. The 2 to 3 hours is a guess at what looks right.

### 7. Speed on the page

- **A. Keep 60 ticks a second at 1x.** Animals move as they do now, and a day
  lasts 20 seconds. Skipping 10 days takes up to twice as long.
- B. Double it, so that a day still lasts 10 seconds. Animals would move
  twice as fast, and visits would be as short on screen as before.

Recommendation: **A**.

## Order of work, and how each step is checked

1. **Finish first:** the split of `step()` and the adopter fix, since both
   edit the same file.
2. **Make every number follow the day, still at 600 ticks.** A few pull
   requests, one area at a time. A rate becomes, for example,
   `0.012 * TICK_SCALE`, where `TICK_SCALE = 600 / DAY` is exactly 1 today,
   with its value per day in a comment. The 33 golden traces must match, so
   this step cannot change results.
3. **Look for missed numbers.** On a branch, run at 600 and 1,200 with
   movement halved and actions twice as long (option B of decision 4). Daily results
   should then come out about the same. Any measure that doubles or halves
   points to a number that was missed.
4. **Switch to 1,200 and retune, in one pull request**, so that `main` never
   holds an untuned version. Run the 32-map Default test and the 32-map
   prey-only test before and after, paired by map, plus smoke, fuzz and new
   traces.
5. **Caretakers' rounds** (decision 6).

Each long run would be announced first. The live site stays on its current
version until Cho says otherwise. (2026-12-22: Cho has since asked for the
live site to follow `main` by itself, so it shows the 1,200-tick day.)

**Watch out for:** `adT` counts adult time in ticks, so the handoff's
"deaths / `adT` x 24000" becomes x 48000. Saved batch results from before the
switch can be compared per day or per year, but not per tick. A given seed
will give a different story.

## What came of it

**2026-12-22, Cho's answers.** Cho accepted every recommendation: 1,200 ticks
a day, a 40-day year, numbers sorted by kind, retuning to sources or to
today's value per day, caretakers' rounds of 2 to 3 hours as a later change,
and 60 ticks a second at 1x.

**2026-12-22, step 2, first part (PR 76).** Every file in `src/sim/` except
`step.js` now follows `DAY`, with matching traces at 600 ticks. One change to
the text above: cat flu is no longer a special case. Its own scale now
follows only the season length, and `TICK_SCALE` handles the day.

**2026-12-22, steps 2 and 3 done.** `step.js` follows `DAY` too, with
matching traces at 600 ticks. The search for missed numbers compared 600
ticks with 1,200 ticks at half speed and double-length actions on 32 maps for
a year: cats +0.4 ± 1.0 of 46, mice caught per day -0.6 ± 0.9 of 20. It found
no clock number left behind. Reading the code did find one that part 1 missed,
the caretakers' food, so the "Only `DAY` = 1,200" column above also had twice
the caretaker food. Details: `notes/NOTES.md`, "part 2", and
`results/longer-days-check-2026-12-22/`.

**2026-12-22, step 4, the switch.** A day is 1,200 ticks. On the 32-map
Default test cats average 62.5 against 57.7 (+4.8 ± 2.2), and 20.7 against
18.5 (+2.2 ± 0.9) on prey alone. Retuning needed five changes: walking costs
more energy, fed cats hunt less, night animals stay half the night, traps
tempt less often per choice, and toms' fights and grooming were scaled back.
One-year tests were too short to tune with: without the walking cost the
colony looked fine after a year and averaged 82 cats over six. Details:
`notes/NOTES.md`, "a day is 1,200 ticks".

**2026-12-22, step 5, caretakers' rounds.** A round takes 3.1 hours on
average, was 7.7. Checks while waiting come about 3 times as often, which
kept the day's treats and trust without raising the trust rates. The number
of cats did not clearly change (+1.3 ± 2.5 on the 32-map Default test).
Details: `notes/2026-12-22-shorter-caretaker-rounds.md`.

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review. The
day table, the run times, and the saved comparisons came out the same. It did not question the
choice of 1,200 ticks. The text above is left as it was written, so read it with these corrections.
Scripts: `results/design-note-reviews-2026-12-30/longer-days/`.

1. **Shorter rounds left fewer kittens tame, which was not noticed then.** A kitten counts one contact per
   10 ticks with a person near. Step 5 cut a caretaker's wait at a bowl from 30 to 90 ticks to 10 to
   30, and sped up the checks for treats and trust but not this one. Kittens that grew up tamer went
   from 31.2 to 24.4 per 100 born (-6.8 ± 1.8, 32 maps). Before the longer day it was 27.5. The
   cause is read from the code; no fix was tried. Average tameness did not clearly change (-0.006 ±
   0.021). This is a problem in the sim, for Cho to decide.
   What came of it (2026-12-30): a caretaker near a kitten now counts 3 times. A test with the slow rounds put
   back confirmed the cause; most of the lost contact was from walking faster, not from the shorter wait. Kittens that
   grew up tamer went from 29.5 to 39.5 per 100 born (+10.0 ± 1.7, 32 maps). See
   `notes/2026-12-30-kittens-grow-up-tame.md`.
2. **The search for missed clock numbers could not find this kind of miss.** It doubled every plain
   "every N ticks" check, so a daily check that was never converted looked the same as a converted
   one. Some were missed and fixed later (`notes/NOTES.md`, "a day is 1,200 ticks").
3. **Side effects that are not in this note.** At the switch, litters per breeding queen fell from
   1.36 to 1.27 (-0.09 ± 0.02), and vet trips from 5.0 to 3.2 a year per map. Exploring trips rose
   from 79 to 761 a year per map (+682 ± 61), and the cause is unknown.
   What came of it (2026-12-31): the main cause is the rule that fed cats hunt less, added in the same
   change, not a missed clock number. Trips now also run on until they are over. See
   `notes/2026-12-31-exploring-trips-finish.md`.
4. **The sleep target is not a range.** 12.2 hours is all sleep and 8.9 is sleep without drowsiness,
   for the same cats (`docs/SOURCES.md`). The sim went from 9.6 to 11.5 hours, so it moved from near
   one to near the other.
5. **The round takes 3.1 hours,** a little over the target of 2 to 3.

**Not verified:** Nutter 2004 and Guitterres-Rivas 1980.
