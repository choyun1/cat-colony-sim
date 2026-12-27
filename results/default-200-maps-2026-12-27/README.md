# 200 maps, the batch behind the results page

50 maps on each of 4 landscapes (seeds 1001 to 1050), 10 years each, default
settings, on the simulator at c1a6829, from:

```
node tools/batch.mjs run sim/colony.html runs.jsonl --seeds 1001-1050 --years 10
```

`runs.jsonl.gz` is compressed with gzip. The run was stopped by a two-hour time
limit after 172 maps; the same command then ran the 28 that were missing. The 32
maps that `results/mothers-eat-first-2026-12-27/default-after.jsonl.gz` also ran
are identical through year 6.

`compare.py` and `compare.txt`: this run against
`results/default-200-maps-2026-12-25/`, paired by map.
