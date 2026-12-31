# Hurt cats wake up, and a dog comes before food

The result is in `notes/2026-12-31-hurt-cats-wake-up.md`. Made with AI help and under review.

`default-after.jsonl.gz` is the 32-map Default test (`tools/batch.mjs run`) with the change. "Before" is
`results/exploring-trips-finish-2026-12-31/default-after.jsonl.gz`. `compare.txt` holds `tools/batch.mjs compare` on the
two, then the extra measures printed by `more.py`.

`counters-before.jsonl` and `counters-after.jsonl` count how often each bug happened, on 8 maps of 2 years, in a scratch copy
of the simulator with counters added. "Before" is main at 7bd5401. The counting code is not kept here.
