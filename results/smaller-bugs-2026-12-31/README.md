# Smaller bugs from the bug hunt of 2026-12-31

The result is in `notes/2026-12-31-smaller-bugs.md`. Made with AI help and under review.

All batches are `tools/batch.mjs run`: 4 landscapes, 6 years of 40 days.

- `default-after.jsonl.gz` is the 32-map Default test (seeds 1001 to 1008) with the change. "Before" is
  `results/simulation-bugs-2026-12-31/default-after.jsonl.gz`. It ran before a sentence of help text was added, so its page
  hash differs from the committed page. The simulation is the same.
- `seeds-1009-1016-before.jsonl.gz`, `-after`, and `-four-fixes` are 32 more maps: main at bcfc1ec, this change, and this
  change without the rule that pregnant queens stay.
- `compare.txt` holds the comparisons, made with `tools/batch.mjs compare`, `causes.py` (adult deaths by year and cause),
  and `more.py` in `results/hurt-cats-wake-2026-12-31/`.
- `counters-before.jsonl` and `counters-after.jsonl` count how often each bug happened (`counters.mjs`), on 8 maps
  (seeds 1001 and 1002) of 2 years.
