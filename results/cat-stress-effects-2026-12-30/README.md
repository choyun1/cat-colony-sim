# What stress changes, before and after

The note is `notes/2026-12-30-stress-effects.md`. 4 landscapes x seeds 1001 to 1008, 6 years,
default settings.

- `default-after.jsonl.gz`: the 32-map Default test with stress changing behavior. Its "before"
  is `results/cat-stress-levels-2026-12-30/levels.jsonl.gz`.
- `batch-stress.mjs`: the copy of `tools/batch.mjs` that made it. It also needs `outOfSightAt`
  added to the test hook in `tools/lib/test-page.mjs`.
- `summary.txt`: made by `eff.py` (paired differences ± standard error), `does.cjs` (what cats do
  by stress: calm under 25, middle, stressed 50 or more) and `flu.cjs` (cat flu, stressed minus
  calm, per map). Its last part is a smaller run of 8 maps for 2 years with both versions.
