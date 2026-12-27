# Feeding by colony size explains part of why neutering got weaker

**Why.** Isolated Old city colonies were nearly gone after 20 years with 40 or 50%
of the intact adults neutered every half year on the Dec 22 version (6c9dea9),
but most survived on 60f6c74 (`notes/2026-12-26-neutering-old-city-rerun.md`). The
guess was that caretakers, who now feed by colony size
(`notes/2026-12-24-feeding-by-colony-size.md`), keep them going. Cho asked for a
test. The simulator does not change.

**What ran.** 18 isolated Old city maps on a test copy of 60f6c74 in which
caretakers always put out a normal fill: 0, 40 and 50% every half year, seeds 1001
to 1006, 4 untreated years and then 20 with neutering. Runs and all numbers:
`results/neutering-old-feeding-2026-12-27/`.

**Result.** All cats in the last 5 years as a percentage of the same maps
untreated (± jackknife standard error, 6 maps), and how many of the 6 colonies
still had an intact female on the last day:

| Neutered every half year | Dec 22 version | Old feeding rule | Today's rule |
|---|---|---|---|
| 40% | 9 ± 3% (0 of 6) | 67 ± 20% (4 of 6) | 74 ± 15% (5 of 6) |
| 50% | 4 ± 3% (0 of 6) | 13 ± 11% (1 of 6) | 57 ± 17% (5 of 6) |

- **At 50%, feeding looks like the main cause.** The old rule lowers what is left
  by 44 ± 20 points and brings it within 9 ± 12 points of Dec 22. This is just over 2
  standard errors, so it is likely, not certain.
- **At 40%, feeding does not explain it.** The old rule changes little (-7 ± 25
  points), and 58 ± 21 points more are left than on Dec 22. Some other change must
  matter too. It could be days twice as long in ticks, longer cat flu immunity,
  the limit on cats sharing a spot, scared birds landing again or one of the bug
  fixes in between. None was tested here.
- **Colony size without neutering:** 128 ± 6 cats with the old rule, 158 ± 9 with
  today's and 107 ± 4 on Dec 22. So feeding also accounts for part of the growth,
  not all of it.

**How feeding could do it.** Today a caretaker who sees 88 or more cats in a week
puts out 1.5 times a normal fill, and one who sees 30 puts out 0.61 times. A large
colony gets more food than before, so it starts neutering with more cats and more
kittens grow up (at 50%, 19 a year against 9 with the old rule).

**Limits.** Each colony either survives or dies out, so averages over 6 maps are
rough, and an effect of 40 points at 40% could have been missed. Only isolated
colonies were run. This says what changed in the simulator, not which rule is more
realistic: feeding by colony size rests on a survey (Gunther et al. 2016).

**Checks.** The changed line is the only difference between the two pages, and the
multiple stayed at 1 in the copy over a 40-day run while today's page went from 0.60
to 1.40. The first 4 years are identical at all 3 rates on every map. The share
neutered per round came out at 39.9 and 48.7%.

These results were produced with AI help and are under review.
