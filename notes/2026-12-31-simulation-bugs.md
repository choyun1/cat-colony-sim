# Five smaller simulation bugs fixed together

Bugs 3 to 7 of the bug hunt of 2026-12-31. Made with AI help and under review. They are bug fixes, so there are no
sources for them.

**What was wrong, and what changed** (`src/sim/step.js`, `src/sim/cats.js`)

- **Food lost in the morning.** A caretaker whose bowls are raided takes 80% of the food in at dusk. In the morning the
  bowl was cut to 1,500 units of food energy, although the rounds fill it past that for a big colony or in the
  cold. Now all of it goes back.
- **Treats for cats that cannot take one.** Caretakers hand-fed cats that were asleep, in a trap, or still in the nest.
  Now only a cat that is awake, free, and out of the nest gets a treat.
- **Sleeping toms.** A sleeping tom near a queen in heat earned matings and fought over her. Now only toms that are awake
  and free do.
- **Cats with one that is away.** Cats went on courting, playing with, or grooming a cat that had been taken to the vet
  or clinic, at the spot where it had been. They now stop when it is taken. A mother bringing prey to a kitten that is
  taken away eats it herself.
- **Homes on roads.** A home beside a shed was not checked for roads or water, and a home between two spots (a kitten's,
  or an abandoned pet's) was checked only for water. Both are now checked for both.

**How often each happened.** Counters in a scratch copy, 8 maps (4 landscapes x seeds 1001 and 1002) x 2 years. "Before"
already has the fix for hurt cats and dogs (`notes/2026-12-31-hurt-cats-wake-up.md`).

| Count | Before | After |
|---|---|---|
| Treats given to sleeping cats | 1,417 of 4,142 | 0 of 3,804 |
| Treats given to cats in the nest or a trap | 28 | 0 |
| Courting credits earned by sleeping toms | 3,706 of 29,569 | 0 of 30,627 |
| Toms that fought over a queen while asleep | 201 of 1,906 | 0 of 2,092 |
| Ticks spent courting a queen that was away | 3,028 | 0 |
| Daily checks in which a cat's home was on a road | 3,273 of 41,050 | 0 of 43,883 |

Food lost in the morning was counted before the fixes only: 208,416 units over 484 of 1,215 mornings (13% of the food in
those bowls). The new smoke test part 10 puts bowls over the limit and finds none lost.

**32-map Default test** (4 landscapes x seeds 1001 to 1008, 6 years of 40 days), paired by map, mean ± standard error.
"Before" is the version with hurt cats and dogs fixed. "Main" is main with #164, so the last column is all of today's
fixes together.

| Measure | Before | After | After minus before | After minus main |
|---|---|---|---|---|
| Cats, average over the run | 98.4 | 99.3 | +0.9 ± 2.7 | +7.6 ± 3.4 |
| Adult deaths per 100 adult-years | 19.5 | 19.9 | +0.4 ± 1.0 | -0.6 ± 1.3 |
| Kitten deaths per 100 born | 60.0 | 59.9 | -0.1 ± 0.9 | -0.8 ± 1.0 |
| Deaths by starvation, per map | 59.9 | 55.4 | -4.5 ± 6.5 | +4.0 ± 6.8 |
| Litters per breeding queen per year | 1.404 | 1.392 | -0.012 ± 0.015 | not compared |

These five fixes had no measurable effect on the colony: of the 26 measures compared, only deaths from old age (0.1% of
deaths) passed 2 standard errors. All fixes of the day together raised the average number of cats by 7.6 ± 3.4,
which is 2.2 standard errors.

The results are in `results/simulation-bugs-2026-12-31/`.

**Left as they are:** sleeping cats still cannot be hit by a car, because the car check is skipped while they sleep. With no
homes on roads this matters less, though cats still slept on a road in 53 of the noon checks (73 before).
