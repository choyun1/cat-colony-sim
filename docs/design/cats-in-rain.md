# Cats that stay out of the rain

Status: built 2026-12-31 as 1C, 2B, and 3B (see "What came of it"). Written with
AI help and under review.

## In short

Cats already get wet in the rain, and a wet coat costs them energy. They also
already look for cover, but they do not stay there: once a cat is under cover,
nothing keeps it there, and its next choice may take it home, to bed, or
hunting, in the open. In a trial, 58% of cat-time in rain was spent under
cover, against 50% in dry weather.

The proposal is that a cat stays under cover while it rains and while its coat
is still wet, and sleeps there, until it is hungry. The harder it rains, the
hungrier it has to be before it goes without cover. Perches no longer count as
somewhere to go in the rain, as they keep no rain off. In the trial this raised
the share of cat-time under cover to 75% in rain and 83% in heavy rain.

## Terms

- **Tick:** a day is 1,200 ticks, so an hour is 50.
- **Rain:** how wet the weather is (`S.wet`), from 0 to 1. A drizzle is 0.3,
  rain 0.65, and a storm 1. "In rain" below means over 0.25, the level from
  which a cat in the open gets wet. "Heavy" means over 0.6. Snow counts too,
  as it does in the code.
- **Coat:** how wet a cat's coat is (`c.wc`), from 0 to 1.
- **Wet cat:** a cat with a coat over 0.35, the level from which cats groom to
  dry off. The game marks the same cats as wet.
- **Energy:** a cat stores 0 to 100 and uses about 30 a day at rest.
- **Under cover:** in a building, at a tree, in a hedgerow, or in the woods
  (`underCover()` in `sim/movement.js`).
- **Cat-time:** each cat outside the nest, counted every tenth tick.
- **Perch:** a raised place such as a fence post or a roof edge.

## What the simulator does now

All of this is in `src/sim/step.js` and `src/sim/decisions.js`.

- **Getting wet.** In the open in rain, the coat gains 0.005 x rain a tick. In
  a storm it is soaked in 200 ticks (4 hours), and in rain of 0.65 in about
  310 (6 hours). The cat also loses 0.015 x rain energy a tick, which is 18 a
  day in a storm.
- **Drying.** Otherwise it dries by 0.00075 a tick, so a soaked coat takes
  1,333 ticks (27 hours), or less when the cat grooms. While it dries it
  costs up to 0.006 energy a tick, about 7 a day.
- **Seeking cover.** In rain, a cat with energy over 45 that is not under cover
  goes to the nearest free tree, building, or perch within 300 px, or else
  toward the woods.

Two things weaken this:

1. **Nothing keeps a cat under cover.** The rule only applies to cats in the
   open. A cat went from cover into the open 4.3 times per day of rain.
2. **A perch counts as somewhere to go, but not as cover.** A cat that goes to
   the nearest perch stands in the rain, and its next choice sends it to a
   perch again. This is 7% of the cat-time in the open in rain on average, but
   15 to 20% in the old city, which has many perches.

## What the sources say

| Finding | Source, and what was read |
|---|---|
| Radio-collared feral cats on Stewart Island, New Zealand, were active in 68.1% of 389 bearings in wet weather and 77.5% in dry weather (p < 0.05). The author thinks they were probably resting under shelter while it rained, but shelter was not observed | Harper 2004, DOC Science Internal Series 174, sections 3.8 and 4.5; those passages read |
| On a Japanese island, significantly fewer cats were active in heavy rain than in fine weather at the same month and time (t-test, n = 33, p < 0.01). The text gives no size for the difference | Izawa 1983, J Mammal Soc Japan 9(5):219; the passage on rain read |

Harper also found that four of eight cats used the exposed shrubland
significantly more on dry days than on wet ones, which fits with seeking cover.
The bearings were all taken in daylight.

**Not found:** what share of cats is under cover in rain, how wet a cat has to
be to seek cover, or how long it waits after rain. The numbers in the proposal
are therefore guesses, and no source confirms 75%.

## Decisions

### 1. Should cats stay under cover?

- **A. As now.** They look for cover but do not stay.
- **B. Stay.** A cat under cover stays where it is while it rains, or while its
  coat is over 0.35, as long as its energy is over 45. When it gets sleepy it
  sleeps there if there is room.
- **C. Stay, and go sooner in heavy rain (recommended).** As B, but the energy a
  cat needs falls with the rain, from 45 to 25 in a storm (45 - 20 x rain). A
  cat with 35 energy looks for food in a drizzle but for cover in a storm.

