# Caretakers who feed by colony size

Status: accepted and built (2026-12-24); see "What came of it". Written with
AI help and under review.

## In short

A caretaker puts out the same amount of food however many cats there are. In
the sim, colonies of 30 to 44 cats got 38 energy per cat a day, and colonies
of 110 or more got 14. A cat needs about 30 a day at rest.

Real feeders put out more in total when they feed more cats, but less per
cat. In a survey of 222 feeders in Israel, those with 3 cats on average gave
62 g of dry food per cat a day, and those with 55 cats gave 38 g (Gunther
2016).

Proposal: the day's food follows the number of cats the caretaker has seen
lately, along the survey's curve. At 60 cats seen, the amount is the same as
today. The total stops rising at 1.5 times today's amount, at about 98 cats.

**What to expect (reasoned, not tested):** bigger colonies in Old city, less
summer hunger, and little change in small colonies.

## Terms

- **Energy**: a cat stores 0 to 100. A resting adult uses about 30 a day, and
  more when it moves.
- **Normal fill**: what a caretaker of average generosity puts out in a day,
  2,520 energy per patch at the default settings (7 x Food 1 x Share 0.6 x 600).
- **Generosity** (`gen`): each caretaker's own factor, 0.7 to 1.3, times 1.2
  on farms and in suburbs.
- **Patch**: one map tile, with one caretaker and 2 bowls in use.

## How feeding works today

- Once a day, on 75% to 100% of days by caretaker (fewer in rain), the
  caretaker splits a normal fill x generosity over the 2 bowls. In fall it is
  x1.15 and in winter x1.4.
- A bowl holds at most 1,500 (more in fall and winter). Food that would not
  fit is not put out.
- In fall and winter, a caretaker who finds a bowl under 250 late in the day
  adds 45% of a normal fill to it.
- A stand-in puts out 85% of a normal fill, and a neighbor feeding for an
  empty house 60%.

Nothing in this looks at the number of cats.

## What was measured

16 maps x 3 years at the default settings
(`results/caretaker-food-today-2026-12-23/`). Amounts are energy per day.

| Cats on the map | Food put out | Per cat | Eaten by cats, per cat | Bowls empty, share of the time |
|---|---|---|---|---|
| 30 to 44 | 1,426 | 38 | 32 | 9% |
| 45 to 59 | 1,792 | 34 | 31 | 12% |
| 60 to 79 | 1,936 | 28 | 27 | 16% |
| 80 to 109 | 2,082 | 24 | 23 | 19% |
| 110 or more | 1,901 | 14 | 13 | 14% |

- **The total barely follows the cats.** From the smallest group to the
  largest there are 3.7 times as many cats and 1.3 times as much food. The
  rise at the low end comes from bowls that are still partly full, so less
  fits.
- **Summer is the lean season.** Kittens push up the numbers, but the
  seasonal extra only comes in fall and winter. In Suburban edge, cats ate 22
  each from the bowls in summer and 41 in winter, and the bowls were empty
  26% of the time in summer and 7% in winter.
- **Cats eat nearly all of it.** Raccoons and other raiders took at most 65 a
  day, rats 14 and rain 78, on average by landscape.
- **Old city lives partly on other food:** scraps, passers-by and prey.

The largest group is almost all Old city, so size and landscape are mixed up
in the last row.

The illness check of 2026-12-22 pointed the same way. Without illness deaths,
starvation rose by 7.4 deaths per 100 adult-years, and more adults left.

## What the sources say

| Question | Finding | Source, and what was read |
|---|---|---|
| How does food per cat change with the number fed? | Dry food per cat per day: 62 g (3.3 cats fed on average), 55 g (8.4), 50 g (15), 38 g (54.9). The trend is weak (p = 0.07), with a wide spread (SD 24 to 60 g). Leftovers per cat also fell | Gunther et al. 2016, *Front Vet Sci* 3:21, [PMC4779851](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4779851/); Table 1 and text |
| How much does a cat need? | About 52 to 70 g of dry food a day | same paper, citing earlier intake studies |
| How often do they feed? | 90% daily | same paper |
| How do caretakers judge the amount? | Advice: a bit more if it is gone in 15 minutes, less if some is left after 30 | Alley Cat Allies colony care guide; only a search summary read |

**Not found:** a study that followed the same caretaker as a colony grew. The
survey compares different feeders.

## Arithmetic

- **The curve.** Total dry food per feeder was 62 x 3.3 = 205 g for the
  smallest group and 38 x 54.9 = 2,086 g for the largest: about 10 times the
  food for 16.6 times the cats. That is total food rising as cats to the power
  0.83, since 16.6^0.83 is about 10. (Multiplying the averages is my
  estimate; the paper does not give totals.) Twice the cats get 1.78 times the food.
- **Grams.** If 30 energy is about 61 g (the middle of 52 to 70), 1 energy is
  about 2 g. A normal fill is then about 5 kg a day, or 84 g per cat for 60
  cats. **So the sim's caretakers are already more generous than the survey's
  feeders.** I would keep that: matching the survey's grams would cut food at
  60 cats by more than half and shrink colonies, against the rule of slightly
  more cats.

What the proposal gives on a day the caretaker comes, at average generosity,
before the season and the bowl limit:

| Cats seen | Today | Per cat | Proposed | Per cat |
|---|---|---|---|---|
| 15 | 2,520 | 168 | 797 | 53 |
| 30 | 2,520 | 84 | 1,418 | 47 |
| 60 | 2,520 | 42 | 2,520 | 42 |
| 98 | 2,520 | 26 | 3,780 | 39 |
| 140 | 2,520 | 18 | 3,780 | 27 |

