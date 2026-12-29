# 200 maps, the batch behind the results page

50 maps on each of 4 landscapes (seeds 1001 to 1050), 10 years each, default
settings, on the simulator at 1590f57, with `tools/batch.mjs`.

**142 of the 200 maps were run; the other 58 are copied from
`results/default-200-maps-2026-12-28/`.** The new version differs only from the
moment a caretaker leaves, so a map where none left is the same in both. This was
checked on 4 such maps, one per landscape, rerun for 10 years, and on all 19 of
them in the 32-map test, over 6 years: every one was identical.

- `runs.jsonl.gz`: one line per map, compressed with gzip.
- `compare.py` and `compare.txt`: this run against
  `results/default-200-maps-2026-12-28/`, paired by map.
- `late-years.py` and `late-years.txt`: the change from year 6 to year 10, and the
  years after a departure, before and after the handover.
