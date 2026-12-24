# Lost files

[HANDOFF.md](HANDOFF.md) describes scripts and data from an earlier session
that did not survive. None of these are in the repository, and none should be
recreated from guesswork:

- `tools/`: `batch_scenarios.js`, `loaderr.js`, `diag/*.js`.
- `analysis/`: `msum_all.py`, `aggregate.py`, `agg3.py`.
- `results/`: `exp4/` (v73) and `ftAJ/` (the v74 32-map Default baseline).
- `dashboard/index.html` and `dashboard/experiments_data_v73/`.
- The earlier entries of `notes/NOTES.md`.

Some have replacements, which are new scripts or new runs and not copies of
the originals:

- `make_fuzz.py`, `ui4.js`, `fuzz.js` and `replay.js`: replaced on 2026-12-20
  by `make-test-page.mjs`, `smoke.mjs`, `fuzz.mjs` and `trace.mjs` in `tools/`.
- `batch_default.js` and the paired comparison in `cmp.py`: replaced on
  2026-12-21 by `tools/batch.mjs`. Its output format differs; see its header.
- The dashboard: replaced on 2026-12-24 by a new page, `dashboard/index.html`,
  built by `tools/build-results.mjs` (`docs/design/results-dashboard.md`).
- The `ftAJ/` baseline: version 74 was run again on 32 maps on 2026-12-21, in
  `results/v74-vs-current-2026-12-21/v74.jsonl`.