Cats seen are fewer than cats present, because shy ones hide. How many fewer
has not been measured. If caretakers typically see 45 of 60 cats, the "same as
today" point should be 45 seen, or every colony would get less food than
planned. Measuring this is the first step of the build, and the point is then
set so that a colony of 60 present gets today's amount.

## Decisions

### 1. What the amount follows

- **A. The number of cats the caretaker has seen**, over the last week of
  rounds, within the 250 px the sim already uses for noticing cats. Shy cats
  that stay hidden are not counted, as in life. Uses the survey's curve.
- B. How much was left in the bowls: a bit more the next day if they were
  empty, a bit less if a lot was left. This is the usual advice, but no
  source gives the size of the step, and food that reacts late could make
  booms and busts worse.
- C. Nothing, as today.

Recommendation: **A**. It is the one with numbers behind it.

### 2. Small colonies

- **A. Less food for fewer cats**, along the same curve. A colony of 30 would
  get 47 per cat on a feeding day, or about 38 averaged over skipped days,
  against the 32 per cat that colonies of 30 to 44 eat now.
- B. Never less than today. Only colonies over 60 change.

Recommendation: **A**, because that is what the survey shows. If the test
shows small colonies shrinking, switch to B.

### 3. The limit

A caretaker's money and time run out. Without a limit, food would never hold a
colony back.

- **A. 1.5 times a normal fill**, reached at about 98 cats: about 7.6 kg a
  day.
- B. 2 times, reached at about 138 cats: about 10 kg a day.
- C. No limit.

Recommendation: **A**. The number is a guess. The survey's largest group
averaged 2.1 kg a day, so even 1.5 is a very committed caretaker.

### 4. Room in the bowls

Two bowls of 1,500 hold 3,000, so the extra would often not fit.

- **A. Let each bowl hold more when the caretaker puts out more**, in the same
  proportion (up to 2,250).
- B. Add a third or fourth bowl in big colonies. The survey's largest feeders
  used 3.8 places on average, so this is realistic, and it would also mean
  less crowding at food. But it changes maps, contests and raiders too.

Recommendation: **A** now. B could be its own change later.

### 5. The other ways bowls get filled

The evening extra, food left out before a trip, stand-ins and neighbors all
use the normal fill.

- **A. All of them follow the same amount.**
- B. Only the caretaker's own rounds.

Recommendation: **A**. A friend is told how much to put out.

## How it would be tested

1. Build it on a copy and run the 32-map Default test (about 12 minutes),
   paired with the current version. Compare cats, starvation, leaving, the
   highest and lowest counts (booms and busts) and litters.
2. If Old city grows a lot, run the limit at 1.25 as well.
3. Report to Cho, and only then put it in the sim.

This comes before the big 100-map run, because it changes the numbers.

## What came of it

**2026-12-23, Cho's answer: test the recommended version** (option A
everywhere), on a copy. Two details were settled while building it:

- Caretakers see about 54 cats in a week when 60 are there (16 maps x 2
  years), so 54 cats seen gives today's amount.
- "The last week" counts the last 7 rounds, not 7 days. With days, skipped
  rounds in rain looked like missing cats, and food once fell to 16%.

**2026-12-24, built** after the test, with Cho's go. The colonies barely
change: cats on average +1.8 ± 2.3 (32 maps x 6 years). The bigger colonies
in Old city and less summer hunger expected above did not show clearly in
the counts. See `notes/2026-12-24-feeding-by-colony-size.md`.

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review. The
arithmetic and the measured tables came out the same. The text above is left as it was written, so
read it with these corrections. Scripts: `results/design-note-reviews-2026-12-30/caretaker-food/`.

1. **The survey's large feeders fed several places, not one colony.** Those with 55 cats used 3.8
   places on average, a mean of 413 m from home (Gunther 2016, Table 1). As a group they fed 1,869
   cats at 128 places, about 15 per place. The sim uses the curve for one colony of 30 to 98 cats,
   which goes beyond the survey. This also weakens the "3.8 places" argument for more bowls in one
   colony.
2. **The rule feeds less in summer, the season it was meant to help.** Shy and nesting cats are seen
   less then: with 75 cats present, caretakers saw 57 a week in summer and 71 in winter. By the
   formula that is 1.05 against 1.25 times a normal fill, about 16% less, before the winter extra.
   Whether to change this is for Cho to decide.
3. **"The colonies barely change" holds only for the default settings.** On 6 Old city maps without
   neutering, a later test gave 158 cats with this rule and 128 without it (+30 ± 8;
   `notes/2026-12-27-neutering-with-old-feeding.md`). The 32-map test also raised the highest count
   by 10.1 ± 3.8.
4. **Small colonies got less food mostly because of the season,** not because bowls were still full.
   More was left before a refill at 45 to 59 cats (1,621) than at 30 to 44 (1,526). Maps start in
   spring with about 36 cats, so in a rerun of 8 maps for a year, 70 of the 73 days under 45 cats
   were in spring, which has no seasonal extra. The first table therefore mixes size with season.
5. **One number has no source.** "Starvation rose by 7.4 deaths per 100 adult-years" without illness
   is in no saved result or note, so it should not be relied on.
6. **"Leftovers per cat also fell" means leftovers fed to cats,** not food left uneaten.

**Changed since:** big colonies now get up to 4 bowls (2026-12-27), industrial lots always have 4
(2026-12-29), and a caretaker who takes over keeps the last one's amount (2026-12-29).

**Not verified:** the Alley Cat Allies guide, and "food once fell to 16%".
