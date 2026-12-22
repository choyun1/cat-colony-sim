# Fixes for twelve smaller simulation bugs

These come from the bug hunt of 2026-12-22, whose top item, pregnancy, has
its own note. No rate was changed on purpose except where an item says so.
Shares marked "bug hunt" are from 16 maps x 2 years.

**What was wrong, and what it does now**

1. **Pounces from far away.** A cat pounced when it was within 7 px of where
   it was heading, which is not always the prey: a cat that was fleeing or
   waiting could catch a mouse far away. 1.8% of kills came this way (bug
   hunt). The pounce now also needs the prey within 7 px.
2. **TNR off still trapped cats.** After a neighbor's complaint the
   caretaker set traps for neutering even with the TNR program off. Those
   requests now lapse while it is off.
3. **A kitten alone at a low bowl got nothing.** The first 8 units of food
   were set aside for grown cats even if none were there. They are now set
   aside only when a grown cat is eating.
4. **A mouse did not count as a meal.** The limit was 5 energy and a mouse
   is worth 4 (it was 10 until PR 36). The limit is now 3.5. A meal
   makes a cat wash itself afterward and is drawn on the "Eating and
   hunting" overlay. A kitten's share at a bowl (4) now counts too.
5. **Neighbors were not bothered at night.** Their two checks a day fell at
   the start and the middle of the day, nearly always in daylight, so
   yowling queens and night raiders hardly counted. The checks are now at
   0.3 and 0.8 of the day, one in daylight and one at night. Caretakers who
   clean up bury bodies at the daylight check only, so that chance went from
   30% twice a day to 50% once, which comes to the same.
6. **Dogs never guarded food.** The rule was in a branch that a resting dog
   never reached. A dog resting at a scrap pile now chases cats that come
   within 40 px, with the chance that was already written there.
7. **Waiting on a perch for scraps** ended at once, because the check knew
   only bowls. It now knows scrap piles too.
8. **Bowls taken in at dusk by nobody.** A caretaker who takes the bowls in
   because of raiders did so even when away or gone for good. Now only when
   there.
9. **Fathers.** If the toms a queen mated with had died or left, an unseen
   tom from outside became the father (27 of 2,171 kittens, bug hunt). Now
   her own mates father the kittens in any case.
10. **Fat cats caught cat flu less.** The factor for thin cats also ran the
    other way for fat ones. It now counts thinness only.
11. **Raiders and coyotes went down in number after bad weather.** Nights
    when rain or winter kept them in counted as nights without food. Now
    only nights out count.
12. **Loose dogs** in suburbs and industrial lots came about 0.2 times a day,
    not the 0.3 the comment gives, because the roll was made only in
    daylight. The chance now makes up for that.

Also: cat flu that starts by itself now scales with the season length (no
change at the default 10 days); the life stories of Noki & Meko have texts
for death by thirst and by a rat; and a mother who brings a rat or a rabbit
is no longer said to bring a mouse.

**Left as it is.** A coyote's distance limits for cats are on a distance
multiplied by 1.5, so "50 px" is 33 px on the ground. Making the limits
longer would kill more cats, and coyote deaths fit the sources as they are,
so I corrected the comment and not the behavior. Adopters can still take
Noki or Meko.

**Direct counts** (4 landscapes x 1 year, one seed, TNR off; before, then
after):

| What | Before | After |
|---|---|---|
| Kills with the prey 7 px or more away | 42 of 4,271 | 0 of 3,619 |
| Kitten turns at a bowl that gave nothing | 537 of 4,669 | 211 of 5,072 |
| Checks where a neighbor heard a queen in heat at night | 12 | 40 |
| Chases started by a dog guarding food | 0 of 120 | 11 of 189 |

The kitten turns that still give nothing are bowls with too little left for
every kitten, or with a grown cat eating too. In a separate check, 3
requests for traps after a complaint led to 3 traps with TNR off before, and
to none after; with TNR on still 3.

**32-map Default test, 6 years** (after minus before, paired by map, mean ±
standard error): no measure moved by 2 standard errors or more. Cats on
average 70.5 to 67.1 (-3.4 ± 2.0), at the end 68.6 to 65.9 (-2.7 ± 4.2),
kittens reaching adulthood 25.8% to 27.0% (+1.3 ± 1.0 points), litters per
breeding queen per year 1.47 to 1.45. The average may have dropped a little,
but this test cannot tell that from chance. The 12 changes were tested
together, so it says nothing about each alone.

**Checks.** The golden traces are re-recorded, because behavior changed.
Smoke test: `errors []`. Fuzz test (16 runs x 20 days): only the known
`stalled` kind, 16 flags. Types, format and build checks pass.

Files: `results/simulation-bug-fixes-2026-12-22/`.
