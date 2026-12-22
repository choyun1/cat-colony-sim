# Pregnancy and heat no longer pause during sleep

The note is `notes/2026-12-22-pregnancy-during-sleep.md`. The "before" is
`results/caretaker-rounds-2026-12-22/default-after.jsonl` (commit 9f2c866).

- `default-after.jsonl`, `compare-default.txt`: the fix with `BREED` 1.5,
  the version in the pull request. 32-map Default test (4 landscapes x
  seeds 1001 to 1008 x 6 years). The "before" of the next change.
- `breed-6.jsonl`, `compare-breed-6.txt`: the fix alone, with `BREED` left
  at 6. Same 32 maps.
- `tune-breed-1.2.jsonl`, `-2`, `-3`: 8 maps (seeds 1001 and 1002) x 3 years
  each, used to choose the value.
