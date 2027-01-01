# Meals that last

Status: accepted by Cho on 2026-12-31 and built. Cho chose 2B, in the game only (3B), on
a card that offered 2A, 2B, and no change. The other recommendations were taken along. Written with AI help
and under review. Part of
[clowder-city ticket 44](https://github.com/choyun1/clowder-city/issues/44).

## In short

A cat eats in passing today. As soon as it comes within 32 px of a bowl it
gets its food, often in a single tick, and it can leave before it has reached
the bowl. So eating can hardly be seen in Clowder City, the game built on this
simulator. Cho asked for a meal to take 1.2 seconds at the game's Normal speed,
and for the drawing of it to last as long as the meal itself.

The proposal is that a cat that gets food goes up to the bowl and eats there
for 16 ticks, which is 19 minutes of its day, and is served throughout. Most
cats are then full. In trials this made colonies larger: by about a quarter
after six years in the simulator, and by about a sixth after a year of the
game. Cats also fought more in the simulator. So the proposal is to make it a
setting that is off in the simulator and on in the game. Then nothing changes
in the simulator's results.

## Terms

- **Tick:** one step of the simulation. A day is 1,200 ticks, so 16 ticks are
  0.32 hours.
- **Normal speed:** the usual speed of the game, 13.2 ticks a second. 16 ticks
  take 1.21 seconds.
- **Energy:** a cat stores 0 to 100. It is called hungry here below 35.
- **Bout:** the portion that a bowl gives out at once, 8 energy.
- **Difference:** the trial minus today, for the same map or street, averaged
  over all of them, with its standard error (±). A difference of less than two
  standard errors may be chance.

## How it works today

- `serveMeals` in `src/sim/step.js` hands out a bout every 2 ticks from a
  well-filled bowl, to cats that came for it and are within 32 px. The food
  counts at once.
- A cat with energy of 95 or more takes a last, smaller share and leaves, if
  the bowl is well filled and is not a scrap pile. Any
  other cat may get several bouts, until its next choice of what to do, which
  comes at most 15 ticks later. Then it may leave without being full.
- On 8 maps (four landscapes, seeds 1001 and 1002, 10 days), cats spent half
  of their visits within 32 px of the bowl for 11 ticks or less, and a tenth
  for 3 or less. In the game they walk for much of that time.

## What the sources say

I looked for how long cats take over a meal and found no study that gives
minutes. This was a short search.

| Finding | Source, and what was read |
|---|---|
| Healthy cats aged 7 and over that could eat at any time ate 6.0 meals a day of dry food, 6.9 of wet food, and 7.2 of both. The feeders recorded how long each meal took, but no minutes were found in the article | [Feeding patterns of aging cats](https://pmc.ncbi.nlm.nih.gov/articles/PMC12784832/), read by a tool that answers questions about a page |
| Leftovers should be taken away after 30 minutes, because of insects and wildlife. It does not say how long cats eat | [Humane World's feeding guidelines](https://humanepro.org/catsandwildlife/feeding-guidelines), read in the same way |

So the 19 minutes are Cho's choice for how the game looks, and no source
confirms them.

## Decisions

### 1. What should take time?

- **A. As now.** Eating stays nearly invisible.
- **B. Only the drawing.** The game would show a cat eating for 1.2 seconds
  after it got its food. But the cat is already on its way by then, so the
  drawing would have to slide along with it or show it somewhere it is not. Cho
  asked for the drawing to last as long as the meal.
- **C. The cat stays, and each bout counts at once (recommended).** From its
  first bout, the cat walks to within 14 px of the bowl, or for at most 12
  ticks. Then it faces the bowl and eats for 16 ticks. Until it is done, it
  chooses nothing else and does not wash.
- **D. The cat stays, and its food counts bit by bit.** A cat that is chased
  off would lose the rest. This is closer to life, but contests, kittens'
  shares, and the counts of food eaten and lost all work with whole bouts, so
  all of them would change. It matters only for meals that are cut short, which
  were 11 to 12% in the trial.

### 2. How much does a cat eat in a meal?

- **A. About as much as today.** The bowl serves it until the moment at which
  it would have chosen what to do next, and not after that.
- **B. As much as it can get during the meal (recommended).** The bowl serves it
  for as long as it stands there. This is the simpler rule. It also seems more
  natural that a cat at a full bowl does not leave hungry, although I have no
  source for that. In a check of 2,356 meals, 7% ended with an energy below 75.

The trial below shows what each does. A leaves the simulator's cat numbers as
they are, but in the game about twice as many cats starved. B makes colonies
larger in both. In the simulator, there were 38% more fights with 12% more cats
on average, probably because cats at the same bowl are served together again and
again. I did not test that. In the game, no difference in starving, money, or
confidence was found with B, but the trial could miss 2 or 3 starved cats a
year.

### 3. Where does it apply?

- **A. Everywhere.** With 2B, the simulator's colonies grow, so its results would
  have to be compared with field data again.
- **B. In the game only (recommended).** A setting, off by default, that the
  game turns on. The simulator's golden traces and results stay as they are.
  The price is one more setting to look after, and that cats in the game behave
  a little differently from those in the simulator.

### 4. What ends a meal early?

- **A. Nothing.** A cat would go on eating while a dog runs at it.
- **B. What also ends washing and nursing (recommended):** running from a
  person, a coyote, a dog, or a raccoon, and keeping clear of cars. It
  also ends when the cat gets another task, such as defending its kittens. What it
  has eaten stays eaten.

The meal should also end when the bowl is empty or is taken in. The trial did
not have this rule: for 3.6% of the time that cats ate, their bowl held no food.

A tame cat with energy under 85 now walks up to a caretaker who is filling a bowl.
During a meal it stays at its bowl instead.

### 5. Which food?

- **A. Bowls and scrap piles (recommended).** This is where cats are seen
  eating in the game.
- **B. Mice and other prey too.** This would look right as well, but it would
  slow down hunting, and needs its own test.
- **C. Water too.** How cats drink has just been changed by other work, so I
  would leave it.

### 6. How long?

- **A. 16 ticks for every meal (recommended).** These are the 1.2 seconds that
  Cho chose. At other speeds the meal and its drawing get faster together.
- **B. Longer for a hungrier cat.** I have no source for how much longer, and
  short meals would again be hard to see.

## The trial

The trial versions start from commit `9b10c95`, which is before the change to how
cats drink (pull request 182). "Now" is the page from `9a639b2`, whose simulation is the
same. Both trials use 1C, 3A, 4B, 5A, and 6A. They differ in decision 2 and,
in the simulator only, in one detail under "Limits".

**In the simulator:** the 32-map Default test, six years on each map
(`tools/batch.mjs`).

| Measure, over the six years | Now | 2A: as today | 2B: all through the meal |
|---|---|---|---|
| Cats at the end | 93 | 96 (+3 ± 8) | 117 (+25 ± 7) |
| Cats, average over the run | 97 | 96 (-1 ± 4) | 108 (+11 ± 4) |
| Kittens born | 562 | 516 (-46 ± 28) | 657 (+95 ± 20) |
| Share of deaths that are from starvation | 18% | 17% (-1 ± 1) | 17% (-1 ± 1) |
| Cats taken by animal control | 11 | 11 (+0 ± 1) | 16 (+5 ± 1) |
| Food eaten by bowl raiders, in energy | 9,426 | 10,883 (+1,458 ± 500) | 8,490 (-936 ± 553) |
| Fights | 1,124 | 868 (-256 ± 78) | 1,556 (+433 ± 72) |
| Contests over food | 9,485 | 6,831 (-2,654 ± 724) | 13,077 (+3,592 ± 735) |
| Average age of adults at death, in years | 2.53 | 2.61 (+0.08 ± 0.07) | 2.36 (-0.17 ± 0.07) |
| Litters per breeding queen and year | 1.44 | 1.44 (-0.00 ± 0.01) | 1.51 (+0.07 ± 0.01) |

On 8 maps over 10 days, cats left a bowl with a mean energy of 76 today, 71
with 2A, and 88 with 2B. They were hungry for 9.7%, 8.5%, and 4.7% of the
time, and spent 0%, 2.5%, and 2.0% of it eating.

**In the game:** one 56-day year on 24 streets (1101 to 1124), played by
Clowder City's script `tools/play-check.mjs` with the plan `2+ma`, which hires
two people, raises money, and never traps.

| In a year | Now | 2A: as today | 2B: all through the meal |
|---|---|---|---|
| Cats at the end | 65 | 71 (+7 ± 3) | 75 (+10.5 ± 3) |
| Kittens born | 85 | 96 (+11 ± 3) | 99 (+13 ± 3) |
| Cats that starved | 5.0 | 9.9 (+4.9 ± 2.0) | 5.1 (+0.1 ± 1.2) |
| The city's confidence at the end, 0 to 100 | 69 | 63 (-6 ± 4) | 69 (+0 ± 5) |
| Pounds of food put out | 219 | 232 (+13 ± 7) | 238 (+19 ± 7) |
| Times someone played with a cat | 132 | 120 (-13 ± 5) | 133 (+1 ± 6) |
| Things known about each cat | 1.1 | 1.0 (-0.1 ± 0.05) | 0.9 (-0.2 ± 0.06) |
| Money at the end | $614 | $566 (-$48 ± $146) | $735 (+$121 ± $129) |

With 2B, the player knows less about each cat, perhaps because more of them are
young. I do not know why 2A makes more cats starve in the game and not in the
simulator.

**Limits.** These tables hold many measures, so one or two may pass two standard
errors by chance. The simulator's 2B left out the last small share that a cat with energy of 95 or
more takes, so there is a patch for each. The game's 2B has it. Fights were not counted in
the game. The game ran in Node, where maps drift away
from the same maps in the browser. Decision 3B has not been built or tested; it
should give the game's results above.

The patches, the raw results, and the script that compares the games are in
`results/longer-meals-2026-12-31/`.

## What came of it (2026-12-31)

Built as `P.mealTicks`, which is left out by default (`notes/2026-12-31-meals-that-last.md`). A meal also ends at an empty
bowl, as decision 4 says. The trials above did not have that. Clowder City will turn the setting on, and its own pull request
will say what the 24 streets show with the finished version.

## The review

A fresh Claude agent tried to break the first draft. It found no fatal problem,
and the tables matched the data. These points were fixed:

- The draft left out that 2B leads to more fights and contests, a lower age at
  death, and more litters in the simulator, and to more food put out and less known about each cat in
  the game. The tables now have them.
- It called 2B "until it is full", but every meal ends after 16 ticks.
- Cats could go on eating at an empty bowl. Decision 4 now has a rule for that,
  which has not been tested.
- It said that no more cats starve with 2B. It now says how large a difference the trial
  could miss.
- It said that the trials differ only in decision 2, and it named the wrong
  commit for "now". Both are corrected, and both patches for 2B are saved.

Nothing is still disputed. This was Claude checking Claude, so it may share the
author's blind spots. It did not check how shy cats that wait on perches are
affected.

## What it does not settle

- Whether 19 minutes is realistic.
- Clowder City has other work under way that would ease the pace of
  cats' needs. Both change how often cats are hungry, so whichever comes second
  has to be measured on top of the first.
- More cats make the game a bit harder or fuller. Nobody has played it yet.

## If Cho says yes

1. Build it as a setting, with the replay test showing that the simulator does not
   change while it is off.
2. Tie the drawing of eating to the meal. The drawing is already there
   (`src/ui/cat-looks.js`).
3. Copy the simulator into the game, turn the setting on, and play the 24
   streets again.
