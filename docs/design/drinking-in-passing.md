# Cats that drink in passing

Status: Cho chose "Drink in passing, less from prey" on 2026-12-31. Built in the same pull request as this note.
Written with AI help and under review.

## In short

Sim cats set off for water while they still have plenty in them. A shy cat goes at night once it is 30% down, to known
water up to 650 px away on a patch 1,000 px wide. Cho noticed cats crossing the map to drink in Clowder City, the game
built on this simulator, and doubted that real cats do so.

What is proposed: a cat turns aside for water that is close to where it already is, farther the drier it is, and goes any
distance only when nearly dry. Prey gives less water than before, about what a real mouse holds. In trial games cats
walked a third less for water, and drinks from more than 200 px away fell by two thirds. Deaths did not clearly change. The
cost is that cats spend more time badly dry: 0.7% of their time, up from 0.2%.

## Terms

- **Water**: how much is left in a cat (`c.hyd`), as a share of full. It falls by 0.375 a day at rest with no heat, so a
  full cat runs dry in about 2.7 days. Heat, moving, and nursing make it fall faster; sleep slows it.
- **Detour**: how far from where it is, in px, a cat will go for a drink. Roads, water in the way, and (for shy cats by
  day) strangers nearby count as extra distance.
- **±**: standard error over maps or streets, paired by seed.

## How it worked

- A tame cat went to drink below 40% water, or 55% in heat. A shy cat went below 70% at night, and below 30% by day, or
  45% in heat. It chose the known water with the least distance, up to 650 px.
- Below 30% the trip came before nearly everything else.
- A cat below 40% that knew of no water it could reach went exploring for some.
- A drink filled the cat up. A mouse gave 15% of a full cat's water, a bird 20%, a rat 30%, and a rabbit 40%.

## What the sources say

These were read through a tool that summarizes pages, not in full.

| Finding | Source |
|---|---|
| 8 cats drank 0.7 ml a day on canned food (82% water) and 101 ml on dry food (3% water) | [Thomas et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5465855), Table 2 |
| Prey is about 70% water. A cat needs about 50 ml of water per kg a day, and stands losing up to 20% of its body weight in fluid fairly well | [Royal Canin Academy](https://academy.royalcanin.com/en/veterinary/the-water-requirements-and-drinking-habits-of-cats) |
| Feral cats can get by with little drinking water, because their prey holds enough | [Background document to Australia's 2008 plan on feral cats](https://www.legislation.gov.au/F2009L00065/asmade/2008-10-01/supportingmaterial1/original/word) |

So a cat living on prey needs hardly any water, and a cat living on dry food has to drink. **Limits:** none of these
says how far a free-roaming cat walks to drink, so every distance below is a guess.

## Decisions

### 1. When a cat goes for a drink

- A. As before.
- B. It turns aside a fixed short distance, such as 60 px, and otherwise waits until it is nearly dry. This is the
  plainest form of Cho's idea. A cat at 20% water would pass a pond 100 px away and set out for it about three hours later.
- C. It turns aside for water nearby, farther the drier it is, and travels any distance (up to the old limit of 650 px)
  only when nearly dry.

Recommendation, and Cho's choice: **C**. Below 80% water a cat turns aside up to 60 px. The detour grows from 60 px at
50% to 200 px at 15%. Full heat doubles it, to 120 px and 400 px, because water runs out up to 3.7 times as fast then; so
on a hot afternoon a cat still makes some long trips before it is badly dry. The doubling was not tested against leaving
it out. Below 15% it drops what it is doing and goes, as it did below 30%. A cat
after prey does not turn aside. Worked example: a cat at 32% water on a cool evening is about halfway from 50% to 15%,
so it goes up to about 130 px.

A cat that knows of no water now starts looking for it at 15%, not at 40%, which is about 16 hours later at rest with no
heat. This matters most to newcomers, who know no places at first.

The cat still drinks its fill each time. Shy cats no longer have their own thresholds. They still prefer water with no
strangers near by day.

### 2. How much water prey gives

- A. As before. A mouse gives 0.15, which is 40% of a resting day's use, though it gives only 13% of a day's energy.
- B. In step with the energy in the catch: 0.01 per point, so 0.04 for a mouse, about 11% of a resting day's use.

Recommendation, and Cho's choice: **B**. A 20 g mouse at 70% water holds 14 ml, which is 7% of the 200 ml a 4 kg cat
needs in a day. Digesting it makes a little more water, for which the rest is a rough allowance. A cat living on mice
alone would need about 7.5 a day at rest and get 0.30 of the 0.375 it uses. That is the best case: a cat on the move uses
1.3 times as much water. The Australian document says prey holds enough water for feral cats, so this value may be somewhat
low; it is a rough fit.

As before, the cat that makes the catch gets all the water, even when it takes the prey to a kitten, shares it, or leaves
some.

## What was tried

Trial games of Clowder City on 12 streets (seeds 1101 to 1112), each for up to one game year of 56 days, with the same
plan each time. Two of the games with C and B ended early, on days 28 and 48, because the player was dismissed, so
everything is given as a rate. "Distance to a drink" is the straight line from where the cat set out. A cat-day is one
weaned cat for one day.

| | Before | C only | C and B (built) |
|---|---|---|---|
| Distance to a drink, px | 93 | 37 (-56 ± 6) | 40 (-54 ± 7) |
| Walking for water, px per cat-day | 66 | 37 (-29 ± 5) | 44 (-22 ± 5) |
| Drinks per cat-day | 0.54 | 0.79 (+0.26 ± 0.03) | 0.87 (+0.33 ± 0.03) |
| Drinks from over 200 px away, per 100 cat-days | 7.0 | 1.8 (-5.1 ± 1.1) | 2.2 (-4.7 ± 1.1) |
| Drinks from over 400 px away, per 100 cat-days | 0.45 | 0.26 (-0.19 ± 0.10) | 0.29 (-0.16 ± 0.10) |
| Time below 15% water | 0.20% | 0.58% (+0.39 ± 0.07) | 0.72% (+0.52 ± 0.06) |
| Time with no water left | 0.02% | 0.06% (+0.04 ± 0.01) | 0.07% (+0.05 ± 0.01) |
| Deaths per 1,000 cat-days | 22.1 | 24.1 (+2.0 ± 2.1) | 23.2 (+1.1 ± 1.1) |
| Starved per 1,000 cat-days | 2.6 | 4.2 (+1.7 ± 1.4) | 2.7 (+0.2 ± 0.9) |
| Died of thirst, all games | 1 | 1 | 0 |

Long trips are rarer, but the very longest, over 400 px, were rare before and did not clearly fall. The average distance
fell partly because cats now drink more often when already at the water. Cats run low more often, which is the clearest
cost. Deaths did not clearly change.

**Limits:** every game had one plan and bowls that people filled, and cats caught under one prey a day. So these games say
little about cats that live on prey. The 32-map test covers more kinds of places.

## What came of it

2026-12-31: built as chosen. The 32-map test gave opposite signs for starving on two versions of the simulator: a rise on
the older one, and a fall on the newest, which has the fix for cats stuck at water. So neither is taken as an effect of
this change. The numbers are in `notes/2026-12-31-drinking-in-passing.md`.

One fresh Claude reviewed this note before the test finished. It found that two trial games had ended early, which made
deaths look lower than they were; that the distances ignored how often cats drink; and that the note left out the later
search for water, the doubling in heat, and the longer time spent dry. All were corrected. This is Claude checking
Claude and does not replace a review by Cho.
