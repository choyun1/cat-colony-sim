# Steady neutering in Old city, rerun 2026-12-26

- `runs.jsonl`: 72 maps on `sim/colony.html` at commit 60f6c74, the same
  version and seeds as `../neutering-suburbs-farms-2026-12-25/` (6 rates,
  isolated and with newcomers, 4 years untreated and then 20 with neutering
  every half year):

  ```
  node tools/steady-neutering.mjs sim/colony.html runs.jsonl \
    --lands "Old city" --seeds 1001-1006
  ```

- `compare.py`, `summary.txt`: Old city beside Suburban edge, Farmstead, the
  paper, and the Old city runs of Dec 22 (`../miller-neutering-2026-12-22/`,
  seeds 1001 to 1006 only).

What it means: `notes/2026-12-26-neutering-old-city-rerun.md`. Produced with AI
help and under review.
