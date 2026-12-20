# cat-colony-sim

A browser-based, agent-based simulator of a feral (community) cat colony:
generated maps, six heritable personality types, caretakers who feed and do
trap-neuter-return (TNR), prey, predators, traffic, disease, seasons and
weather, kittens, and an in-page batch runner. It began as a hawk–dove game
theory toy and grew into a colony model grounded in the literature.

The whole simulator is one self-contained HTML file, `sim/colony.html`.
Open it in a browser to run it. The Google Fonts request may fail offline,
which is harmless.

- On GitHub Pages (version 74): https://choyun1.github.io/cat-colony-sim/
- Published simulator (claude.ai artifact, version 74):
  https://claude.ai/artifact/XrW26k7ThLa1qCNXrfJH5o
- Dashboard (claude.ai Dashboard artifact):
  https://claude.ai/artifact/AvESNM9EwFvTQKpq18Lwzh

## Layout

```
sim/colony.html     The simulator. Currently the v75 candidate (v74 plus
                    three routing fixes), not yet published. See NOTES.md.
docs/HANDOFF.md     Handoff written 2026-12-19: how the code is organized,
                    current state, open work, literature used.
notes/NOTES.md      Lab notebook: every version, change, test and result.
AGENTS.md           Rules for AI agents and for anyone editing the code.
CLAUDE.md           Points Claude Code at AGENTS.md.
results/exp5/       v74 comparison batch: 288 maps (12 scenarios x 4
                    landscapes x seeds 2001-2006), 10 years each.
                    comparison.txt, per_map.csv, runs.jsonl.gz, README.md.
```

Planned folders, created when their contents exist:

```
tools/              Headless test and batch scripts (Node + Playwright).
analysis/           Python scripts that summarize batch output.
results/            More batch results as they are run.
dashboard/          Page text for the dashboard artifact.
```

## Missing pieces

The handoff describes scripts and data from an earlier session that did not
survive. None of these are in the repo yet, and none should be recreated
from guesswork:

- `sim/colony.v74-published.html` (exactly what artifact version 74 holds;
  it can be recovered from the published artifact)
- `tools/`: `make_fuzz.py`, `batch_default.js`, `batch_scenarios.js`,
  `ui4.js`, `fuzz.js`, `loaderr.js`, `replay.js`, `diag/*.js`
- `analysis/`: `cmp.py`, `msum_all.py`, `aggregate.py`, `agg3.py`
- `results/`: `exp4/` (v73) and `ftAJ/` (the v74 32-map Default
  baseline for the v75 route-fix test; `exp5/` is a different batch and
  does not replace it, so a new v74 baseline must be run)
- `dashboard/index.html` and `dashboard/experiments_data_v73/`
- The earlier entries of `notes/NOTES.md`

Until the test tools are rebuilt, changes to `sim/colony.html` cannot be
checked the way `AGENTS.md` asks, and any such change should say so.

## Contributing

Read `AGENTS.md` first. Work on a branch, keep the simulation deterministic
(seeded `SR()`, never `Math.random` in sim code), log every change in
`notes/NOTES.md`, and open a pull request. Cho reviews and merges.
