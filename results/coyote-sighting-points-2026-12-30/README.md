# Fewer stress points for seeing a coyote, before and after

The result is in `notes/2026-12-30-coyote-sighting-points.md`. 4 landscapes x seeds 1001 to 1008, 6 years,
default settings.

- `default-before.jsonl.gz`: main at 8af337b. It is identical to
  `results/gradual-stress-2026-12-30/default-after.jsonl.gz` on all 32 maps (`same.py`).
- `default-after.jsonl.gz`: with this change. `points-only.jsonl.gz`: with the fewer points, but cat flu
  risk still scaled to an average stress of 34.
- `batch-stress.mjs`: made them. To run it, put it in `tools/` and add `outOfSightAt` to the test hook
  in `tools/lib/test-page.mjs`.
- `summary.txt`: `python3 eff.py before.jsonl after.jsonl` on the unzipped files. `summary-flu-scale.txt`:
  the same, from `points-only` to `default-after`.
- `probe.mjs`: a short run (3 maps x 60 days) used to check the test copy; put it in `tools/`.
