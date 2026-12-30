# Stress effects that build up gradually, before and after

The design note is `docs/design/gradual-stress.md`, the result is in
`notes/2026-12-30-gradual-stress.md`. 4 landscapes x seeds 1001 to 1008, 6 years, default settings.

- `default-before.jsonl.gz`: main at 30a26db. `default-after.jsonl.gz`: with this change.
- `batch-stress.mjs`: the copy of `tools/batch.mjs` that made them. To run it, put it in `tools/`
  and add `outOfSightAt` to the test hook in `tools/lib/test-page.mjs`.
- `summary.txt`: `python3 eff.py before.jsonl after.jsonl` on the unzipped files.
- `check-table.mjs`: works out the table in the design note without the simulator's code.
- `fixed-80-and-20/`: the earlier test with every weaned cat's stress held at 80 or at 20, 32 maps x
  2 years, on the version before this change. `test-copy.patch` is what was changed for it,
  `batch-fixed.mjs` ran it and `an.py` made its `summary.txt`.
