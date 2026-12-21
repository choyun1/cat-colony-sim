# cat-colony-sim

A browser-based, agent-based simulator of a feral (community) cat colony:
generated maps, six heritable personality types, caretakers who feed and do
trap-neuter-return (TNR), prey, predators, traffic, disease, seasons and
weather, kittens, and an in-page batch runner. It began as a hawk–dove game
theory toy and grew into a colony model grounded in the literature.

The simulator is one self-contained HTML page, `sim/colony.html`, built
from the source files in `src/` with `npm ci` (once) and `node tools/build.mjs`. Open the page
in a browser to run it, or use the GitHub Pages link below. The Google Fonts request may fail offline,
which is harmless.

- On GitHub Pages (version 74): https://choyun1.github.io/cat-colony-sim/
- Published simulator (claude.ai artifact, version 74):
  https://claude.ai/artifact/XrW26k7ThLa1qCNXrfJH5o
- Dashboard (claude.ai Dashboard artifact):
  https://claude.ai/artifact/AvESNM9EwFvTQKpq18Lwzh

## Layout

```
src/                The simulator's source, in pieces joined in order
                    (see src/README.md).
sim/colony.html     The built simulator page (do not edit by hand). The
                    v75 candidate plus later fixes, not yet published.
docs/HANDOFF.md     Handoff written 2026-12-19: how the code is organized,
                    current state, open work, literature used.
notes/NOTES.md      Lab notebook: every version, change, test and result.
tools/              Test and build scripts (Node + Playwright): golden
                    traces, smoke test, fuzz test, test page, Pages build.
tests/golden/       Golden traces: state hashes that pin the simulator's
                    behavior (see tools/trace.mjs).
AGENTS.md           Rules for AI agents and for anyone editing the code.
CLAUDE.md           Points Claude Code at AGENTS.md.
results/exp5/       v74 comparison batch: 288 maps (12 scenarios x 4
                    landscapes x seeds 2001-2006), 10 years each.
                    comparison.txt, per_map.csv, runs.jsonl.gz, README.md.
```

Planned folders, created when their contents exist:

```
tools/              Batch scripts (to be added beside the test scripts).
analysis/           Python scripts that summarize batch output.
results/            More batch results as they are run.
dashboard/          Page text for the dashboard artifact.
```

## Missing pieces

The handoff describes scripts and data from an earlier session that did not
survive. None of these are in the repo yet, and none should be recreated
from guesswork:

- `tools/`: `batch_default.js`, `batch_scenarios.js`, `loaderr.js`,
  `diag/*.js`. (`make_fuzz.py`, `ui4.js`, `fuzz.js` and `replay.js` were
  replaced on 2026-12-20 by new scripts with their own checks:
  `make-test-page.mjs`, `smoke.mjs`, `fuzz.mjs` and `trace.mjs`.
  `batch_default.js` and `cmp.py`'s paired comparison were replaced on
  2026-12-21 by the new `tools/batch.mjs`, whose output format differs;
  see its header.)
- `analysis/`: `cmp.py`, `msum_all.py`, `aggregate.py`, `agg3.py`
- `results/`: `exp4/` (v73) and `ftAJ/` (the v74 32-map Default
  baseline for the v75 route-fix test; `exp5/` is a different batch and
  does not replace it, so a new v74 baseline must be run)
- `dashboard/index.html` and `dashboard/experiments_data_v73/`
- The earlier entries of `notes/NOTES.md`

v74 itself is in the history as tag `v74`. Until the batch tools are
rebuilt, behavior changes cannot get the 32-map test `AGENTS.md` asks
for, and any such change should say so.

## Contributing

Read `AGENTS.md` first. Work on a branch, keep the simulation deterministic
(seeded `SR()`, never `Math.random` in sim code), log every change in
`notes/NOTES.md`, and open a pull request. Cho reviews and merges.
