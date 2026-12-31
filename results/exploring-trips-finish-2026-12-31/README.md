# Exploring trips: why they rose, and letting them finish

The result is in `notes/2026-12-31-exploring-trips-finish.md`. Made with AI help and under review.

**The 32-map test.** `default-after.jsonl.gz` is `tools/batch.mjs run`, 4 landscapes x seeds 1001 to 1008, 6 years,
default settings, with the change. "Before" is `results/cats-away-are-safe-2026-12-30/default-after.jsonl.gz`, made by the
version just before it; 16 of its maps were run again for a year and every counter came out the same. `compare.txt`
is `tools/batch.mjs compare` on the two.

**The trips themselves.** The `trips-*` files are 4 landscapes x seeds 1001 to 1004, 1 year each, made by `probe.mjs` (a
copy of `tools/batch.mjs` that also follows each trip) on pages made by `make.py` and `make2.py`. `sum.py` and
`pair.py` print the tables. The scripts are one-off and their paths point at `/tmp`.

| File | Version |
|---|---|
| `trips-A600` | deff800, a 600-tick day |
| `trips-B1200` | b751270, a 1,200-tick day, retuned |
| `trips-C1200_fullhunt` | b751270 without the rule that fed cats hunt less (`FED_HUNTING` at 1) |
| `trips-D600_fedless` | deff800 with that rule at 0.1 |
| `trips-3C1200_dec30` | `C1200_fullhunt`, with a choice every 30 ticks instead of 15 |
| `trips-Nnow`, `trips-Onow_fullhunt` | 4c14b1e, with and without the rule |
| `trips-5final` | 4c14b1e with this change |
