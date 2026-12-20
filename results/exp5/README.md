# v74 results (exp5): full comparison batch

Simulator: v74 as published (artifact version 74), before the v75 route fixes.
Design: 12 scenarios x 4 landscapes (Farmstead, Suburban edge, Industrial lot, Old city) x 6 seeds (2001-2006) = 288 maps, 10 sim years each.
Each scenario changes one setting from Default; maps are paired by seed and landscape (same map, same seeded chance events at the start).
This is the only full batch run on v74. The 100-map Default run for the dashboard (exp6) was never run on v74.

## Files
- comparison.txt: output of analysis/cmp.py. Default means per landscape, then each scenario minus Default, paired by seed, mean ± standard error, pooled (n=24) and per landscape (n=6). Uses the last 5 of the 10 years.
- per_map.csv: one row per map (288 rows). Metrics over years 5-10.
- runs.jsonl.gz: raw batch output, one JSON line per map, gzipped (`zcat runs.jsonl.gz` to read).

## Columns in per_map.csv
- cats, adults, kits: mean headcount over the last 5 years (seasonal snapshots).
- neut%: neutered share of adults. adMort%: adult deaths per 100 adult-years (adoption, dispersal and removal excluded). starve%: adult starvation deaths per 100 adult-years, as cmp.py computes it.
- litters/qy: litters per quarter-year. arrived/yr, removed/yr (animal control), acVisits/yr, complaints/yr.
- bully%, hider%: type shares. extinct: 1 if the colony died out.
- adDeath_<cause>_per100adYr: adult deaths by cause per 100 adult-years, computed as years[9] minus years[4]. These can differ slightly from cmp.py's starve% because cmp.py takes its 5-year window differently.
- kitDeaths_per_yr: kitten deaths and exits per year (adoptions excluded). births_per_yr.
- minCats, maxCats: over the whole run. cats_by_year: headcount at the start of each year (0-10).

## Raw jsonl gotchas
- years[i] are CUMULATIVE totals since the start. Take differences (e.g. years[9] - years[4]) for a window.
- adT is adult-time in ticks. Adult deaths per adult-year = deaths / adT x 24000 (a sim year = 24,000 ticks).
- adD and kD are adult and kitten deaths and exits by cause, including Adopted, Dispersed and Removed, which are exits, not deaths.
- seas[i] is a per-season snapshot (cats, adults, kits, neut, ty, thin, thirsty, vacant, ...).

## Known issues in these results
- Route bug (fixed in v75): cats could stall on a stream bank beside a full bowl. Suburb seed 2004 Default collapsed from it (57 -> 17 in year 3), inflating suburb starvation and making suburb scenario differences look better than they are.
- Farm seed 2003 Default crashed (caretaker quit in winter after a kitten boom, plus flu) and stayed at 5-14 cats for 9 years despite full bowls. Not a bug as far as checked; illness and car deaths kept it small.
