# The pace of cats' needs

Status: Cho chose "quicker trips, rest in between" on 2026-12-31. Built the same day.
Written with AI help and under review.

## In short

Cho noticed, while playing Clowder City (a game built on this simulator), that by the time a cat has met one need
another has already run low, and on in cycles. Measurement agrees. In 90% of cases a cat that had eaten, drunk, or
slept set off for its next need, 60 px away or more, within 2 hours of the simulated day. The needs themselves
mostly do not drain fast. The cats lose the day to walking, and they set off for food long before they are hungry.

This note gives cats two new habits. They go to food, water, and bed at 1.6 times their walking speed, and a healthy
grown cat that is not hungry rests instead of looking for food. In trial games this raised the part of the day adults
spend resting from 57% to 65%, more than draining the needs 40% slower did (60%). Real feral cats with plenty of food
rested 78.5% (Izawa 1983), so the simulator's cats are still busier. In the simulator's own 32-map test the number of
cats did not clearly change.

## Terms

- **Need**: food (energy), water, or sleep.
- **Energy**: a cat's fuel, 0 to 100. A cat is **full** at 88 (72 around midday).
- **Step**: one tick of the simulation. A day has 1,200, so one is 1.2 minutes.
- **px**: the map's unit of length. A patch is 1000 x 650 px. It has no stated scale in meters.
- **Trip**: what a cat does from setting off for a need until it meets it or turns to something else. Only trips to
  something 60 px away or more are counted.
- **Resting**: asleep, grooming, or awake and staying in one place.
- **±**: one standard error over streets or maps. Differences are paired by street or map.

## What was measured

The first measurements were made with Clowder City's `tools/play-check.mjs`: 24 streets (Suburban edge, seeds 1101 to
1124), one game year of 56 days each, with two staff. The simulator was commit bcfc1ec with three changes that were
then being made: drinking in passing, cats stuck at the water's edge, and cats crossing roads straight. Adults with a
nest are left out. The data are in `results/pace-of-needs-2026-12-31/`.

**How fast each need drains**, from the code:

| Need | From full to empty |
|---|---|
| Sleep | 8 hours awake; it fills again in 10.8 hours asleep |
| Water | about 2.7 days for a cat that sits still in mild weather |
| Energy | 3.3 days at rest, 1.4 days if it never stopped walking |

So only sleep empties within a day.

**Where the day goes.** Adults rested 57% of the day, 46% of it asleep. They were moving 37% of it: 12% of the day was
walking to bowls and 10% walking to bed. A trip to food that ended in a meal took 1.6 hours (median). Of all trips to
food, 44% ended in a meal and 26% were dropped for another need. A cat set off for food whenever its energy was under
88, and 26% of the times it set off for food its energy was over 60.

