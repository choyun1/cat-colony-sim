# Mothers and coyotes near the nest (2026-12-22)

See `notes/NOTES.md`, 2026-12-22, "mothers now notice coyotes near the nest".

- `after.jsonl`: the 32-map Default test (`tools/batch.mjs run`, 4
  landscapes x seeds 1001 to 1008 x 6 years) with the fix.
- Before: `results/step-split-2026-12-22/after.jsonl`, which has the same
  simulation code as `main` just before the fix.
- `compare.txt`: `tools/batch.mjs compare` of the two.
- `count.jsonl`: the 24 maps other than Old city, 2 years, with the fix
  and one extra counter, `nestMovesC`, that adds 1 when a mother picks a
  new nest because "a coyote came near". The counter is not in the
  simulator. Births and nest moves match `after.jsonl` on all 24 maps.
