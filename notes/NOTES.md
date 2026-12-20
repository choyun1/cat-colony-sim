# Lab notebook

Running record of every version, change, test and result. Newest entries at
the bottom. Each entry: date, version, what changed and why (with sources),
what was run, and the result with ± SE where it applies.

Entries before 2026-12-19 were in an earlier copy of this file that did not
survive the move to this repository. `docs/HANDOFF.md` sections 5 to 8
summarize what they covered.

## 2026-12-19 — state at handoff

- **v74** is published (artifact version 74). Changes are listed in
  `docs/HANDOFF.md` section 5.
- **v75 candidate** (`sim/colony.html`): three routing fixes found by
  replaying the collapsed suburb map, seed 2004 (route grid edge mask, start
  and end snapping that prefers the near bank, finer route cache key when
  the first leg crosses water). The seed 2004 map no longer collapses from
  stalled cats, and the UI smoke test was clean in the old session.
- **Not yet done for v75:** fuzz test, replay determinism check, the 32-map
  Default test against the v74 baseline `results/ftAJ`. That baseline was
  lost along with the tools, so it will have to be regenerated from v74.

## 2026-12-20 — repository set up

- Added the v75 candidate as `sim/colony.html`, unchanged from the handoff
  copy (374,420 bytes, 2,478 lines). No behavior changes.
- Added `docs/HANDOFF.md`, `AGENTS.md`, `CLAUDE.md`, `README.md`,
  `.gitignore` and this notebook.
- Recovered the v74 exp5 comparison batch from files Cho uploaded and
  added it as `results/exp5/` (comparison.txt, per_map.csv, README.md,
  and the 288-line raw output gzipped from 11.6 MB to 2.3 MB as
  runs.jsonl.gz; `zcat` output is byte-identical to the upload). Its
  Default means match the handoff table (e.g. farm 29.6 cats, old city
  90.1). This is not the ftAJ 32-map baseline, which is still missing.
- Nothing was run.

## 2026-12-20 — v74 recovered; GitHub Pages

- Recovered v74 into git history (commit c4a4294, "Restore v74 as
  published"), as the baseline for the v75 route-fix test and for Pages.
  Method: the v75 candidate with its routing section replaced by the
  routing section the claude.ai artifact serves (version 74). Not
  compared byte for byte outside that section; line counts (2,468) and
  sampled lines match. A stronger check comes later: rerunning a few
  exp5 maps on it should reproduce their exp5 lines exactly.
- Added the GitHub Pages workflow. It publishes the `sim/colony.html` of
  the commit named in `.github/pages-version` (now v74), wrapped in the
  same page shell the artifact server adds (doctype, UTF-8, viewport,
  base styles) by `tools/build-pages.mjs`. Checked: the built page loads
  in headless Chromium in standards mode with no page or console errors
  over 6 s, and draws the map. No sim behavior changes.
- Decisions for the module refactor are recorded in
  `docs/design/refactor-and-pages.md`.
