# Animals no longer go back and forth on the spot

Reported by Cho from Clowder City, which runs a copy of this simulator: cats, rabbits, and mice often
"kind of jitter in place for a bit". Made with AI help and under review.

**Why it happened.** Four separate faults, all in how animals choose their next step:

1. **A scare was forgotten at once.** A mouse, rabbit, or cat ran only while the danger was within range.
   One tick later it was out of range and turned back to where it had been going, often toward the danger,
   and one or two ticks later it ran again.
2. **A rabbit chose its way out every tick.** Within 6 px of home it ran straight away from the danger, and
   one step later, farther than that from home, it ran home again.
3. **Walking around water.** An animal or person whose next step was wet turned aside until the step was
   dry. After that step the way toward the goal was often dry for one step, back to where it had been.
4. **Scrap piles that had run low.** Raccoons, opossums, and skunks only go to food with 3 or more left. A
   pile refills a little every tick, so it crossed 3 again and again, and they turned to it and away.

**What changed.**

1. After running from something, a cat, mouse, or rabbit stands still for 15 ticks (`PAUSE`; 0.75 s on
   screen at 20 ticks a second) unless it is on a road. It runs at once if the danger comes back in range.
   Rats already stayed wary for 30 ticks and were left alone.
2. A rabbit decides once per scare whether to run home, and runs on if it is found at home.
3. Anyone going around water now follows the shore, starting each step from the last heading, and leaves it
   when the way ahead is dry and the goal is nearer than where they met the water. The edge of the map
   counts as water there. `moveAround` in `src/sim/movement.js` describes it.
4. A raider leaves a pile that ran low alone until it holds 10.

**Source.** That animals wait after a flight before they go on is known: in California ground squirrels, how
early an animal fled and how long it took to resume its activity were consistent within individuals and went
together ("Behavioural correlations across multiple stages of the antipredator response: do animals that
escape sooner hide longer?", 2022, Animal Behaviour 185:175; abstract read, not the paper). No source was
found for how long cats, mice, or cottontails wait. The 15 ticks and the 10 are guesses, chosen for how they
look.

**Result: going back and forth.** Share of an animal's time on the map in which, over the last 20 ticks, it
turned by more than 90 degrees at least 4 times and stayed within a square of 15 px (`tools/dithering.mjs`,
new). Four landscapes, seed 1001, 4 days each, before and after:

| Animal | Before | After |
|---|---|---|
| Cat | 0.72% | 0.06% |
| Mouse | 3.38% | 0.21% |
| Rabbit | 5.40% | 0.09% |
| Raccoon | 2.48% | 0.00% |
| Fox | 2.66% | 0.30% |
| Rat | 0.00% | 0.11% |

Opossums, skunks, coyotes, dogs, and birds were at 0.03% or less both times on these maps, though on others
some went back and forth more. There is one run of each version, so small differences, such as the rats', may be chance.

**Result: the colony.** The 32-map Default test (4 landscapes x seeds 1001 to 1008, 6 years of 40 days),
paired by map, mean ± standard error. Kills and starvation are totals per map over the 6 years, from the
batch's counters.

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 95.4 | 95.0 | -0.4 ± 3.5 |
| Cats at the end | 98.2 | 108 | +9.8 ± 7.2 |
| Kittens born | 541 | 521 | -19 ± 23 |
| Kittens surviving to adulthood | 36.1% | 36.8% | +0.7 ± 0.8 points |
| Cats and kittens that starved | 60.1 | 55.9 | -4.2 ± 4.6 |
| Mice caught by cats | 7393 | 7012 | -381 ± 441 |
| Rabbits caught by cats | 71.6 | 66.8 | -4.8 ± 3.4 |
| Food eaten by bowl raiders | 11019 | 9627 | -1393 ± 587 |
| Times someone stuck was lifted out | 185 | 98 | -87 ± 27 |
| Runs to a tree or shed from a coyote or dog | 4324 | 3033 | -1292 ± 586 |
| Cats taken to the vet by hand | 5.9 | 7.9 | +1.9 ± 0.9 |

**What it means.** The jitter is nearly gone and the number of cats, births, starvation, and hunting did not
change measurably. Raiders eat about 13% less, probably because they leave low piles alone; this was not
tested apart. Fewer walkers get stuck. Runs to a refuge fall probably because one scare
used to be counted several times.

**What limits it.** A change of up to about 7 cats on average either way is not ruled out. About 40 measures
were compared, so about two would pass 2 standard errors by chance; the vet trips (2.1) may be one.

**Checks.** A behavior change, so new traces were recorded (33 cases). The fuzz test reports `stalled` 6
times (4 for the version before), the known kind, and nothing else. The smoke test's dashboard check needs a
map on which a caretaker picks up a cat within 20 days; on its map, seed 3005, that no longer happened, so
it now uses seed 3007. Pickups in the 32 maps did not fall. With that, it reports no errors.

**After merging #157** (more handling of kittens): the traces were recorded again and match. On the
merged version seed 3005 has pickups again and seed 3007 has none, so the smoke test is back on seed 3005
and reports no errors. The fuzz test reports `stalled` 6 times and nothing else. The 32 maps were not
run again on the merged version.
