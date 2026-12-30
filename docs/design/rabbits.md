# Rabbits as rarer, larger prey

Status: accepted by Cho on 2026-12-22 with three changes (see "What came
of it") and built. Written with AI help and under review.

## In short

Cho wants rabbits in the sim for realism. Real cats do catch cottontails,
but almost only young ones, up to about 220 g (Paul & Friend 2020), and not
often: two house cats in New Zealand whose catches were all written down
took about one to two young rabbits a year each (Flux 2017).

Proposal: rural maps get a few grown rabbits, which cats rarely kill, and
young ones that turn up from spring to early fall, which they can. One
young rabbit is worth about six mice. Fed cats would catch about 2 to 5 per
cat per 365 days, against about 300 mice and 8 birds now.

**This won't keep prey-only colonies alive.** At that rate rabbits add well
under 1 energy a day to a cat that needs about 30. They are for realism.

## Terms

- **Tick, DAY**: a day is 600 ticks. A simulated year is 40 days at the
  default season length, but a simulated day is a real day of behavior, so
  catches are given per cat per 365 simulated days.
- **Energy**: a cat stores 0 to 100 and uses about 30 a day at rest. A mouse
  gives 4 (`PREY_V`).
- **Young rabbit**: out of the nest, up to about 220 g. **Grown rabbit**:
  anything heavier. A nestling is hidden in its nest.
- **Patch**: one map tile, 1000 x 650 px.

## What the sources say

| Question | Finding | Source, and what was read |
|---|---|---|
| Which rabbits do cats take? | Among young cottontails of three species brought to a Colorado rehabilitation center from 2015 to 2019, those over 220 g were unlikely to be there because of a cat | Paul & Friend 2020, J Wildl Dis 56(4):965-967; abstract |
| How often? | One cat, 558 catches in 17 years, 6.7% of the compared catches young European rabbits; a second cat, 148 catches from 2006 to 2016, 8.1%. That is about 2.2 and 1.2 a year (my arithmetic). Catches made away from home were partly missed | Flux 2017, Eur J Ecol 3(1); abstract |
| Do American cats eat them? | Cottontail remains were found in feral house cats in east-central Texas, with cotton rats the main prey | Parmalee 1953, J Wildl Manage 17:375-376; only a search summary read |
| When are they born? | February to September; 3 to 4 litters a year of about 5; young leave the nest after about 2 weeks | Animal Diversity Web, *Sylvilagus floridanus*; page read |
| How heavy are young ones? | About 75 to 100 g at 2 to 3 weeks and 150 to 200 g at 4 to 6 weeks | North Carolina rehabilitation guide; only a search summary read, a practical guide and not a study |
| How many are there? | 33 on about 21 acres of Kansas woodland in September 1955, about 4 per hectare | Home Range and Movements of the Eastern Cottontail in Kansas (Project Gutenberg 29688); passages quoted by a page reader |
| When are they active? | Mostly dawn and dusk, also at night; by day they sit in thickets and brush piles | Kansas study; Animal Diversity Web |
| How do they escape? | Freeze, slink, or dash in zigzags to cover, up to 18 mph (8 m/s) | Animal Diversity Web |

**Not found:** how many rabbits a North American feral cat kills in a year.
George 1974 (Wilson Bull 86:384-396) followed three farm cats in Illinois
and may have it, but the paper could not be opened from here. A cat that
lives by hunting may well take more than the two house cats above.

## Arithmetic

- **Energy:** a mouse of about 20 g gives 4, so 0.2 per gram. A young rabbit
  of 75 to 220 g gives 15 to 44; one of 120 g gives 24, or six mice, most of
  a day's energy at rest. (In the thread I first guessed 400 g and 60 energy.
  The 220 g limit makes that too high.)
- **Catches:** 2 to 5 per 365 days is 0.005 to 0.014 a day. A rural map with
  30 fed adults would see one caught about every 2 to 6 days.
- **Food added:** 24 x 0.014 = 0.3 energy per cat per day at the most, 1% of
  what it uses.
- **Numbers:** a patch may be 2 to 4 hectares. That is a guess from the road,
  40 px wide, if a real one is 7 to 10 m. At 4 per hectare that is 8 to 16
  rabbits of all ages, many of them out of sight by day.

## Why this won't rescue prey-only colonies

This is what 12 rural maps showed over 3 years (Farmstead, Suburban edge and
Industrial lot, seeds 1001 to 1004, no feeding, people or newcomers, main at
e711a7f; throwaway variants, raw output in
`/mnt/project-files/diagnostics/prey-only-2026-12-22/limits/`):

- In years 2 and 3 the cats got 74% of their energy from the garbage pile,
  24% from mice and 2% from birds.
- Without garbage all 12 colonies were gone within 45 days. With garbage
  refilling 3 times as fast, 14.2 cats were left on average, against 4.3.
- Turning off disease, predators or leaving because of hunger, or doubling
  what a mouse is worth, made no clear difference one at a time.

Liberg et al. 2000 put feral cats on scattered prey under 5 per km². On 2 to
4 hectares that is 0.1 to 0.2 cats, so a patch without garbage or feeding
probably should not hold a colony. `docs/design/prey-only-hunting.md` called
the sim wrong here without checking the map's size.

## Decisions

### 1. Which rabbits

- **A. Grown and young.** Grown ones graze and run from cats, dogs and
  coyotes, and cats don't hunt them. Young ones can be caught.
- B. Young only.

Recommendation: **A**. Grown rabbits are what a person would mostly see, and
a cat ignoring them is realistic. The cost is one more thing to draw.

### 2. How they appear

