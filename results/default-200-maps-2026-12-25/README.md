# 200 maps, the batch behind the results page

50 maps on each of 4 landscapes (seeds 1001 to 1050), 10 years each, default
settings, on the simulator at 2b004ec, from:

```
node tools/batch.mjs run sim/colony.html runs.jsonl --seeds 1001-1050 --years 10
```

`runs.jsonl.gz` is compressed with gzip. The run was stopped by a two-hour time
limit after 192 maps; the same command then ran the 8 that were missing. The 32
maps that `results/scared-birds-2026-12-24/` also ran are identical through
year 6.

`compare.py` and `compare.txt`: this run against the 100 maps in
`results/default-100-maps-2026-12-24/`, paired by map.
