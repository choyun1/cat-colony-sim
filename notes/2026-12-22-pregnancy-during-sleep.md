# Pregnancy and heat no longer pause while a cat sleeps

**What was wrong.** Each tick, a sleeping cat's turn ends early, and the
countdown of pregnancy and of heat came after that point. So both ran only
while the queen was awake, about half the time. Pregnancy is set to 6.8 days
(17% of the 40-day year, or 62 days of a real year) and lasted 13.7 days on
average; heat is set to 0.8 days and lasted 1.6 (16 maps x 2 years).

**What changed.** `breed()` in `src/sim/step.js` is now two functions.
`heatAndPregnancy()` (heat, courting, pregnancy, birth) runs every tick,
awake or asleep. `callAndComeIntoHeat()` still runs only while awake. A
queen who gives birth in her sleep wakes up. Heat and pregnancy still pause
while a cat is in a trap or away at the vet.

After the fix all 119 pregnancies in 4 maps x 1 year lasted 6.80 days, and
heat 0.8 days.

**Breeding rate (`BREED`) from 6.0 to 1.5.** 6.0 was tuned with the bug in
place, to come near the 1.4 litters per queen per year of free-roaming cats
in North Carolina (Nutter 2004). With pregnancy at its real length it gives
2.02. Tuning runs (8 maps x 3 years): 1.35 at 1.2, 1.52 at 2, 1.76 at 3 and
2.04 at 6. I chose 1.5, on the side of slightly more cats.

A queen at full fertility in spring now waits about 3.6 weeks of the sim's
year for her next heat. `docs/SOURCES.md` gave these waits ten times too
long; that is corrected.

**32-map Default test, 6 years** (paired by map, mean ± standard error):

| Measure | Before | Fix, `BREED` 6 | Fix, `BREED` 1.5 | 1.5 minus before |
|---|---|---|---|---|
| Litters per breeding queen per year (source: 1.4) | 1.32 | 2.02 | 1.47 | +0.15 ± 0.02 |
| Kittens born per map | 339 | 534 | 390 | +51 ± 18 |
| Kittens reaching adulthood (source: about 25%) | 24.7% | 26.6% | 25.8% | +1.1 ± 0.8 points |
| Cats, average over the run | 63.9 | 76.4 | 70.5 | +6.6 ± 2.7 |
| Cats at the end | 69.2 | 71.5 | 68.6 | -0.6 ± 4.1 |

So there are about 10% more cats on average, and no clear change in how many
there are after 6 years. Of the other 21 measures, two moved by more than 2
standard errors: the most cats on any day (+7.4 ± 3.1) and the share of
Loners (-5.3 ± 2.2 points). With this many measures, one such difference is
expected by chance.

**Checks.** The golden traces are re-recorded, because behavior changed.
Smoke test: `errors []`. Fuzz test (16 runs x 20 days): only the known
`stalled` kind, 16 flags. Types, format and build checks pass.

Files: `results/pregnancy-during-sleep-2026-12-22/`.
