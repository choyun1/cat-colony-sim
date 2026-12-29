# Why colonies shrink late in a run (diagnosis, 2026-12-28)

Results produced with AI help, under review. The simulator was not changed.

**Question.** In the 200-map run of 2026-12-28 (d074b33) a map has 8.4 ± 3.0
fewer cats at the end of year 10 than at the end of year 6. Why?

**Finding.** Maps where the caretaker leaves in years 7 to 10 crash; the rest do not.

| Cats, end of year 10 minus end of year 6 | Maps | Change |
|---|---|---|
| Caretaker left in years 7 to 10 | 75 | -31.6 ± 4.6 |
| Caretaker did not leave in years 7 to 10 | 125 | +5.5 ± 3.3 |
| of these, never left in the whole run | 62 | -5.0 ± 4.2 |
| of these, left only in years 1 to 6 (recovering) | 63 | +15.9 ± 4.7 |

Same change in the earlier runs: 2026-12-25 +0.1 ± 2.2, 2026-12-27 -5.4 ± 2.9.
Never-left maps, all three runs together: -3.6 ± 2.2 (191 maps; the runs share
seeds, so this error may be too small).

**Check.** `caretaker-stays.jsonl`: 16 maps with a departure (the first 4 seeds
per landscape), rerun for 10 years on the same page with both departure chances
set to 0. The random draws are the same, so each pair is identical until the
caretaker leaves. Yearly average cats, left minus stayed: -13.8 ± 4.4 in the
year of leaving, -25.2 ± 8.5 the year after, -3.0 ± 10.9 the next. Whole-run
average: +5.5 ± 5.2 with the caretaker staying (not clear on 16 maps).

**Limits.** Departures come at a steady rate (about 0.1 a year per map), so
they predict a lower level, not an endless decline. The share of maps hit in the
last 4 years is flat from year 4 (34 to 38%). A small extra drift is not ruled out.

**Files.** The scripts and the 16 reruns named above are in the project's files
(`diagnostics/late-shrinking-2026-12-28/`), not in this repository.
