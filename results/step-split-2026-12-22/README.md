# Speed of the step() split (2026-12-22)

The 32-map Default test (`tools/batch.mjs run`, 4 landscapes x seeds 1001
to 1008 x 6 years, 4 maps at a time in headless Chromium) on two pages
with the same behavior:

- `before.jsonl`: step.js and weather.js as they were before the split
  (main at 8e77e39), everything else as in the "after" page.
- `after.jsonl`: step() split into named functions (PRs 67, 71 and the
  per-cat loop PR).

`secs` is wall-clock seconds per map. `compare.txt` is
`tools/batch.mjs compare before.jsonl after.jsonl`: every measure is
identical (difference 0), and all 32 output lines match apart from `secs`.

Seconds per map, mean over 32 maps: 161.9 before, 92.5 after, paired
difference -69.4 ± 2.4 (SE), 1.75x faster. The two runs were made one
after the other on the same machine; the machine was slower than when
PR 29 was timed (86 s/map then), so compare the ratio, not the seconds.