C is what Cho chose on the card in the thread ("head for cover sooner in heavy
rain and stay until mostly dry"). The trial could not clearly tell it from B: in
heavy rain, 4 ± 2 points more of cat-time was under cover. B is the simpler rule,
with one number less to guess.

With B or C, a waiting cat gives up what comes later in its list of choices:
going home, hunting, playing, hiding from stress, coming to the caretaker's
breakfast, and eating at a bowl or in a trap before it is hungry. In the game
this means that trapping in the rain may catch fewer cats, which has not been
measured. Thirst, nursing, courting, and topping up at a bowl within 150 px come
earlier and still take it out.

Two kinds of cats do not wait: thin ones (body reserves under 80%), until they
are nearly full, and kittens not yet weaned, which go where their mother goes.

### 2. Should a perch count in the rain?

- **A. As now.** A cat may go to a perch in the rain and get wet there.
- **B. No (recommended).** In rain, cats do not choose a perch to shelter, nap,
  or sleep on, or to sit on by day. A nap in the woods or a hedgerow at night,
  which cats now avoid, is allowed in rain. Perches stay as they are for dry
  weather and for escaping dogs. A cat already on one may stay until its time is
  up.
- **C. Make some perches dry,** such as those under a roof edge. This would be
  more detailed, but the map does not record which perches have a roof.

### 3. What should happen after the rain?

- **A. Leave when it stops.**
- **B. Wait until the coat is mostly dry (recommended),** down to 0.35, unless
  the cat is hungry. From soaked, that takes 867 ticks (17 hours), or less when
  the cat grooms. Cats that have used some of their body reserves groom only
  with energy over 60, so those dry at the slow rate below that.

## The trial

`tools/cats-in-rain.mjs` ran each version for one simulated year on 8 maps: the
four landscapes with seeds 1001 and 1002. The table gives means over the maps,
and the differences from now with their standard errors, paired by map. Both
trial versions include 2B and 3B, so the parts were not tested separately. They
also keep a cat on its way to one place instead of choosing again every 15
ticks, and let stressed cats look for cover up to 400 px away instead of 300.

| Measure | Now | 1B: stay | 1C: stay, and sooner |
|---|---|---|---|
| Cat-time under cover in rain | 58% | 72% (+13 ± 3) | 75% (+17 ± 2) |
| Cat-time under cover in heavy rain | 62% | 79% (+17 ± 4) | 83% (+20 ± 3) |
| Cat-time under cover in dry weather | 50% | 51% (+1 ± 1) | 51% (+0 ± 2) |
| Times a cat left cover, per day of rain | 4.3 | 2.2 (-2.1 ± 0.2) | 2.0 (-2.3 ± 0.3) |
| Cat-time with a wet coat, in all weather | 3.1% | 2.0% (-1.1 ± 0.7) | 1.9% (-1.3 ± 0.7) |
| Cats that starved in the year, per map | 3.1 | 0.3 (-2.9 ± 1.3) | 0.1 (-3.0 ± 1.3) |

Harper's cats were active 0.88 times as often in wet weather as in dry. The
measure was the pulse rate of a radio collar, which the simulator does not have,
so two measures stand in for it here:

| Rain compared with dry weather | Now | 1B | 1C |
|---|---|---|---|
| Awake | 52% / 50% = 1.04 | 47% / 49% = 0.98 | 47% / 49% = 0.97 |
| On the move | 32% / 33% = 0.96 | 22% / 32% = 0.67 | 19% / 32% = 0.59 |

Harper's 0.88 lies between the two. Measured by movement, the proposal goes
further than Harper's cats did, and 1C goes furthest.

Cats clearly stay under cover more. Fewer starved on these 8 maps,
but not in the game (below), so that needs the 32-map test. The weather draws on the same random
numbers as the cats, so it differs between versions of the same map: it rained
for 5 to 28% of the time. That adds noise to the last two rows of the first
table most of all.

The same versions were also put into the game, Clowder City, and played for one
56-day year on 12 streets (1101 to 1112) by its script `tools/play-check.mjs`,
which hires two people, raises money, and never traps (plan `2+ma`). Nothing
changed by clearly more than chance:

| At the end of the year | Now | 1B | 1C |
|---|---|---|---|
| Cats on the street | 65 | 68 (+3 ± 3) | 68 (+3 ± 4) |
| Cats that starved in the year | 6.3 | 7.2 (+0.8 ± 2.1) | 6.4 (+0.1 ± 3.1) |
| The city's confidence, 0 to 100 | 66 | 62 (-4 ± 5) | 60 (-6 ± 7) |

So the drop in starving on the 8 maps did not show up in the game. These games
could miss a change in confidence of 10 points or so.

The patches and the raw results are in `results/cats-in-rain-2026-12-31/`.
The maps ran in Node, where they drift away from the same maps in the browser.

## The review

A fresh Claude agent tried to break the first draft. It found no fatal problem
and reproduced the numbers. These points were fixed:

- The first trial kept unweaned kittens from following their mother to a bowl.
  They now follow her.
- It let thin cats sit at an energy at which they do not recover. They now go
  and eat.
- Naps, beds, and the daytime perch could still send cats to a perch in the
  rain. They no longer do.
- The draft did not compare the trial with Harper's activity figures, did not
  list what waiting cats give up, and did not say that the decisions were tested
  together. It now does all three.
- It said that 1C did "no more" than 1B. It now says that the trial could not
  clearly tell them apart.

The trial was run again after these changes, and the tables show the new runs.
Nothing is still disputed. This was Claude checking Claude, so it may share the
author's blind spots, and the changed trial has not been reviewed again.

## If Cho says yes

1. Build it, and change the help text on weather to say that cats stay under
   cover until they are mostly dry.
2. Run the 32-map test before and after, which has not been run for this. It
   shows whether cat numbers, deaths, or hunting change over six years.
3. Record new golden traces, and write a note in `notes/`.
4. Copy the new simulator into the game. Another change to how cats rest between
   trips is being built now and touches the same list of choices, so whichever
   is merged second needs both tested together.

## What came of it (2026-12-31)

Cho picked "Show it, and wet cats seek cover" before this note was written, and
merged the note. The choice of 1C, 2B, and 3B for the build was then made by
Claude, not by Cho, as the closest to that pick. It is built as proposed, by the
same rule as the trial's version 1C. The tests, with what it does to trapping in
the game, are in `notes/2026-12-31-cats-stay-out-of-the-rain.md`.
