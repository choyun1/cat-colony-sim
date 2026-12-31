# Hurt cats wake up, and a dog comes before food

Bugs 1 and 2 of the bug hunt of 2026-12-31. Made with AI help and under review.

**Sleeping cats slept through being hurt.** A sleeping cat woke for a hungry coyote, a person, or another cat getting
up, but not for a raccoon, a dog, or a wound. A raccoon fights any cat within 11 px every 6 ticks, so it could hit
the same sleeping cat again and again. The help text says a raccoon wounds a cat that "won't give way", which a
sleeping cat never had a chance to do.

**A cat going to a person ignored a dog.** Each tick a cat looked for people first, and checked for dogs only if it was
not already reacting to a person. A cat on its way to a passer-by with food went on while a dog bit it. The dog
also took such a cat for a running one, which makes a chase more likely.

**What changed** (`src/sim/step.js`, `src/sim/disease-and-life-cycle.js`)

- Being hurt, sprayed by a skunk, or driven off by a mother wakes a cat (`startleAwake`). Kittens in the nest stay as
  they are, because they cannot walk yet.
- A sleeping cat wakes for a raccoon within 13.5 px and for a dog that is after it within 60 px. These are 30% of the
  distances at which an awake cat moves away (45 and 200 px), the share the simulator already used for coyotes.
  That share is a tuning guess, with no source.
- A cat with a dog after it within 200 px runs from the dog before it reacts to any person.
- A cat going to someone for food, or waiting at a road, no longer counts as running when a dog picks a cat to chase.

**How often each happened.** Counters in a scratch copy, 8 maps (4 landscapes x seeds 1001 and 1002) x 2 years, without
and with the change. The version without it is main at 7bd5401, before exploring trips could finish (#164), so a small part of the
difference can come from that.

| Count | Without | With |
|---|---|---|
| Raccoon fights | 935 | 198 |
| of these, with a sleeping cat | 821 | 14 |
| Dog bites, deadly ones included | 135 | 34 |
| of these, on a sleeping cat | 38 | 0 |
| of these, on a cat going to a person for food | 48 | 0 |
| All injuries by other animals and cats | 3,681 | 2,373 |

**32-map Default test** (4 landscapes x seeds 1001 to 1008, 6 years of 40 days), paired by map, mean ± standard error.
"Before" is main with #164 (`results/exploring-trips-finish-2026-12-31/default-after.jsonl.gz`). "After" is
`results/hurt-cats-wake-2026-12-31/default-after.jsonl.gz`.

| Measure | Before | After | After minus before |
|---|---|---|---|
| Cats, average over the run | 91.7 | 98.4 | +6.7 ± 4.0 |
| Cats at the end | 108 | 107 | -1.7 ± 9.0 |
| Deaths by raccoons, per map | 9.9 | 2.9 | -7.0 ± 1.4 |
| Deaths by dogs, per map | 7.4 | 2.5 | -5.0 ± 1.7 |
| Deaths from fight injuries, per map | 5.0 | 3.7 | -1.3 ± 0.6 |
| Deaths by starvation, per map | 51.4 | 59.9 | +8.5 ± 4.6 |
| Adult deaths per 100 adult-years | 20.5 | 19.5 | -1.0 ± 1.3 |
| Kitten deaths per 100 born | 60.8 | 60.0 | -0.8 ± 1.1 |

Deaths by raccoons and dogs fell by about two thirds. The number of cats may have risen: +6.7 is 1.7 standard
errors, so chance is not ruled out. The total death rates did not clearly change. More cats starved, though that is
also under 2 standard errors. Average tameness rose from 0.540 to 0.571 (+0.031 ± 0.013) and the share of Bolds
from 26% to 33% (+6.3 ± 2.1 points). With 26 measures compared, one or two can pass 2 standard errors by chance.

**Not checked:** whether raccoons and dogs now kill as many cats as in real colonies. No source for that was looked for.
