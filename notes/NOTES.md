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

## 2026-12-20 — Death and neighbor markers; overlay renamed

- Cho reported that death markers were hard to tell from neighbor
  markers, that the "Home ranges" overlay was unclear, and that rats
  seem to get stuck at night.
- Markers (drawing only): the Deaths overlay now draws one cross per
  death in the cause's color over a dark outline (smaller for kittens),
  instead of a filled circle. Neighbors are drawn as a small house
  badge instead of a filled circle, and are hidden while any overlay is
  on. Before, both were dark-outlined filled circles of about the same
  size (radius 5.5 for adult deaths, 4.6 for neighbors) with
  overlapping green, orange and red colors.
- Overlay (text only): "Home ranges" is renamed "Time by type", and
  its note now says what it shows. Every 120 ticks (about 5 simulated
  hours) each living cat adds one to the 20 px square it is in, in a
  separate grid per type. The grids add up from the start of the run
  and never fade, and each square takes the color of the type with
  the most marks there. It is not any one cat's home range.
- Check: seed 4, default Mix, 6 days, stepping and drawing every
  overlay every 300 ticks. The new page has no page errors, and the cat
  positions, energy, tick, death list and next random number match the
  old page exactly. No sim behavior changes.
- Rats (not changed yet): a rat checks for cats 1 tick in 3 and forgets
  in between, so a rat near home with any cat within 50 px, asleep or
  awake, shuffles back and forth 8 to 11 px from home and flickers all
  night. On 12 default maps over 8 days, rats spent 28.5% ± 2.8% (mean
  ± SE across maps) of their night out of the nest pinned this way. A
  fix changes sim numbers and waits for Cho's go.

## 2026-12-20 — test harness: golden traces, smoke test, fuzz test

New scripts, written from scratch (not recreations of the lost ones); see
each file's header for exactly what it does. No changes to
`sim/colony.html`.

- **Golden traces** (`tools/trace.mjs`, cases in `tools/trace-cases.mjs`,
  traces in `tests/golden/traces.json`). 32 cases: every landscape and
  climate, the starting mixes, TNR modes, caretaker experiments, Noki and
  Meko, small and large colonies, a 2 x 2 map, toggle groups off; most run
  40 days (1 year). At day 0 and every 5 days each records a SHA-256 hash
  of the full state (S, the map globals, P) and the count of random draws.
  Recorded from the v75 candidate (commit 064a96b) in 157 s with 4
  workers.
  - Rerun on the same file: all 32 cases identical (178 s). This is the
    replay determinism check.
  - After the drawing-only PR 4: all 32 identical.
  - Sensitivity: changing one coefficient by one bit (the 0.01 in the
    wetness update, to 0.010000000000000002) fails all 32 cases at day
    5. v74 fails 20 of 32 at day 5 (its routing differs); the other 12
    maps never hit the routing cases the fixes changed within the year.
    Changing BREED by one bit failed none: it only enters a comparison
    with a random draw, which one bit did not flip in 40 days. So the
    traces catch any change to a stored value, not every change to code.
- **Smoke test** (`tools/smoke.mjs`): every landscape with drawing on,
  every toggle, climate, TNR mode, mix and overlay button, Skip 10 days.
  Result: `errors []`. It also runs 3 days twice on two maps, once paused
  and once drawing the map, panels and charts after every tick: the state
  hashes are equal, so drawing does not change the simulation.
- **Fuzz test** (`tools/fuzz.mjs`, 16 random-settings runs of 20 days,
  fuzz seed 1). Result on the v75 candidate:
  - `non-finite`, 313 daily checks: a cat's `hs` becomes NaN. **Bug,
    not fixed:** `c.hs` holds two different things. `noteWin` uses it as
    the harassment score, a number (v74 range shift), and a cat that
    catches a mouse or rat stores its hunting spot there as an array
    `[x, y, strength]`, overwriting any harassment score. A cat with a
    hunting spot that then loses a
    contest gets `array * number = NaN`, so its harassment score (and
    `hsM`) is NaN from then on and it can never be pushed out; a
    harassed cat whose `hs` is a number has no hunting spot (`c.hs[2]`
    is undefined). Also `c.hs *= .3` at a move-off turns an array into
    NaN. How often this changes outcomes is not measured. A fix (two
    names) changes sim numbers and waits for Cho's go.
  - `stalled`, 24 daily checks: a thin cat (body condition below 0.8)
    stays within 20 px of one spot for 3 days in a row. Not yet
    diagnosed; it may be real (stuck cats) or a check that is too
    strict (thin cats resting).
  - Removed as false alarms while writing the checks: energy below 0
    (fights, cars and births subtract energy after a cat's own update,
    which turns any deficit into body condition next tick), and cats
    sitting still while well fed or while nursing.

## 2026-12-20 — fix: hunting spot and harassment score shared `c.hs`

- **Change:** the hunting spot (where a cat last caught a mouse or rat,
  `[x, y, strength]`) now lives in `c.huntSpot`. `c.hs` is only the
  harassment score that drives the v74 range shift (Bradshaw 2012 ch. 8;
  Devillard et al. 2003). Before, both used `c.hs`: a catch overwrote the
  harassment score with an array, and a lost contest by a cat holding a
  hunting spot turned its score into NaN, so it could never be pushed
  out. Three lines change, plus a comment. Cho said go ("fix the bug").
- **Paired comparison** (scratch script, not kept): Default settings, 4
  landscapes x seeds 1001 to 1008 = 32 maps, 80 days (2 years) each,
  before (PR 5 base, v75 candidate) vs after, same seed. Mean per map,
  difference after minus before ± SE across the 32 pairs:
  - range-shift moves (`S.pushMoves`): 5.8 -> 19.3, +13.5 ± 1.6. The
    v74 behavior now works as written.
  - cat-days with a NaN harassment score: 319 -> 0.
  - living cats at day 80: 50.4 -> 48.0, -2.4 ± 1.7 (not distinguishable
    from zero). By landscape: farm +1.0 ± 2.4, suburb -4.6 ± 3.3,
    industrial -6.9 ± 3.6, old city +1.0 ± 3.9 (8 pairs each).
  - births over 2 years: 96.8 -> 89.1, -7.7 ± 2.7. Deaths (excluding
    exits): 81.6 -> 76.8, -4.8 ± 2.5. Mice and rats caught: no clear
    change (+23 ± 46 and -0.9 ± 2.4).
  - Why births drop is not checked; a guess is that more cats now move
    to the colony's edge, farther from mates and food.
  - Limits: 2 years, not the 6-year 32-map test (batch tools not
    rebuilt), and run before the rat fix (PR 6) was on main.
- **Checks:** trace check failed at day 5 in all 32 cases, as expected,
  and traces were re-recorded. Smoke test: `errors []`. Fuzz test
  (16 x 20 days, seed 1): the `c.hs` NaN is gone. `non-finite` still
  fires 87 times for a different, older bug: `S.hum[i].age` is NaN for
  some people because the step code does `++h.age` on a person created
  without an `age` field, so that person's visit time-out
  (`h.age > ADULT` or `> 2400`) never triggers. Not fixed; it needs
  Cho's go. `stalled`: 42 (24 before), still undiagnosed.
