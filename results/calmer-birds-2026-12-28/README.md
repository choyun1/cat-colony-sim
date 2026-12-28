# Calmer and more numerous birds, before and after

The note is `notes/2026-12-28-calmer-more-numerous-birds.md`. "Before" is
`main` at 3b49ae1.

- `default-after.jsonl.gz`: the 32-map Default test of the new version, from
  `tools/batch.mjs`. It ran on a patched copy of the built page; one map rerun
  on the committed page gave identical output. The version before it is
  `results/mothers-eat-first-2026-12-27/default-after.jsonl.gz`.
- `compare-default.txt`: `tools/batch.mjs compare` of the two.
- `rates.txt`: deaths by cause and cat numbers, by landscape, from
  `results/mothers-eat-first-2026-12-27/rates.py`.
- `small-tests/`: the 8-map tests that found the cause and the change.
