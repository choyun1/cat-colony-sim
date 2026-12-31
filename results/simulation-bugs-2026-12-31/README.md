# Five smaller simulation bugs fixed together

The result is in `notes/2026-12-31-simulation-bugs.md`. Made with AI help and under review.

`default-after.jsonl.gz` is the 32-map Default test (`tools/batch.mjs run`) with the change. "Before" is
`results/hurt-cats-wake-2026-12-31/default-after.jsonl.gz`. `compare.txt` holds `tools/batch.mjs compare` on the two, then the
extra measures printed by `more.py` in that folder. `counters-after.jsonl` counts how often each bug happened with
the change, as described there.
