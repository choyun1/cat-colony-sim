# 200 maps, the batch behind the results page

50 maps on each of 4 landscapes (seeds 1001 to 1050), 10 years each, default
settings, on the simulator at 3f06f86, with `tools/batch.mjs`. The note is
`notes/2026-12-30-200-map-rerun-gradual-stress.md`.

- `runs.jsonl.gz`: one line per map, compressed with gzip. On Old city 1035 one
  death is missing from the counts (see the note).
- `compare.py` and `compare.txt`: this run against
  `results/default-200-maps-2026-12-30/`, paired by map.
- `late-years.py` and `late-years.txt`: the change from year 6 to year 10 in both
  runs.
- `find-missing-cat.mjs` and `find-missing-cat.txt`: replays Old city 1035 to the
  tick where the death goes missing.