- **A. A fixed few grown rabbits per patch, and young ones that arrive at a
  seasonal rate.** A young one appears at cover, as if out of a hidden nest.
  After about 4 weeks it is too big to catch, and it leaves the map so that
  numbers stay steady. A grown rabbit that a coyote takes is replaced later.
- B. Full breeding, with nests, litters and deaths. Needs survival rates and
  tuning, for an animal cats rarely catch.
- C. Visitors that come and go in a few hours, as birds do now.

Recommendation: **A**, with 3 grown rabbits per patch and a rate set by
decision 5. Both numbers are tuning guesses. Young ones arrive from spring to
early fall and none come in winter.

### 3. Where

- **A. Every landscape except Old city**, near hedges, brush, meadow and
  woods edges.
- B. Farmstead only.

Recommendation: **A**. Cottontails also live in suburbs and on rough ground.

### 4. What one is worth

- **A. Weight drawn between 75 and 220 g, at 0.2 energy per gram** (15 to 44).
- B. A flat 24.

Recommendation: **A**. A hungry cat can usually finish one. A cat that is
nearly full leaves the rest, which raccoons, foxes and rats can already eat
under the rule for leftover kills.

### 5. How often cats catch them

- **A. Aim for 2 to 5 per fed adult per 365 days**, by setting how many
  arrive and how hard they are to catch. Hungry cats hunt more, so they would
  take more.
- B. Aim for about 1 to 2, the house-cat figure as it stands.
- C. More, about 10 or above, so that rabbits matter as food. I have no
  source for that rate.

Recommendation: **A**. The two house cats give the low end, their count
missed some catches, and most of the sim's cats hunt more freely than a pet.
The upper end is a guess.

### 6. Who else hunts them

- **A. Coyotes take both; foxes, hawks and owls take young ones.** They would
  use the hunting rules they already have for mice.
- B. Only cats.

Recommendation: **A**. It also gives coyotes something to eat other than cats
and mice, so coyote kills of cats could fall slightly. The test would show it.

### 7. Setting

- **A. A "Rabbits" switch in the World group, on by default**, like Birds and
  Rats, with help text and a kill count beside mice, rats and birds.
- B. Off by default.

Recommendation: **A**.

## How it will be checked

- Rabbits switched off must give exactly the same runs as before (golden
  traces, leaving the new setting out of the comparison).
- With rabbits on: smoke, fuzz, traces recorded again, and the 32-map Default
  test against main, about 15 minutes, paired by map. I expect no clear
  change in cat numbers.
- Rabbits caught per fed adult per 365 days, by landscape, against the target
  in decision 5, and the share of caught rabbits that were young (it should
  be all).
- The 32-map prey-only test, also about 15 minutes, to see how often hungry
  cats catch them.

## What came of it

**2026-12-22, Cho's answers.** Cho asked why grown rabbits can't die, then
approved everything with three changes, which replace the text above:

- **Decision 1:** cats can kill a grown rabbit, but rarely. The Colorado
  study counted rabbits that reached a rehabilitation center, so it would
  miss any that a cat killed outright. No source was found for how often;
  the odds are a guess.
- **Decision 6:** foxes take grown rabbits too, not only young ones.
- **Decision 2:** grown rabbits also die of other causes, set so that their
  life fits the average of about 15 months (Virginia DWR).

**2026-12-22, built (PR 55).** Choices made while building:

- "4 weeks" is 4 weeks of the simulated year, about 3 simulated days, like
  the other growth times in the sim.
- A young rabbit weighs 75 g on leaving the nest and grows to 220 g, so its
  weight depends on its age instead of being drawn at random.
- A cat eats at most 220 g (44 energy) of a grown rabbit and leaves the rest
  for scavengers. Cats that catch one together fight over no more than a
  bowl's worth (8 energy) and share the rest, because the cost of a fight
  grows with the prize.
- With the first settings predators killed grown rabbits after about 2
  months, so a fox or coyote now rarely catches one (3% per try), and one
  that gets away stays out of reach for half a day.

Results: `notes/NOTES.md`, 2026-12-22.

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review. The
arithmetic, Flux's figures, and the saved catch rates came out the same. The text above is left as
it was written, so read it with these corrections. Scripts:
`results/design-note-reviews-2026-12-30/rabbits/`.

1. **George 1974 can be read, and it gives a much higher catch rate.** Three fed farm cats in
   Illinois caught 46.5 young cottontails a year together, 15.5 each, at 165 g on average (Table 3,
   [scan](https://archive.org/download/biostor-197658/biostor-197658.pdf)). The author doubled the
   logged catches to allow for missed ones, so 7.75 each were seen. The sim's cats catch 2.0 to 2.4
   a year (200 maps, 2026-12-30). It is one site, three related cats, and cottontails were very
   common there. If the sim's cats caught every young rabbit they would reach only 3.2 to 3.6, so a
   higher rate needs more rabbits too. This reopens decision 5, option C, and is for Cho to decide.
2. **At George's rate rabbits give 1.4 energy a day,** about 5% of what a cat uses, not 0.3 "at the
   most". In the prey-only test they gave 0.5 to 1.0.
3. **"Made no clear difference" holds only for the final count.** With mice worth double, there were
   2.14 ± 0.64 more adults on average in years 2 and 3, from 3.25. Together with no leaving from
   hunger it was +3.84 ± 0.59, a run the note does not report. Garbage is still the largest effect.
4. **Young rabbits may grow faster than here.** The Kansas study gives 200 to 300 g at 4 to 6 weeks,
   against 150 to 200 g in the guide used above, so they may be small enough to catch for a shorter
   time.
5. **"Whose catches were all written down" is wrong.** Flux says 320 rodent kills may have been
   missed.

**Changed since:** a day is 1,200 ticks (2026-12-22). Rates per day are the same.

**Not verified:** the North Carolina guide and the full text of Parmalee 1953.
