# Prey-only fixes, 2026-12-22

`tools/batch.mjs`, 6 years, seeds 1001 to 1008. The "before" batches are
`default.jsonl` and `no-feeding-no-people.jsonl` in
`results/no-feeding-2026-12-21/` (one map, Suburban edge 1002 prey-only,
was rerun on the old page and matched exactly).

- `default-after.jsonl`: 32 maps, default settings, page at commit 6097413
  (the three approved fixes).
- `prey-only-after.jsonl`: same page, no feeding, no people, no newcomers
  (settings as in `no-feeding-no-people.jsonl`).
- `*-search-trips.jsonl`: trial, not in the sim: a starving cat that knows
  of no food starts a search trip 10% of the time it chooses, instead of
  resting until it dies.
- `old-city-*.jsonl`: Old city only, default settings, page variants that
  are not in the sim; `old-city-parts.txt` summarizes them.
- `compare.txt`: paired comparisons of the 32-map batches.
