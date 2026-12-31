# A batch file holds only maps made in the same way

Ticket #163. Made with AI help and under review. Only scripts, tests, and CI changed: the simulator page is the same
file as before, so nothing about how cats behave has moved.

**The problem.** Both batch scripts skip maps that are already in the output file, so that an interrupted run can be
resumed. `tools/batch.mjs` checked only the simulator's version when it did so (notes/2026-12-31-cat-count-and-batch-version.md),
and `tools/steady-neutering.mjs` checked nothing. For example, 16 maps of 6 years and 16 of 10 years could end up in
one file, and an average over that file would mix the two.

**What changed.** Before running anything, each script compares every line of the file with what it is about to run. If
anything differs, it stops, leaves the file as it was, and names each difference:

```
Error: runs.jsonl has maps made in another way, so nothing was run:
  settings: the page's defaults in the file, imm=0 in this run
  years_run: 6 in the file, 10 in this run
Write to a new file, or run with what the file was made with.
```

- `batch.mjs` compares the version, the settings changed with `--set` (in any order), and the number of years.
- `steady-neutering.mjs` compares the version, the settings of each map's condition, `--warmup`, `--years`,
  `--keep-rank`, and `--rehoming`. It now saves the version and `rehoming` on each line. More rates, conditions,
  landscapes, or seeds can still be added to a file, because each line says which of those it has.
- The shared code is in `tools/lib/batch-file.mjs`.
- When every map is already done, both scripts now end without opening a browser.

**What this means in practice.** A `steady-neutering.mjs` file made before today cannot be extended, because its lines
do not say which version made them. Setting a value to its default with `--set` counts as different from leaving it out.

**Checks.**

- `npm test` runs 12 new tests (`tests/batch-file.test.mjs`) of both scripts, and CI now runs them on every pull
  request. All 12 pass. On the scripts as they were before, the 10 tests that expect a refusal fail; for the version
  tests of `batch.mjs`, that is because the message has changed.
- Short real runs in the browser (`batch.mjs`: 2 Farmstead maps of 1 day; `steady-neutering.mjs`: 2 Old city maps of
  half a year): the old and new scripts saved the same data, apart from the run time and the new fields. Resuming ran
  only the missing map.
- No batch file in `results/` mixes versions, settings, or numbers of years, as far as its lines record them. Files
  made before the version was saved cannot be checked for mixed versions.
- The replay check, smoke test, and fuzz test were not run, because the page did not change.
