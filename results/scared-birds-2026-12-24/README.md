# Scared birds that land again, before and after

The note is `notes/2026-12-25-scared-birds-land-again.md`.

- `default-after.jsonl.gz`: the 32-map Default test of the new version, from
  `tools/batch.mjs`. The version before it is
  `results/cats-sharing-a-spot-2026-12-24/default-after.jsonl.gz`. It ran on a
  test copy; the version in `src/` gives the same results on 4 maps x 1 year.
- `compare-default.txt`: `tools/batch.mjs compare` of the two.
- `birds.mjs`: follows every bird and counts how its visit ends. `summary.py`
  sums up its output: `after-pile-fix.txt` (before this change) and
  `lands-nearby.txt` (after), 8 maps x 3 years each.
- `studies.md`: what studies say about fed cats and birds, and how much of each
  was read.
