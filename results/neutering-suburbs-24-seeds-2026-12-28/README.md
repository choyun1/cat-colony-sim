# Suburban edge with newcomers, 24 seeds, 2026-12-28

- `runs.jsonl`: 36 maps (seeds 1007 to 1024, untreated and 50% neutered every half
  year) on `sim/colony.html` at commit 3f39e7e:

  ```
  node tools/steady-neutering.mjs sim/colony.html runs.jsonl --lands "Suburban edge" \
    --conditions newcomers --rates 0,50 --seeds 1007-1024
  ```

- `compare.py`, `summary.txt`: these with seeds 1001 to 1006 from
  `../neutering-three-landscapes-2026-12-27/`, and the new seeds alone.

What it means: `notes/2026-12-28-neutering-suburbs-24-seeds.md`. Produced with AI
help and under review.
