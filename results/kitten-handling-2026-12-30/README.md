# More handling from caretakers for kittens, before and after

The result is in `notes/2026-12-30-kittens-grow-up-tame.md`. Made with AI help and under review.

- `default-after.jsonl.gz`: `tools/batch.mjs run` with this change, 4 landscapes x seeds 1001 to 1008, 6
  years, default settings.
- The runs before the change are `results/coyote-sighting-points-2026-12-30/default-after.jsonl.gz`. Only text
  and names changed on main after them. Four of the maps were run again on main at 1f9a91d and came out the
  same.
- `compare.txt`: `python3 -I compare.py before.jsonl after.jsonl` on the unzipped files.
- `probe.jsonl.gz`: 3 versions x 16 maps (4 landscapes x seeds 1001 to 1004) x 2 years, made by `probe.mjs`
  (put it in `tools/`). It counts the checks, one per kitten every 10 ticks, that found a person near, by kind of
  person. `main` is 1f9a91d, `fix` is this change, and `slow` is main with the caretakers' rounds from before
  2026-12-22 put back: `CARER_WALK` 2.4, `CARER_STUCK` 80, `CARER_LOOK_EVERY` 8, `CARER_HANDS_EVERY` 40, and a
  wait (`pat` in `makeCarer`) of 30 to 90 ticks.
- `probe-summary.txt`: `python3 -I probe-summary.py probe.jsonl` on the unzipped file. Its shares and averages pool all
  kittens; its last four lines are paired by map.
