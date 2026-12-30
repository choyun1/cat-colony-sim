# Stress changes what cats do

Step 2 of `docs/design/cat-stress.md`; step 1 is in `notes/2026-12-30-stress-level.md`. Made with
AI help and under review.

**What changed**, as recommended in decision 4 of the design note:

- **A stressed cat (50 or more) keeps to cover.** It sleeps out of sight if there is a place
  within 250 px, stays off perches, and when it has eaten enough it hides (within 300 px, or in
  woods within 450 px) instead of going home.
- **It does not play**, and others do not start a game with it.
- **It puts off eating.** If it is not thin (body condition 0.8 or more), it looks for food only
  when its energy is 60 or less, instead of 88 (72 in quiet hours). A thin cat eats as before.
- **Stress makes cat flu easier to catch.** The chance per contact is multiplied by
  (0.7 + stress / 100) / 1.04, so a cat at 100 is 2.4 times as likely to catch it as one at 0. The
  1.04 keeps a cat at the average level (34) at 1. Kittens not yet weaned are not affected.

Leaving, fighting, breeding and hunting for fun do not depend on stress. The code is in
`src/sim/decisions.js`, `movement.js` and `disease-and-life-cycle.js`, with the numbers in
`stress.js`. The help text, the dashboard and the cat's panel ("Stressed, keeping out of sight")
say so.

**Sources** (read as abstracts or summaries; links in the design note). Hiding and less play:
Carlstead et al. 1993. Eating less: Tanaka et al. 2012, Stella et al. 2011. Illness: Gourkow et
al. 2014 (2.4 times). All are studies of cats in shelters or laboratories. The threshold of 50,
the energy of 60 and the distances are guesses.

**Result for the colony**, 32 maps x 6 years (4 landscapes x seeds 1001 to 1008), paired by map,
mean ± standard error:

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 90.9 | 93.4 | +2.6 ± 3.7 |
| Adult deaths per 100 adult-years | 22.2 | 21.4 | -0.7 ± 1.3 |
| Adults starved per 100 adult-years | 4.5 | 4.3 | -0.2 ± 0.5 |
| Adults that left per 100 adult-years | 23.4 | 21.9 | -1.5 ± 1.8 |
| Kitten deaths per 100 born | 61.9 | 61.4 | -0.5 ± 0.9 |
| Cat flu cases per cat per year | 0.58 | 0.57 | -0.01 ± 0.02 |
| Games of tag per cat per year | 93 | 86 | -7 ± 3 |
| Average stress | 33.7 | 34.0 | +0.3 ± 0.5 |
| Time stressed | 12.2% | 11.9% | -0.3 ± 0.8 |

Only play changed measurably. Cat numbers, deaths and starvation did not, though a loss of
up to about 5 cats is not ruled out.

**Result for stressed cats.**

- **Cat flu moved toward them.** Over the 32 maps, stressed cats caught it 1.20 times per 100
  healthy cat-days and calm ones (under 25) 1.05 times. Map by map the difference is
  0.17 ± 0.06. A smaller run (8 maps, 2 years) with both versions had it the other way round
  before: 1.41 for stressed cats and 1.77 for calm ones.
- **They no longer play**: 0.04% of their time, from 0.39% (same 8 maps).
- **They hide a little more**: 69% of their rest is out of sight, from 64% (same 8 maps). Most cats
  already rested out of sight, so this effect is small.
- **They run on less energy**: 48 on average, from 52, and are thin 11% of the time, from 8% (same
  8 maps). Fewer of them eat until full. Starvation in the whole colony did not rise.

**What limits it.** The 8-map figures are pooled without a standard error. Kitten and adult cat flu
are not separated.

**Checks.** A behavior change, so the replay check cannot match and new traces were recorded. The
fuzz test reports `stalled` 3 times (5 before), the known kind.
