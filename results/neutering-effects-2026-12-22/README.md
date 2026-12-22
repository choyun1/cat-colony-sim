# Which effect of neutering keeps colonies from shrinking, 2026-12-22

- `make-versions.py`: makes test copies of the page at commit 6c9dea9 with
  one effect of neutering turned off (energy, leaving or fighting), or all
  three. These copies are not in the simulator.
- `energy-off.jsonl`, `leaving-off.jsonl`, `fighting-off.jsonl`,
  `all-off.jsonl`: Old city, seeds 1001 to 1008, 4 untreated years and 20
  with neutering, from `tools/steady-neutering.mjs`. Each has 8 maps with
  newcomers at 30% every half year and 8 isolated maps at 20%; `all-off`
  also has 8 untreated maps with newcomers. The fighting and all-off runs
  use `--keep-rank`.
- `summarize.py`, `summary.txt`: paired by seed with the runs in
  `../miller-neutering-2026-12-22/`, which have all effects on.

What it means: `notes/NOTES.md`, 2026-12-22, "which effect of neutering
keeps colonies from shrinking". Produced with AI help and under review.
