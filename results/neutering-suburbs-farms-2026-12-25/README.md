# Steady neutering in Suburban edge and Farmstead, 2026-12-25

- `runs.jsonl`: 144 maps on `sim/colony.html` at commit 60f6c74 (6 rates,
  isolated and with newcomers, 4 years untreated and then 20 with neutering
  every half year; the script's header describes the format):

  ```
  node tools/steady-neutering.mjs sim/colony.html runs.jsonl \
    --lands "Suburban edge,Farmstead" --seeds 1001-1006
  ```

- `summarize.py`, `summary.txt`: the numbers, beside the paper's.
- `why-died-out.mjs`, `why-died-out.txt`: a replay of the two untreated,
  isolated suburban colonies that died out.

What it means: `notes/2026-12-25-neutering-suburbs-and-farms.md`. Old city, on
an older version: `../miller-neutering-2026-12-22/`. Produced with AI help and
under review.
