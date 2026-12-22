# Switch from 600 to 1,200 ticks a day (2026-12-22)

`tools/batch.mjs`, 6 years, 4 landscapes x seeds 1001 to 1008.

- `default-before.jsonl`, `prey-only-before.jsonl`: main at 0c55534, 600
  ticks a day.
- `default-after.jsonl`, `prey-only-after.jsonl`: the switch, retuned.
- `default-first-try.jsonl`: 1,200 ticks a day before walking cost more energy
  (not in the sim); `compare-first-try.txt`.
- Prey-only settings: `care=false autoBowls=false adopt=false tnrMode=Off
  ac=false imm=0 dump=0 kitadopt=false`.
- `compare-*.txt`: paired comparisons (after minus before).
- `deaths-default.txt`, made by `python3 deaths.py default-before.jsonl
  default-after.jsonl`: before and after, pooled over maps. `AD` is adult
  deaths and exits by cause per 100 adult-years, `K` the same for kittens per
  100 born, `ay` adult-years.
- `one-year.jsonl`, `compare-one-year.txt`: 16 maps x 1 year with more
  measures (`probe.mjs` in `results/longer-days-check-2026-12-22/`); `b` is
  before, `z` after.

See `notes/NOTES.md`, 2026-12-22, "a day is 1,200 ticks". Under review.
