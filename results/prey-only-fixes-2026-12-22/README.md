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
- `default-final.jsonl`, `prey-only-final.jsonl`: 32 maps with the final
  version (bonus scaled by hunger, final rush 2.4 times walking speed). The
  8 fed Old city maps are the same runs as
  `old-city-hungry-chase-bonus-fast-rush.jsonl`; the final page gave the
  same result on the one seed rerun (1001).
- `compare-final.txt`: the final version against the "before" batches.
- `default-merged.jsonl`, `prey-only-merged.jsonl`: 32 maps with the final
  version merged with main at c92d976. `prey-only-main.jsonl`: that main
  without the fixes. `compare-merged.txt` compares them; the fed "before"
  batch is `results/replacement-tom-age-2026-12-22/after.jsonl`.
