# Twelve smaller simulation fixes, before and after

The note is `notes/2026-12-22-simulation-bug-fixes.md`. The "before" is
`results/pregnancy-during-sleep-2026-12-22/default-after.jsonl`.

- `default-after.jsonl`, `compare-default.txt`: the 32-map Default test
  (4 landscapes x seeds 1001 to 1008 x 6 years).
- `count-events.mjs`: the direct counts in the note (4 landscapes x 1 year,
  seed 3001, TNR off). Copy it to `tools/` and run it with a page and a
  name, such as `node tools/count-events.mjs sim/colony.html after`.
