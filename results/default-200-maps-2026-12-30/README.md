# 200 maps, the batch behind the results page

50 maps on each of 4 landscapes (seeds 1001 to 1050), 10 years each, default
settings, on the simulator at 7608b53, with `tools/batch.mjs`. The note is
`notes/2026-12-30-200-map-rerun.md`.

- `runs.jsonl.gz`: one line per map, compressed with gzip. On Suburban edge 1041
  one starved cat is counted twice (see the note).
- `compare.py` and `compare.txt`: this run against
  `results/default-200-maps-2026-12-29/`, paired by map.
- `late-years.py` and `late-years.txt`: the change from year 6 to year 10 in both
  runs.
