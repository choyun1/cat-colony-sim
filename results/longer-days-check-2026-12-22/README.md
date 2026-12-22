# Check for numbers still tied to the tick (2026-12-22)

One-off scripts, kept so the check can be read or repeated.

- `stretch.py` turns a copy of `src/` in `/tmp/ld` into the test version:
  1,200 ticks a day, half speed, actions twice as long. It matches exact
  text, so it only works on the source of the commit that added it.
- `probe.mjs` runs the maps (copy it into `tools/` to run it).
- `runs.jsonl` has one line per map: `a` is 600 ticks, `b` the test version.
  The source was main at 3eb5ac8 plus this change, before PR 84.
- `compare.py runs.jsonl a b 0` makes `compare.txt`: mean of a, mean of b,
  ratio, paired difference ± SE. Names starting with `c_` are the sim's
  counters per day, `x_` averages over adults, `m_` averages over the map,
  `g_` the share of adults' time with each goal.

See `notes/NOTES.md`, 2026-12-22, "part 2". Under review.
