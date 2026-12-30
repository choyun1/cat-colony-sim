# Stress levels on 32 maps

The note is `notes/2026-12-30-stress-level.md`. 4 landscapes x seeds 1001 to 1008, 6 years,
default settings.

- `levels.jsonl.gz`: `tools/batch.mjs` output with a `stress` field added: weaned cats sampled
  four times a day. `groups` holds samples, the sum of levels, samples at 50 or more and
  samples under 20. `from` and `ease` hold summed points.
- `batch-stress.mjs`: the copy of `tools/batch.mjs` that made it (run it from `tools/`).
- `summary.txt`: averages over all samples, from `sum.cjs`. "ge50" and "lt20" are shares of
  samples. Causes are average points.
- `cmp.cjs`: averages of map averages ± standard error, and the comparison with
  `results/hunting-for-fun-test-2026-12-29/default-after.jsonl.gz`. It reports every map as
  different, but only because that test counted fun hunts under other names; every summary
  number and seasonal headcount is identical.
