# At most two litters per nest, before and after

The note is `notes/2026-12-25-litters-per-nest.md`. "Before" is `main` at
60f6c74.

- `default-after.jsonl.gz`: the 32-map Default test of the new version, from
  `tools/batch.mjs`. The version before it is
  `results/adopters-wade-floods-2026-12-25/default-after.jsonl.gz`.
- `compare-default.txt`: `tools/batch.mjs compare` of the two.
- `rates-by-landscape.txt`: deaths by cause, illness, shared milk and cat
  numbers by landscape, from `rates-by-landscape.py`.
- `nests-before.jsonl`, `nests-after.jsonl`: how many litters lie within 16 px
  of each other, 4 times a day, 8 maps (4 landscapes x seeds 1001 and 1002) x 6
  years, from `nests.mjs`; summary in `nests.txt`, from `nests.py`. G: litters
  within 16 px. B: litters in the same building or pile. kitG: nest kittens
  within 16 px.
- `starved-before.jsonl`, `starved-after.jsonl`: who starves, Old city, seeds
  1001 to 1008 x 6 years, from `starved.mjs`; summary in `starved.txt`, from
  `starved.py`.
