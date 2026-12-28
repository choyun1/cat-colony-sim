# Suburbs with newcomers do not clearly shrink with neutering, on 24 maps

**Why.** With half the intact adults neutered every half year, suburbs with
newcomers kept 67 ± 6% of their cats on version 60f6c74, as in Miller's model (68%),
but 104 ± 8% on 3f39e7e (`notes/2026-12-27-neutering-three-landscapes.md`). Both
used 6 maps, too few to settle it. Cho asked for more. The simulator does not
change.

**What ran.** 36 maps of Suburban edge on 3f39e7e: seeds 1007 to 1024, untreated and
at 50%, 4 untreated years and then 20 with neutering. With the 6 seeds already run
that makes 24 pairs. Runs and all numbers:
`results/neutering-suburbs-24-seeds-2026-12-28/`.

**Result.** Averages over the last 5 years (± standard error, paired by seed):

| | Untreated | 50% neutered | Difference | Left, % of untreated |
|---|---|---|---|---|
| All cats, 24 maps | 93.1 ± 5.8 | 86.3 ± 5.6 | -6.8 ± 6.8 | 93 ± 7% |
| All cats, the 18 new maps alone | 94.9 ± 7.1 | 84.5 ± 6.3 | -10.4 ± 8.8 | 89 ± 9% |
| Adults, 24 maps | 60.8 ± 3.6 | 79.4 ± 5.3 | +18.6 ± 5.4 | 131 ± 10% |

- **No clear drop in the number of cats.** A small one is possible: about 80 to 107%
  is within 2 standard errors. 14 of 24 maps had fewer cats with neutering.
- **It does not match Miller's 68%**, which is 3.4 standard errors away on 24 maps and
  2.4 on the new maps alone. The new maps matter most here, because the first 6 are
  what raised the question.
- **There are more adults and fewer kittens.** Births fall from 135 to 26 a year, but
  adult deaths fall from 30.6 to 16.5 per 100 adult-years, and adults leaving from
  68.9 to 16.2.

**What is not settled.** Whether suburbs really shrank on 60f6c74 or its 6 maps were a
lucky draw. The gap to 24 maps now is 26 ± 9 points, which points to a change in the
simulator, but a standard error from 6 maps is rough. Only more maps on that older
version could tell, and it is no longer in use.

**Limits.** One rate, one landscape, 20 years against the paper's 50. This compares
two models and is not evidence about real cats.

**Checks.** The first 4 years are the same with and without neutering on all 18 new
seeds. The share neutered per round came out at 50.5%.

These results were produced with AI help and are under review.
