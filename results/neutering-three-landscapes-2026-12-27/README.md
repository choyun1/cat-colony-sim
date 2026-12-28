# Steady neutering in three landscapes, rerun 2026-12-27

- `runs.jsonl`: 216 maps on `sim/colony.html` at commit 3f39e7e (Old city,
  Suburban edge and Farmstead; 6 rates, isolated and with newcomers, 4 years
  untreated and then 20 with neutering every half year):

  ```
  node tools/steady-neutering.mjs sim/colony.html runs.jsonl \
    --lands "Old city,Suburban edge,Farmstead" --seeds 1001-1006
  ```

- `compare.py`, `summary.txt`: beside the same maps on 60f6c74
  (`../neutering-old-city-2026-12-26/`,
  `../neutering-suburbs-farms-2026-12-25/`) and the paper.

What it means: `notes/2026-12-27-neutering-three-landscapes.md`. Produced with AI
help and under review.
