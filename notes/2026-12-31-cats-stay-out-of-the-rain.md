# Cats stay out of the rain (2026-12-31)

Written with AI help and under review. The design, with its sources, is
`docs/design/cats-in-rain.md`. This builds its options 1C, 2B, and 3B. Claude made that
choice, not Cho, who had asked that wet cats seek cover.

## What changed

- **Sooner in heavy rain.** A cat in the open goes for cover when its energy is over 45
  minus 20 times the rain's strength (0 to 1), so over 25 in a storm. It was over 45 in
  any rain. It keeps to the place it picked while there is room.
- **It waits there** until the rain stops and its coat is mostly dry (wetness 0.35 or
  less). It does not wait if it is hungry, if it is thin and not yet full, if it is a
  kitten still following its mother, or if it has a nest.
- **Perches do not count as cover,** because a cat on one still gets wet. In rain, cats
  do not climb one by day, nap on one, or pick one as a bed.

Feral cats rested more in wet weather (Harper 2004). The energy numbers are guesses.

## Time under cover

These are 8 maps for one year (`tools/cats-in-rain.mjs`), on the version with the change
to drinking. Values are shares of cats' time, and changes are paired by map, ± standard
error.

| Measure | Before | After | Change |
| --- | --- | --- | --- |
| Under cover while it rains | 59.0% | 74.0% | +15.0 ± 3.5 points |
| Under cover in heavy rain | 63.9% | 79.7% | +23.8 ± 9.3 points |
| Under cover in dry weather | 49.6% | 51.9% | +2.3 ± 0.8 points |

The change in heavy rain is averaged over the maps' own differences, so it is not the
difference of the two shares. Time with a wet coat did not clearly change (2.6% to 2.7%,
+0.1 ± 0.4 points).

## 32-map Default test

Changes are after minus before, paired by map, ± standard error. Both versions are from
before the change to drinking (pull request 182), and the test was not repeated with it.

| Measure | Before | After | Change |
| --- | --- | --- | --- |
| Cats, average over the run | 97.0 | 94.9 | -2.1 ± 3.5 |
| Cats at the end | 92.5 | 101 | +8.7 ± 6.4 |
| Kittens born | 562 | 536 | -26 ± 18 |
| Share of deaths from starvation | 0.183 | 0.166 | -0.017 ± 0.012 |
| Share of deaths from predators | 0.214 | 0.227 | +0.013 ± 0.011 |
| Food eaten by bowl raiders | 9,426 | 10,608 | +1,182 ± 511 |

Of 26 measures, only the food eaten by raiders moved by 2 standard errors or more. With
26 measures about one would do so by chance. It could also be real, because bowls stand
uneaten for longer while cats wait. That was not tested.

## Trapping in the game

Clowder City uses this simulator, and trapping there depends on cats coming to traps.
These are 24 streets, the first 20 days, with a scripted player, also from before the
change to drinking.

| Measure | Before | After |
| --- | --- | --- |
| Catches per 3 hours a trap is open, in rain | 0.336 | 0.250 |
| Catches per 3 hours a trap is open, in dry weather | 0.378 | 0.355 |

- In rain that is 29 catches in 259 open hours before, and 20 in 240 after. These are
  too few to say how large the drop is.
- Catches per street fell from 10.0 to 8.75 (-1.25 ± 0.59).
- Cats neutered per street went from 8.38 to 7.83 (-0.54 ± 0.49), which is not a clear
  change.
- Nursing mothers caught fell from 31 to 16 in total.
- The numbers of cats and of cats that starved did not clearly change.

So trapping is likely to be somewhat slower in the game. Whether that is fun, or needs
something in return, has to be judged by playing.

## Other checks

- The smoke test reports `errors []`.
- The fuzz test reports `stalled` 4 times and nothing else. `main` reported 6
  (`notes/2026-12-31-drinking-in-passing.md`).
- The golden traces were recorded again, since this is a change in behavior.
