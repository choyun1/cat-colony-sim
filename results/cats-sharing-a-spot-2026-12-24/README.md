# A limit on cats sharing a spot, before and after

The note is `notes/2026-12-24-cats-sharing-a-spot.md`.

- `default-after.jsonl.gz`: the 32-map Default test of the new version, from
  `tools/batch.mjs`. The version before it is
  `results/feeding-by-colony-size-2026-12-24/default-after.jsonl`; sim
  behavior did not change in between.
- `compare-default.txt`: `tools/batch.mjs compare` of the two.
- `compare-details.py`, `compare-details.txt`: disease, leaving, play and
  causes of death, per adult-year or per 100, also by landscape.
- `measure-piles.mjs`, `piles-after.txt`: group sizes on the new version, 8
  maps x 6 years. `results/cat-stacking-2026-12-24/summary.txt` has the
  version before.
