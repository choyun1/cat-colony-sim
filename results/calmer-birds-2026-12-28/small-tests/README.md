# Small tests: why cats kill too few birds (2026-12-28, under review)

Diagnosis only; the sim is unchanged. Each test: 8 maps (seeds 1001, 1002 on
4 landscapes) x 3 years, sim on main 3b49ae1, paired by map. Birds killed per
adult cat per year, mean +- standard error of the difference from "now".

| Test copy | Birds per cat | Change | Mice per cat |
|---|---|---|---|
| now | 5.8 | | 215 |
| before PR 116 | 9.1 | +3.4 +- 1.0 | 313 |
| now, without extra bowls | 8.9 | +3.1 +- 1.2 | 290 |
| fed cats 3x as interested in prey (FED_HUNTING 0.3) | 10.3 | +4.5 +- 1.5 | 347 |
| twice the birds landing | 10.2 | +4.4 +- 1.2 | 230 |
| birds take off at 30 px, not 60 | 13.5 | +7.7 +- 2.0 | 252 |
| half the birds land near food | 4.0 | -1.8 +- 0.9 | 223 |
| 0.3 interest and twice the birds | 20.3 | +14.5 +- 3.1 | 352 |
| 30 px and twice the birds | 27.1 | +21.4 +- 4.6 | 223 |
| 30 px, flights half as long, twice the birds | 27.6 | +21.8 +- 4.5 | 203 |

Target: 23 to 46 birds and 139 to 329 mammals per unowned cat a year (Loss 2013).
Limits: 8 maps is a small test; the 60 px, 30 px and bird arrival numbers are
guesses (the sim has no scale in meters); Old city stays at 5 to 7 birds.
Scripts: make-variants.py, birds.mjs, table.py. Without extra bowls minus
before PR 116: -0.3 +- 0.5, so the bowls alone explain the drop.
