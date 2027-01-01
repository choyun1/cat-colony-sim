# The pace of cats' needs

What `docs/design/pace-of-needs.md` and `notes/2026-12-31-quicker-trips-and-rest.md` report. "Before" is `main` at
051aba1, unless it says otherwise.

| File | What it holds |
|---|---|
| `default-before.jsonl.gz`, `default-after.jsonl.gz` | the 32-map Default test, 6 years, of the version in the pull request |
| `before-thirst-merge-before.jsonl.gz`, `before-thirst-merge-after.jsonl.gz` | the same test without the changes for drinking and rain. Before is 5a697dd |
| `before-review-after.jsonl.gz` | the same test before the review's corrections (dogs chased cats that were on a quick trip); its before is `default-before.jsonl.gz` |
| `compare.txt` | what `tools/batch.mjs compare` says about them |
| `first-try-before.jsonl.gz`, `first-try-after.jsonl.gz` | the same test of a first version, in which a cat that is not hungry passed by every bowl. Before is 6c5c2d5 |
| `old-city-eats-nearby.jsonl.gz`, `old-city-hungry-at-75.jsonl.gz` | two corrections of the first version, tried in the old city only |
| `time-budget.mjs` | measures how adults spend their day |
| `time-budget-before.jsonl`, `time-budget-after.jsonl` | what it found on 16 maps (4 landscapes, seeds 1001 to 1004) of 40 days |
| `rain-cover-after.jsonl` | `tools/cats-in-rain.mjs`, seeds 1001 and 1002, a year; its before is `results/rain-shelter-2026-12-31/cover-after.jsonl` |
| `dog-chases.mjs` | counts dogs' chases |
| `game-probe.mjs` | goes beside Clowder City's `tools/play-check.mjs` and measures cats' days there |
| `game-24-streets.jsonl.gz` | the options as played in Clowder City, before anything was built (`variant`: base, slow, cheap, rest, trotrest) |
| `game-trapping.jsonl.gz` | the same with trapping, 12 streets |
| `game-final-24-streets.jsonl.gz` | Clowder City with the version before and after the pull request (`variant`: main, final) |
