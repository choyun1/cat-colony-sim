# 100 maps, the batch behind the results page

25 maps on each of 4 landscapes (seeds 1001 to 1025), 10 years each, default
settings, on the simulator at ecee37d, from:

```
node tools/batch.mjs run sim/colony.html runs.jsonl --seeds 1001-1025 --years 10
```

The file is compressed with gzip. The 32 maps that `results/default-2026-12-24/`
also ran are identical through year 6. This is the last batch before cats are
kept from piling up on one spot, if that change is made
(`docs/design/cats-sharing-a-spot.md`).
