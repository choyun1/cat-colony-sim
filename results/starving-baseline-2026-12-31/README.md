# Did cats starve more after the changes of 2026-12-31?

The result is in `notes/2026-12-31-starving-baseline.md`. Made with AI help and under review.

All batches are `tools/batch.mjs run`: 4 landscapes, 6 years of 40 days.

- `main-before-thirst-seeds-1001-1008.jsonl.gz` and `-1009-1016`: `main` at e20ba48, with the smaller bugs, the stuck cats, and the
  straight road crossings, but before cats drank in passing.
- `main-with-thirst-seeds-1001-1008.jsonl.gz`: the same with cats that drink in passing. Its simulation is that of `main` at eba7f7f.
- The version before those changes (d87a149) is `results/stuck-at-water-2026-12-31/default-before.jsonl.gz` for seeds 1001 to
  1008, and `results/smaller-bugs-2026-12-31/seeds-1009-1016-before.jsonl.gz` for 1009 to 1016.
- `rates.py` prints the numbers in the note. Run it from the top folder of the repository.
