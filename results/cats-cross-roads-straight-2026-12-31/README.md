# Cats cross roads straight

The result is in `notes/2026-12-31-cats-cross-roads-straight.md`. Made with AI help and under review.

- `default-after.jsonl.gz` is the 32-map Default test (`tools/batch.mjs run`, seeds 1001 to 1008) with the change, on
  main at 630f435. "Before" is `results/smaller-bugs-2026-12-31/default-after.jsonl.gz`, which has the same simulation as that main.
- `old-city-1009-1016-after.jsonl.gz` is 8 more Old city maps. "Before" is the Old city part of
  `results/smaller-bugs-2026-12-31/seeds-1009-1016-after.jsonl.gz`.
- `compare.txt` holds `tools/batch.mjs compare` on both, then counts made with `counts.py`.
- `road-visits-before.jsonl` and `road-visits-after.jsonl` come from `tools/road-visits.mjs`, seeds 1001 and 1002, 4 days.
