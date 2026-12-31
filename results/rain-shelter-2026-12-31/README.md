# Test of cats staying out of the rain, 2026-12-31

What these runs showed is in `notes/2026-12-31-cats-stay-out-of-the-rain.md`.

- `before.jsonl` and `after.jsonl` are the 32-map Default test, without and with the
  change. Both are on the simulator before the change to drinking (pull request 182).
  Compare them with `node tools/batch.mjs compare`.
- `cover-before.jsonl` and `cover-after.jsonl` are 8 maps for one year from
  `tools/cats-in-rain.mjs`, on the simulator with the change to drinking. Compare them
  with `node results/cats-in-rain-2026-12-31/compare.mjs`.
- `trapping.jsonl` is 24 streets of Clowder City, the game that uses this simulator, for
  the first 20 days with the scripted plan `2+mat`, once with each simulator. These are
  also from before the change to drinking.
- `trapping-script.patch` is what was added to the game's `tools/play-check.mjs` to count
  catches and open traps in rain and in dry weather.
