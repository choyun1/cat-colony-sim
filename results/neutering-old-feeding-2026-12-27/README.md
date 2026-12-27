# Neutering in Old city with the old feeding rule, 2026-12-27

- `make-version.py`: makes a test copy of the page at commit 60f6c74 in which
  caretakers always put out a normal fill, as before PR 100. The copy is not in
  the simulator.
- `runs.jsonl`: 18 isolated Old city maps on that copy:

  ```
  node tools/steady-neutering.mjs old-feeding.html runs.jsonl --lands "Old city" \
    --conditions isolated --rates 0,40,50 --seeds 1001-1006
  ```

- `compare.py`, `summary.txt`: beside the same maps with today's rule
  (`../neutering-old-city-2026-12-26/`) and on the Dec 22 version
  (`../miller-neutering-2026-12-22/`).

What it means: `notes/2026-12-27-neutering-with-old-feeding.md`. Produced with AI
help and under review.