**What real cats do.** Izawa (1983, *J Mammal Soc Japan* 9:219-228) followed seven feral cats on Ainoshima, an island
where they live on fishery waste. They rested 18 hours 51 minutes a day (± 44 minutes, 95% confidence), or 78.5%.
Resting there means sleeping, lying, sitting, and grooming. Six of them rested two hours or more in one place, moved
for less than 30 minutes, and rested again; the seventh was a male in rut. In a study of 42 cats in Illinois, unowned cats were highly active, such as
running or stalking, 14% of the time (Horn et al. 2011, from the university's news release).

**Limits:** the island cats had plenty of food close by. Cats that hunt for a living may rest less.

## Decisions

### 1. What to change

Averages over the 24 streets, with the change from "now":

| | Now | A. Needs drain 40% slower | B. Energy, water, and sleep drain 30% slower, food as filling as now | C. Rest only | **D. Quicker trips and rest** |
|---|---|---|---|---|---|
| Resting, share of the day | 56.8% | +3.3 ± 0.4 points | +3.6 ± 0.4 | +4.7 ± 0.4 | **+8.0 ± 0.3** |
| Moving, share of the day | 37.3% | -3.3 ± 0.4 points | -4.7 ± 0.4 | -4.1 ± 0.4 | **-7.8 ± 0.4** |
| Cats, average over the year | 61.4 | +0.7 ± 1.7 | +6.0 ± 1.0 | +0.8 ± 1.4 | **-0.4 ± 1.5** |
| Starved in the year | 6.3 | -3.8 ± 1.3 | -4.3 ± 1.1 | -1.3 ± 1.4 | **-3.4 ± 1.1** |
| Kittens born | 91.7 | -3.4 ± 2.6 | +8.0 ± 2.5 | -3.3 ± 2.9 | **-8.3 ± 3.4** |

These rows measure the cycle itself more directly. They were added after Cho had chosen, because the review pointed out
that the table left them out:

| | Now | A | B | C | **D** |
|---|---|---|---|---|---|
| Set off for the next need within 2 hours | 90.3% | -3.9 ± 0.2 points | -5.7 ± 0.2 | -2.1 ± 0.2 | **-3.3 ± 0.3** |
| Trips of 60 px or more, a day | 2.91 | -0.65 ± 0.02 | -0.76 ± 0.03 | -0.29 ± 0.03 | **-0.23 ± 0.03** |
| Time awake spent on needs | 65.3% | -5.2 ± 0.5 points | -7.4 ± 0.5 | -5.9 ± 0.5 | **-12.4 ± 0.5** |

In A, food also fills a cat 40% less, so that cats eat as much as now. Two more options were tried on 4 streets
only: a day of 1,800 steps, which gave +1.6 ± 0.7 points of rest, and quicker trips without the resting, which gave
+2.2 ± 0.5.

Recommendation: **D**. It gives cats the most rest and takes the least of their waking time, and the number of cats stays
about the same. B makes fewer trips and leaves longer gaps between needs, so it does more for the cycle itself. It does
this by making food go further, and the colony grew by 6 cats of 61. B together with D was not tried, and it is the next
thing to try if the cycle still bothers Cho. **Cho chose D on 2026-12-31.**

### 2. When does a cat look for food?

- **A. A healthy grown cat looks for food once its energy is under 60, and then eats until it is full.** Thin,
  young, pregnant, and nursing cats look for food as before.
- B. Lower, such as 40. Cats would rest more, but a bowl is often out of reach or empty, and a cat that starts at 40 has less to fall back on.

Recommendation: **A**. The 60 is a guess, and 40 was not tried.

**Changed while building (2026-12-31): a cat that is not hungry still eats at a bowl or scraps within 80 px.** The
first version passed by every bowl. On the 32-map Default test it left more food to spoil, and the old city had
10.4 ± 2.6 fewer cats, from 144 (8 maps, 6 years; over all 32 maps it was -5.7 ± 2.9, from 101). With the 80 px rule
the old city's difference was -3.1 ± 4.4. Raising the 60 to 75 instead gave -7.5 ± 2.9. Eight maps cannot tell these
apart, so the choice rests on the reason: a cat beside food eats some. The 80 is a guess.

### 3. How fast is a trip?

- **A. 1.6 times walking speed until 40 px from the goal.** Cats walk at about 0.6 m/s (Verdugo et al. 2013) and change
  from a walk to a trot at about 1 m/s (Bishop et al. 2008, *PLOS ONE* 3(11):e3808), which is 1.6 times as fast.
- B. A real trot. One engineering paper gives 2.12 m/s, over 3 times walking speed (secondhand). It would look hurried and change more at once.

Recommendation: **A**. No source was found for how fast free-roaming cats go on their way to food or bed. Moving
costs energy by the distance, as before, so a quicker trip costs as much as a slow one. Birds and rabbits notice a cat on
a trip from farther off, because they go by its speed. Dogs do not take it for a cat that is running away.

## How it works

- `startMove` in `src/sim/step.js` sets `c.pace` to 1.6 (`TRIP_PACE`) on the way to a bowl, water, a bed, or
  a caretaker's breakfast, and to 1 otherwise and within 40 px of the goal. Hunting, wandering, fleeing, and courting
  are as before.
- `choose` in `src/sim/decisions.js` skips old hunting spots, and bowls 80 px away or more (`EATS_WITHIN`), for a
  healthy grown cat that has had 60 energy or more (`HUNGRY_AT`) for 200 steps. If nothing else is worth doing, the cat rests: where it is if it is under
  cover, else at the nearest free perch, tree, or shed within 120 px, else where it is.
- Two older habits still take a cat with 60 energy or more to food farther off: a tame cat meets its caretaker at
  breakfast, and a cat at 90 or more sometimes tops up at a bowl within 150 px.
- A resting cat still notices traps, and prey when it is in the mood to hunt for fun. It gets up when it is hungry, thirsty, tired, too hot, or rained on.

## What came of it

What came of it (2026-12-31): D is built, with the 80 px rule. While it was being built, `main` gained cats that drink in
passing, cats that stay out of the rain, and cats that cross roads straight. Against `main` with all of these (051aba1):

| Measure | Before | After | Difference |
|---|---|---|---|
| Resting, simulator, 16 maps of 40 days | 62.5% | 68.1% | +5.5 ± 0.5 points |
| Resting, Clowder City, 24 streets | 59.1% | 65.4% | +6.3 ± 0.4 points |
| Set off for the next need within 2 hours, Clowder City | 89.1% | 86.2% | -2.9 ± 0.3 points |
| Cats, average, 32-map Default test | 103.6 | 102.0 | -1.7 ± 3.4 |
| Adults starved per 100 adult-years, 32-map Default test | 5.7 | 6.6 | +0.9 ± 0.7 |

Cats rest more and walk less, but most still set off for the next need soon after meeting one. The number of cats and
starving did not clearly change; the fall in starving seen in the trial did not repeat. The full
results are in `notes/2026-12-31-quicker-trips-and-rest.md`.

## What a review found

One review by a fresh agent that saw only this note, its sources, the code, and the data. This is Claude checking Claude, so
it can share blind spots with the author. All of its points were accepted:

- **Dogs took a quicker walk for running away.** They chased cats 155 times instead of 44 on 3 maps of 40 days. Fixed; the results
  above are from after the fix.
- **The table under decision 1 left out measures on which B did better than D.** Added, and the recommendation corrected.
- **B's best form was not tried.** Now said.
- **Cats that are not hungry still go to breakfast and top up.** Now said here and in the note, and breakfast in the help.
- **A cat on a trip paid too much energy while crossing a road or fleeing.** Fixed.
- **Izawa's six cats with the same pattern were given as two, and the results' README was out of date.** Corrected.
