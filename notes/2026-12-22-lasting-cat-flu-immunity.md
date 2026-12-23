# Recovered cats stay partly protected from cat flu

**Why.** A check of what illness does to the colonies (32 maps x 6 years)
found that an adult caught cat flu 1.88 times a year. The cause: a cat that
recovers is immune for a quarter of a year, and after that it had no
protection at all. In a lab study, 58 cats were infected with calicivirus,
one of the main cat flu viruses, and exposed again 3 months later. Only 6
showed any signs, all of them among the 28 conventionally reared cats (Povey
and Ingersoll 1975, *Infect Immun* 11:877).

**What changed.** The quarter of a year of full immunity stays. After it, an
exposure that would infect a cat that never had cat flu makes a recovered cat
ill with chance 6/28 (21%). Otherwise it stays well, and its quarter of a
year starts again (`infectURI` in `src/sim/disease-and-life-cycle.js`). Kittens
and other cats that never had it are as easy to infect as before.

6/28 is the cautious choice, since none of the 30 specific-pathogen-free
cats in the study fell ill. Two limits: the study covers one virus, at one
point in time, and protection fades over the years, which the sim leaves out
(a vaccine still cut the signs by 63% for calicivirus and 52% for herpesvirus
after 7.5 years; Scott and Geissinger 1999).

**32-map Default test, 6 years** (4 landscapes x seeds 1001 to 1008, paired
by map, mean ± standard error; an adult-year is one adult living for one sim
year):

| Measure | Before | After | Difference |
|---|---|---|---|
| Cat flu bouts per adult per year | 1.88 | 0.58 | -1.30 ± 0.05 |
| Adult cat flu deaths per 100 adult-years | 4.3 | 1.2 | -3.1 ± 0.3 |
| Adult deaths per 100 adult-years, all causes | 24.2 | 24.1 | -0.1 ± 1.1 |
| Kitten cat flu deaths per 100 born | 26.7 | 19.0 | -7.7 ± 0.6 |
| Kittens born per map | 369 | 420 | +51 ± 15 |
| Kittens reaching adulthood (share) | 0.28 | 0.31 | +0.03 ± 0.01 |
| Cats, average over the run | 67.1 | 76.1 | +9.1 ± 2.1 |
| Cats at the end | 65.9 | 76.9 | +11.0 ± 3.4 |

So there are about 13% more cats on average, from more kittens born and
surviving. Total adult deaths do not change: other causes take the place of
cat flu, such as FeLV (+1.5 ± 0.4) and other illness (+0.8 ± 0.4). By
landscape the gain is clear in Old city (+13.1 ± 3.4) and Industrial lot
(+14.7 ± 5.9), and not in Farmstead (+3.4 ± 2.2) or Suburban edge (+5.1 ± 3.3).

Without any cat flu at all, colonies average 80.3 cats (+13.2 ± 2.5), so cat
flu still matters, mostly for kittens.

Two other changes to know about: animal control takes more cats (4.5 to 6.2
per map, +1.7 ± 0.7), and adults die a little younger (2.78 to 2.64 years,
-0.14 ± 0.07).

**Checks.** The golden traces are re-recorded, because behavior changed.
Smoke test: `errors []`. Fuzz test (16 runs x 20 days): only the known
`stalled` kind, 36 flags, as before. Types, format and build checks pass.

These results were produced with AI help and are under review.

Files: `results/lasting-cat-flu-immunity-2026-12-22/`. The full report on
illness: https://claude.ai/artifact/VnzxfbPB9FjdJ5VPPmwrPT
