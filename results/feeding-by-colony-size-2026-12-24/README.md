# Feeding by colony size, before and after

The note is `notes/2026-12-24-feeding-by-colony-size.md`.

- `default-after.jsonl`: the 32-map Default test of the new version, from
  `tools/batch.mjs`. The version before it is
  `results/lasting-cat-flu-immunity-2026-12-22/default-after.jsonl`; the
  simulator page did not change in between.
- `compare-default.txt`: `tools/batch.mjs compare` of the two.
- `compare-food.py`, `compare-food.txt`: starvation and leaving per 100
  adult-years, and booms and busts, also by landscape and map.
- `small-before.jsonl`, `small-after.jsonl`, `compare-small.txt`: colonies
  that start with 8 cats (`--set n0=8`, seeds 2001 to 2008, 4 years, without
  Old city).
- `cats-seen.mjs`, `cats-seen.py`, `cats-seen.txt`: cats a caretaker sees in
  7 days against cats present, on the version before (16 maps x 2 years).
- `food-put-out.txt`: food put out and eaten on the new version, from
  `results/caretaker-food-today-2026-12-23/measure-food.mjs` (that folder's
  `summary.txt` has the version before).
