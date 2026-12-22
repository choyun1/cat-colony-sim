# Toms on the map father kittens (2026-12-22)

The 32-map Default test (`tools/batch.mjs run`, 4 landscapes x seeds 1001
to 1008 x 6 years) before and after the fix in `breed` (`src/sim/step.js`).

- Before = `../step-split-2026-12-22/after.jsonl`: main after PR 77. Seed
  1003 was re-run in all 4 landscapes and gave the same lines (apart from
  `secs`), so the saved run was used.
- `after.jsonl`: the same code plus the fix. Both are from before PR 80
  (adopter visits); the comparison was not repeated on top of it.
- `compare.txt`: `tools/batch.mjs compare` of the two.
- `fathers.jsonl`: fathers per litter with the fix, 4 landscapes x seeds
  1001 and 1002 x 80 days (2 years). `outside`: kittens whose father is a
  tom from outside the map. `severalFathers`: litters with two or more
  fathers from the map. The counting script was a scratch one.

Read about it in `notes/NOTES.md`, 2026-12-22.
