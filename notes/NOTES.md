# Lab notebook

**This file is closed. Do not add to it.** Each change now gets its own file
in this folder; [README.md](README.md) says how.

Record of every version, change, test and result from 2026-12-19 to
2026-12-22, newest at the bottom.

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

## 2026-12-20 — Rats stay wary of a cat they noticed (behavior change)

- Bug: a rat checked for cats on 1 tick in 3 and forgot the answer on
  the other 2. A rat within 10 px of home with any cat within 50 px,
  asleep or awake, hid for one tick, walked out about 1.2 px for two,
  then ran 1.8 px back. It shuffled 8 to 11 px from home, flickering,
  until the cat left or dawn came. A rat whose next step was into water
  also stood at the bank until something else changed its target.
- Change (`ratStep`): a rat that notices a cat stays wary for
  `RAT_WARY` = 30 ticks (about 72 simulated minutes) after it last
  noticed one. While wary it runs home, and once within 10 px of home it
  stays hidden in its burrow. A grown rat facing an adult cat decides
  once per scare whether to stand its ground (half the time, as
  before), not on every check. A sleeping cat counts only within
  `RAT_SMELL` = 15 px; an awake one within 50 px, as before. A rat
  whose step toward a foraging spot is blocked by water picks a new
  spot.
- Sources: rats avoid cats and spend more time in burrows when cats are
  about, and cats killed 2 rats in 79 days at a New York site (Parsons
  et al. 2018, Front. Ecol. Evol. 6:146, doi:10.3389/fevo.2018.00146).
  A moving cat sets off freezing and avoidance, while a dead cat's
  smell, sound or sight did not (Blanchard, Mast & Blanchard 1975,
  J. Comp. Physiol. Psychol. 88:81-88, doi:10.1037/h0076213). Live-cat
  odor alone makes rats hide and forage less (Dielenberg & McGregor
  2001, Neurosci. Biobehav. Rev. 25:597-609,
  doi:10.1016/s0149-7634(01)00044-6). No study found compares sleeping
  and awake cats. `RAT_WARY` and `RAT_SMELL` are tuning guesses.
- Test: 12 default maps (seeds 1 to 12, Mix landscape), 8 simulated
  days each, old and new code on the same seeds. Differences are new
  minus old, mean ± SE across the 12 paired maps. Rat time near home
  with a cat within 50 px while visible, as a share of rats' night
  time out of the nest: 25.1% to 1.6% (−23.5 ± 2.5 points). Share of
  that night time spent visible (not in the burrow): 96.6% to 58.9%
  (−37.6 ± 3.7 points). Bowl food eaten by rats per map: 194.5 to 63.4
  units (−131.1 ± 24.4). Rats caught by cats per map: 7.9 to 0.5
  (−7.4 ± 2.8). Rats alive at day 8: 16.3 to 22.1 (+5.8 ± 2.1). Rats
  born: 23.2 to 20.3 (−2.8 ± 0.9). Cats at day 8: 34.3 to 34.2
  (−0.1 ± 0.9, no detectable change). With `RAT_WARY` = 10 instead of
  30 the results were close (bowl food −98.2 ± 23.9). Cho reviewed
  these numbers and chose to keep the change as is (2026-12-20).
- Golden traces re-recorded on purpose (`node tools/trace.mjs record
  sim/colony.html tests/golden/traces.json`): before re-recording, 30
  of 32 cases differed from the PR #5 traces, first at day 5; after,
  all 32 match on a rerun.
- Not run: the 32-map Default test (no baseline yet). 8 days is short
  for population effects; rat numbers and cat body condition over a
  year are unchecked. Scripts: project files,
  diagnostics/rats-2026-12-20/.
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
- **Checks**, on main 3d51dbf (with the rat fix, PR 6) plus this fix:
  trace check failed at day 5, as expected, and the traces were
  re-recorded. Smoke test: `errors []`. Fuzz test (16 x 20 days, seed 1):
  the `c.hs` NaN is gone. `non-finite` still fires 95 times for a
  different, older bug: `S.hum[i].age` is NaN for some people, because
  the step code does `++h.age` on a person created without an `age`
  field, so that person's visit time-out (`h.age > ADULT` or `> 2400`)
  never triggers. Not fixed; it needs Cho's go. `stalled`: 20, still
  undiagnosed.

## 2026-12-20 — fix: adopters had no `age`

- **Change:** an adopter (a person who comes by to adopt a cat) is now
  created with `age: 0`. Before, the object had no `age` field, so the
  step code's `++h.age` made it NaN, and `h.age > 2400` (give up after
  2,400 ticks, 4 days) was never true. An adopter who found no cat would
  have stayed forever, and since only one adopter per patch is allowed
  at a time, it would also have blocked new adopters there. One field
  added. Cho said go ("yes fix the age bug").
- **Effect:** none measurable so far. Paired comparison (scratch script),
  32 Default maps (4 landscapes x seeds 1001 to 1008), 80 days each,
  before vs after: every measure identical on every map (cats 49.3,
  adoptions 17.2, adopter time-outs 0 per map). The 32 trace cases: the
  state hashes differ, only because the stored `age` is now a number,
  while the random-draw counts match at every checkpoint, so no case
  behaves differently within its run. In these runs no adopter stays 4
  days, so the time-out never triggers; it may matter with low adoption
  appeal or few cats. Traces re-recorded.
- **Checks:** smoke test `errors []`. Fuzz (16 x 20 days, seed 1): the
  person `age` NaN is gone (95 -> 0). `stalled` 20, unchanged. A new
  `non-finite` example surfaced (2 checks, one Classic map): wild
  animals' `avN` (the water-detour step counter) is NaN. Same kind of
  bug: wildlife objects are created without `avN`, and the detour code
  does `++a.avN`, so `a.avN > a.avL` is never true and an animal never
  turns back to search the other way round a stream. Not fixed; it
  needs Cho's go.

## 2026-12-20 — fix: water-detour counter missing outside cats

- **Change:** when something walks into water, `moveAround` steers along
  the shore and counts steps in `a.avN`; after 250 steps on one side it
  turns back and tries the other side, twice as far each time. Only cats
  are created with `avN: 0`. Coyotes, other wild animals and people are
  not, so `++a.avN` gave NaN, `NaN > 250` is false, and the animal never
  turned back until its next dry step reset the counter. The counter now
  starts from 0 when missing. One line plus a comment; cats are
  unaffected. Cho said go ("yes fix it").
- **Effect:** small. Paired comparison (scratch script), 32 Default maps
  (4 landscapes x seeds 1001 to 1008), 80 days each, before vs after:
  only 2 maps changed at all. Living cats +0.16 ± 0.19, deaths +0.22 ±
  0.15, coyote kills of cats +0.41 ± 0.38 per map (all
  indistinguishable from zero). Animal-days with a NaN counter: 0.56 ->
  0 per map.
- **Checks:** trace check: all 32 cases identical (none hits the bug in
  its run), so the traces are unchanged. Smoke test `errors []`. Fuzz
  (16 x 20 days, seed 1): `non-finite` gone; `stalled` 20, unchanged
  and still undiagnosed.


## 2026-12-20 — source split into ordered files (refactor step 1)

- `sim/colony.html` is now built from `src/` by `node tools/build.mjs`:
  33 pieces (`src/sim/`, `src/ui/`) listed in order in `src/parts.txt`,
  plus `src/index.template.html` and `src/styles.css`. The pieces are
  cut from the old file at section boundaries with no code change; each
  has a few `//#` note lines at the top that the build leaves out.
- Check: the built page is byte for byte the page before the split
  (`node tools/build.mjs --check`, and `cmp` against a saved copy). So
  sim behavior is unchanged and the golden traces, smoke and fuzz
  results carry over without a rerun. A GitHub Actions check runs
  `--check` on every PR.


## 2026-12-20 — first real modules; esbuild build (refactor step 2)

- `node tools/build.mjs` now bundles `src/` with esbuild (dev
  dependencies: esbuild, ESLint and its parser and scope packages,
  `globals`; run `npm ci` first). Files with `import`/`export` lines are
  real modules; the rest are joined in `parts.txt` order into one
  "legacy chunk" with one shared scope, as before. `src/README.md`
  explains both, and the checks the build runs before bundling (load
  order, undefined names, assignments to imports, duplicate names).
- First modules: `sim/constants.js` and `sim/spatial-grid.js`. The
  variables several files reassign (`SEL`, `S`, map layers, `W`, `H`,
  `K`, `run`, `spdIx`, `busy`, `floodBg`) moved unchanged to the legacy
  piece `sim/shared-state.js`. `reset()` now seeds the generator with
  `setSR(mulberry(...))` instead of `SR = mulberry(...)`, because a module
  cannot assign an imported variable.
- The built page changed form, not behavior: it is now esbuild's output
  (its own line breaks and spacing, no comments, `"use strict"`, top-level
  `let`/`const` as `var`), 474 KB instead of 374 KB. The test hook finds
  its place by a marker comment; older pages such as v74 still work with
  the test tools.
- **Checks:** trace check on the bundled page with no modules yet (only
  the build change and strict mode): all 32 cases identical. With the two
  modules: trace check all 32 cases identical (same hashes and random
  draw counts), smoke test `errors []`, fuzz (16 x 20 days, seed 1) only
  `stalled` 20, as before. Sim behavior is unchanged.


## 2026-12-20 — map and routing files become modules (refactor step 2)

- `sim/map/terrain.js`, `sim/map/tiles.js` and `sim/routing.js` are now
  modules with import and export lines. The map variables (`LY`, `ROADS`,
  `STREAMS`, `BRIDGES`, `RM`, `MM`, `WM`, `FM`, `DG`, `DGW`, `DGH`, `MW`,
  `MH`, `W`, `H`, `K`) moved unchanged from `sim/shared-state.js` into
  `sim/map/tiles.js`, the only file that assigns them. `buildMap` clears
  the height field with `clearHeightField()` instead of `HT = null`.
- Build check fix: the load-order check counted a declaration's own name
  (`const f = () => ...`) as a read while loading, so it flagged files
  that run nothing at load. It now counts only reads; it still catches a
  real load-time read (tried: `const START_K = K * 2` in routing).
- **Checks:** trace check all 32 cases identical, smoke `errors []`,
  fuzz only `stalled` 20 as before. Sim behavior is unchanged.


## 2026-12-20 — fuzz test: "stalled" now means a continuous two-day stay

- **Why:** the fuzz test's `stalled` check fired 20 times on fuzz seed 1
  (16 runs x 20 days). Per-cat histories (every 10 ticks over the 3.3
  days before each flag; scratch scripts in the project files,
  `diagnostics/stalled-2026-12-20/`) showed 17 of the 20 were false
  alarms. The check compared positions once a day, always at the same
  tick, so a thin cat that walked 1,000 to 2,300 px a day but was back
  in the same bed or at the same bowl at each check was flagged. Those
  17 cats' longest unbroken stay within 20 px was 0.2 to 1.6 days. The
  other 3 were really stuck, for 2.4 to 2.6 days: 2 cats walking to the
  old spot of a bowl a caretaker had moved, and 1 cat at the map edge
  with the unstick rescue switched off by a leftover road-wait count.
  Those two sim bugs are reported to Cho and not yet fixed.
- **Change:** `tools/fuzz.mjs` now checks every 10 ticks and flags a thin
  weaned cat (body condition below 0.8, same exemptions as before) once
  it has stayed within 20 px of one spot for 1,200 ticks (two days)
  without a break. Test only; sim behavior is unchanged.
- **Why two days, not one:** with a one-day threshold the same fuzz run
  gives 75 flags. Thin cats often sleep or shelter from rain in one spot
  for a day to a day and a half (the longest such stay among the 17 false
  alarms was 1.6 days, a cat sheltering in rain). Whether thin cats
  should rest that long is a separate question, not checked here.
- **Checks:** fuzz (16 x 20 days, seed 1) on main 9bfc508 with this
  change: `stalled` 3 (was 20), no other issue kinds. Traces and smoke
  test not rerun: `colony.html` and the build are unchanged.


## 2026-12-20 — ten more sim files become modules (refactor step 2)

- Now modules: `sim/weather.js`, `sim/cats.js`, `sim/genetics.js`,
  `sim/toms-and-queens.js`, `sim/wildlife.js`,
  `sim/disease-and-life-cycle.js`, `sim/people.js`, `sim/knowledge.js`,
  `sim/rats.js`, `sim/caretaker-lives.js`. Only import and export lines
  were added; the code is unchanged except that `step()` sets `FP` (the
  palatability of the meal being eaten) with `setFP(...)` instead of
  assigning it, in its two places.
- **Checks:** trace check all 32 cases identical, smoke `errors []`,
  fuzz only `stalled` 20 as before. Sim behavior is unchanged.


## 2026-12-20 — contests, decisions, movement, step and archive become modules

- Only import and export lines were added; no other code changed. Still
  legacy pieces in `sim/`: `shared-state.js`, `reset.js`,
  `overlays-and-records.js` (the UI files assign their variables too).
- **Checks:** trace check all 32 cases identical, smoke `errors []`,
  fuzz only `stalled` 3 (the baseline since PR 13's new definition).
  Sim behavior is unchanged.


## 2026-12-21 — every source file is a module (refactor step 2 done)

- Converted the last files: `sim/shared-state.js`, `sim/reset.js`,
  `sim/overlays-and-records.js` and all of `ui/`. The 19 variables that
  one file declares and others assign got setters beside their
  declarations (`setSEL`, `setS`, `setFloodBg`, `setRun`, `setSpdIx`,
  `setBusyFlag`, `setOV`, `setOvMode`, `setOvCause`, `setOvCv`,
  `setOvStamp`, `setFamId`, `setFamT`, `setLastRows`, `setINFO`, `setBg`,
  `setScale`, `setDpr`, `setEco`); the 36 assignments in other files call
  them. `setBusyFlag` is named apart from the existing `setBusy`, which
  sets the busy label on the map.
- Page code now loads in import order rather than `parts.txt` order (for
  example the inspect pane's handlers attach before the charts code
  loads). Only handlers and DOM lookups of fixed page elements moved;
  `reset()` and the first draw still run last.
- Build check: the load-order check now treats event handlers and timers
  as not running at load (it flagged `$('inspCard').onclick = ...` in
  `ui/inspect.js`); it still catches a real load-time read (tried:
  `const X1 = ACT.length` in `ui/inspect.js`).
- **Checks:** trace check all 32 cases identical, smoke `errors []` (every
  button, toggle and landscape; drawing leaves the state unchanged), fuzz
  only `stalled` 3. Sim behavior is unchanged.


## 2026-12-21 — simulation separated from the page (refactor step 3)

- Files in `sim/` now import only from `sim/`; the build checks it.
  - `ui/trust.js` (caretaker trust, vet trips, hand TNR, rehoming) moved
    unchanged to `sim/trust.js`.
  - The LOOKS table (keyframes of the land's look and woods density
    through the year, by climate), its helpers `hexC`, `mixC`, `kfAt`,
    `lookOf`, and `woodsCover` (how much the woods hide an animal, which
    `step()` uses) moved unchanged to `sim/season-looks.js`.
  - The simulation calls `view.say`, `view.scuffle`, `view.resize` and
    `view.paintBg` from the new `sim/view-hooks.js` instead of the page's
    functions directly (17 call sites). The page fills them in when it
    loads (`ui/draw.js`, `ui/paint.js`); until then they do nothing, so
    the simulation can run without a page.
- **Checks:** trace check all 32 cases identical, smoke `errors []`,
  fuzz only `stalled` 3. Sim behavior is unchanged.


## 2026-12-21 — batch runner in headless Chromium (refactor step 4)

- **Finding:** Node and the Chromium the tests use (Playwright's
  Chromium 158) give different last bits for `Math.sin`, `cos`, `tan`,
  `exp`, `log`, `atan2`, `cbrt` and similar functions on 3 to 11% of
  inputs (20,000 random inputs per function; Node 22 and Node 24 both
  differ; `sqrt`, `hypot` agree). Running the golden-trace farm case from
  `src/sim/` in Node gives the same random draw count but a different
  state hash from day 0 (a caretaker's home x 695.9252852043797 in
  Chromium, ...796 in Node), and the colony then drifts apart. So a run
  is reproducible only on the same engine version: other browsers or
  Chrome versions can give a different colony for the same seed.
- Cho chose (decision card) to run batches in headless Chromium.
  `tools/batch.mjs` is a new tool, not the lost `batch_default.js`:
  `run` runs maps (default: the 32-map Default test, 4 landscapes x seeds
  1001 to 1008, 6 years each; about 10 minutes with 4 workers) and writes
  one JSON line per map with the page's own end-of-run summary, yearly
  cumulative counters and seasonal headcounts; `compare` pairs two
  batches by landscape and seed and prints mean ± standard error of the
  differences. Only tools change; sim behavior is unchanged.
- **Checks:** the same 2 maps run twice give identical summaries
  (all differences 0 ± 0). Farmstead and Old city, seed 1001, 1 year
  end with 45 and 56 cats, the same counts the golden traces record at
  day 40. The tool also runs v74's page (old hook layout).


## 2026-12-21 — 32-map check: v74 vs current (route fixes and later fixes)

- **What ran:** the 32-map Default test (`node tools/batch.mjs run`:
  4 landscapes x seeds 1001 to 1008, 6 years each, headless Chromium 158)
  on v74 (`c4a4294`) and on the current page (`78a5d79`; the simulator is
  the same at `2860c4b`). Compared with `node tools/batch.mjs compare`,
  paired by landscape and seed. Raw runs and the full table are in
  `results/v74-vs-current-2026-12-21/`.
- **What it covers:** every behavior change since v74 together, not the
  route fixes alone: the three route fixes (v75 candidate), the rat
  wariness fix (PR 6), the hunting-spot name clash fix (PR 7), adopters
  starting at age 0 (PR 8) and water-detour steps counted from 0 (PR 9).
- **Result:** no measure moved by 2 standard errors or more (26
  measures; B − A, mean ± SE of the 32 paired differences):
  - Cats at the end: 50.4 vs 54.2, +3.8 ± 3.0.
  - Cats, average over the run: 51.2 vs 52.5, +1.3 ± 1.8.
  - Kittens born per map: 220 vs 220, +0.4 ± 12.4.
  - Share of kittens surviving to adulthood: 0.243 vs 0.256,
    +0.013 ± 0.013.
  - Cats adopted per map: 51.2 vs 49.6, −1.6 ± 1.5.
  - Share of all counted deaths due to predators: 0.205 vs 0.231,
    +0.026 ± 0.014 (1.9 SE); due to starvation: 0.083 vs 0.064,
    −0.019 ± 0.012 (1.6 SE). Both are near the cutoff but below it.
- **What it means:** the changes since v74 do not change the colony by an
  amount 32 maps can detect. The test cannot rule out smaller effects:
  for cats at the end, anything within about ±6 cats (2 SE) would not show
  up. The death-share differences are worth rechecking in a larger run.
  The earlier 2-year paired test of the hunting-spot fix alone (PR 7:
  births −7.7 ± 2.7 per map) is not contradicted: this test mixes all
  the fixes and runs 6 years, so it is not a test of that fix alone.
- Results are under review (produced with AI help).

## 2026-12-21 — fix: hungry cats stuck on a moved bowl or with the unstick rescue off

- **What was wrong** (diagnosis 2026-12-20; scratch scripts in the
  project files, `diagnostics/stalled-2026-12-20/`): three fuzz-test cats
  stood in one spot for 2.4 to 2.6 days. Two causes:
  - A caretaker moves a bowl after a neighbor complains. The move made
    cats forget the bowl but did not cancel a trip already under way, so
    a hungry cat kept walking to the old spot (its target point) and
    waited there, more than 32 px from the bowl, so it never ate. Its
    "committed" trip (a cat with energy below 40 heading for a stocked
    bowl does not re-decide) was meant to time out after 600 ticks. It
    never did: the time-out lasted one tick, the cat only chooses again on
    the tick its 15-tick decision timer runs out, and 600 is a multiple
    of 15, so the two never met.
  - The unstick rescue (lift a cat that has tried to move but gone
    nowhere for 400 ticks onto nearby dry ground) skips a cat whose
    curb-wait count `c.wait` is above 0. That count was only cleared at
    the next road, so after one wait at a curb the rescue stayed off. One
    cat stuck on a route waypoint at the map edge was never rescued.
- **Change** (`src/sim/people.js`, `src/sim/step.js`): moving a bowl
  also cancels the trip of any cat heading to it; when a committed bowl
  trip (600 ticks) or urgent drinking trip (500 ticks) times out, the cat
  chooses again on that tick; `c.wait` is cleared when the cat steps off
  the road. No rates change, so there is nothing to cite.
- **Effect on the map where it happened** (fuzz run 15 settings,
  Industrial lot, food slider 1, 20 days; scratch script): cat-days spent
  committed to a bowl's old spot 15 -> 0 (13 cats -> 0); living cats at
  day 20, 44 -> 53 (one map, no SE).
- **32-map Default test** (`tools/batch.mjs`, 4 landscapes x seeds 1001
  to 1008, 6 years; before = main 2860c4b, after = this change), after
  minus before, mean ± SE of paired differences: cats at the end -2.2 ±
  3.3, average cats over the run -0.04 ± 1.6, kittens born -13 ± 9.5,
  share of deaths from starvation +0.011 ± 0.009, taken by animal
  control +0.75 ± 0.54. No measure is 2 SE from zero: on Default the
  fix has no detectable effect, as expected from the diagnosis (0.09
  stuck cat-days per map).
- **Checks:** trace check failed from day 5 to 10, as expected for a
  behavior change; traces re-recorded. Smoke test `errors []`. Fuzz (16 x
  20 days, seed 1): `stalled` 1 (was 3), no other issue kinds. The one
  left (run 5, cat 140) is not stuck: it rests in a shelter about 15 px
  from a bowl it eats from, with energy 55 to 92 while its body
  condition (0.33) recovers.

## 2026-12-21 — speed: four changes that leave results identical

- **Why:** a CPU profile of 4 Default maps x 6 years (project files,
  `diagnostics/profile-2026-12-21/profile-report.md`) found most time in
  step(), and V8 (the browser's JavaScript engine) repeatedly throwing out
  its optimized code for step() and choose() because cats have objects of
  many different layouts: 30-odd fields were created on first use, in
  different orders, giving 1,720 distinct field orders among cats in four
  40-day runs. Cho chose items 2 to 5 of that report.
- **Changes** (no rates or rules change, so there is nothing to cite):
  - `src/sim/cats.js`: newCat() creates the 34 cat fields that other code
    used to create on first use, set to `undefined`. Reading a field set
    to undefined gives the same value as reading a missing field, and no
    code checks whether a cat has a field (`in`, `hasOwnProperty`),
    lists a cat's fields or copies a whole cat (checked by search).
    `src/sim/rats.js`: the same for the two rat fields `waryT`, `stand`.
  - `src/sim/spatial-grid.js`: gFill empties only grid cells that hold
    something.
  - `src/sim/knowledge.js`: the perch lookup tables use a number key
    (column x 65,536 + row) instead of the text "column,row"; same cells,
    same perches, same order.
  - `src/sim/weather.js`: seas(), climName() and CL() keep their last
    answer and work it out again whenever anything it depends on has
    changed (seas: the colony, its tick and the three season settings;
    climate: the climate and landscape settings, the map array and its
    length), so they always return what a fresh calculation would.
- **Proof that results are identical:** the trace hash covers the whole
  state, so it changes with the new undefined fields and number keys even
  though nothing behaves differently. With a copy of
  `tools/lib/fingerprint.js` that skips fields holding undefined and
  writes perch keys the old way (patch in
  `diagnostics/profile-2026-12-21/proof/`), traces recorded on the page
  before the change (PR 25 head, c1ad56c) and checked on the page after
  it matched: 32 cases, every checkpoint and random-draw count identical.
  The golden traces were then re-recorded with the unchanged tool.
- **Checks:** smoke test `errors []`. Fuzz (16 x 20 days, seed 1): the
  same single `stalled` flag as before (run 5, cat 140), no other issue.
- **Speed** (32-map Default test, `tools/batch.mjs`, 4 landscapes x
  seeds 1001 to 1008, 6 years, 4 maps at once; before = c1ad56c, after =
  this change): wall-clock seconds per map 106.8 before, 86.1 after,
  -20.7 ± 1.4 (mean ± SE of paired differences). Speed ratio before/after,
  geometric mean 1.24 (range 1.03 to 1.45; by landscape: Farmstead 1.20,
  Suburban edge 1.20, Industrial lot 1.23, Old city 1.34). The whole test
  took about 11.5 minutes instead of 14.2. All 32 maps gave identical
  output (summary, yearly counters, season counts), a second check that
  results did not change. Cats now have one field layout per map (4 in
  the four 40-day probe runs, was 1,720).
- Results are under review (produced with AI help).

## 2026-12-21 — FIV weakens immunity less (x1.2 instead of x2)

- **What changed:** in `src/sim/disease-and-life-cycle.js`,
  `immunityFactor` multiplies a cat's chance of dying of cat flu, illness
  and abscesses by 1.2 (was 2) once the cat has had FIV for 3 YEAR. The
  FeLV factor (x3) is unchanged. Help text: "weakens immunity a little
  later in life".
- **Why and source:** the citation audit (`docs/SOURCES.md`, area 1,
  difference 2) found that x2 overstated FIV's harm. AAFP 2020 feline
  retrovirus guidelines (Little et al., JFMS 22:5-30): FIV-positive cats'
  median survival after the first test was 4.9 years against 6.0 for
  FIV-negative cats in one large group, and not significantly different
  in two other groups. 6.0 / 4.9 is about 1.2. This treats the whole
  survival gap as extra illness death, which is a simplification: the
  source gives survival, not cause-specific death rates. Cho chose this
  change (2026-12-21, "pursue all as recommended").
- **Test (32-map Default, `tools/batch.mjs`, 4 landscapes x seeds 1001
  to 1008, 6 years; before = main at 953381a, after = this change;
  B - A, mean ± SE of paired differences):** cats at the end 52.0 to
  50.9, -1.1 ± 2.5; cats on average -0.8 ± 1.2; kittens born -0.8 ± 6.6;
  share of deaths from illness 0.640 to 0.627, -0.013 ± 0.007 (about
  2 SE); share of adults neutered at the end +0.038 ± 0.019 (2 SE);
  adult age at death -0.02 ± 0.05 years. Only two measures reach 2 SE
  out of 26, about what chance gives, and the illness share moves the
  expected way. FIV-positive cats are few (about 3.5% at the start), so
  the change is small at colony level. Output in
  `results/fiv-illness-2026-12-21/`.
- **Checks:** trace check fails as expected for a behavior change (first
  difference at day 5 to 30 depending on the case); traces re-recorded
  (32 cases). Smoke test `errors []`. Fuzz (16 x 20 days, seed 1):
  `ISSUES {}`; the one known `stalled` flag (a thin cat resting) did not
  come up this time, since the runs now differ.
- Results are under review (produced with AI help).

## 2026-12-21 — cat flu length scales with the year (no change at default)

- **What changed:** cat flu lasts 500 to 1,200 ticks times YEAR / 24,000
  (`src/sim/disease-and-life-cycle.js`), and its per-tick spread chance,
  death chances and energy drain are multiplied by 24,000 / YEAR
  (`catFluRateScale()`). At the default season length (10 days, YEAR =
  24,000 ticks) both factors are exactly 1, so default runs are
  unchanged. At other season lengths the illness keeps the same length
  in weeks of the sim's year, and one illness costs the same as at the
  default. Help text: cat flu lasts "one to three weeks (measured, like
  ages, on the shortened year)".
- **Why and source:** the citation audit (`docs/SOURCES.md`, area 1)
  first listed cat flu as too short against Thiry 2009 (shedding up to
  3 weeks), by comparing it with real days of behavior. That was a
  mistake caught by Cho: durations compare on the sim's year, where a
  week is YEAR / 52, about 460 ticks, so 500 to 1,200 ticks is 1.1 to
  2.6 weeks and already fits the source. A version making it 7 to 21 sim
  days (a season or more) was opened as PR 34 and replaced by this one
  before merging. Cho chose to tie the length to YEAR (2026-12-21).
- **Checks:** golden traces match (32 cases, every checkpoint identical;
  no trace case changes the season length), so the 32-map Default test,
  which uses the default season length, would give identical output and
  was not run. Smoke test `errors []`. Fuzz (16 x 20 days, seed 1; it
  varies the season length, so its runs do change): only the known
  `stalled` kind, 2 flags instead of 1, both in run 5 (Industrial lot),
  the first a thin cat (body condition 0.52) staying put from day 6 to 8.
  Not looked into further.
- Results are under review (produced with AI help).

## 2026-12-21 — queens come into heat more readily (BREED 1.95 to 6.0)

- **What changed:** `BREED` in `src/sim/disease-and-life-cycle.js`, the
  multiplier on a queen's per-tick chance of coming into heat, is 6.0
  (was 1.95). The seasonal values per climate, fertility and crowding
  terms are unchanged. After weaning a litter, a queen at full fertility
  now waits about 1 month of the sim's year for her next heat in New
  England spring, instead of about 3.2 months.
- **Why and source:** citation audit, `docs/SOURCES.md`, area 2,
  difference 1. Free-roaming queens in North Carolina had 1.4 litters a
  year (Nutter et al. 2004, JAVMA 225:1399-1402); the sim had 1.10. An
  unbred queen comes back into heat about every week (2 to 19 days), and
  nursing pauses heat for up to 8 weeks after weaning (Little 2012, *The
  Cat* ch. 40). Cho chose 6.0 over higher values (2026-12-21).
- **Tuning runs (32-map Default, `tools/batch.mjs`, 4 landscapes x seeds
  1001 to 1008, 6 years; before = main at 1eae56b, same default
  behavior as 0dcc6cc):** litters per breeding queen per year 1.10 at
  1.95, 1.20 at 3.0 (+0.098 ± 0.020), 1.32 at 6.0 (+0.221 ± 0.015). By
  map at 6.0: Old city (Mediterranean) 1.41, Industrial lot
  (Mid-Atlantic) 1.36, Farmstead (New England) 1.28, Suburban edge
  (Midwest) 1.23. Higher values add less and less because the breeding
  season limits how many litters fit in a year.
- **Effect at 6.0 (B - A, mean ± SE of paired differences):** kittens
  born 206 to 269, +63 ± 14 per map; cats on average 51.6 to 56.6,
  +5.0 ± 1.7; highest count +7.2 ± 2.9; cats at the end +4.4 ± 3.1;
  kittens surviving to adulthood unchanged (0.265, +0.000 ± 0.012); share
  of adults neutered at the end -0.011 ± 0.030. Output in
  `results/breed-6-2026-12-21/` (the 3.0 run too).
- **Checks:** trace check fails as expected; traces re-recorded (32
  cases). Smoke test `errors []`. Fuzz (16 x 20 days, seed 1):
  `ISSUES {}`.
- Results are under review (produced with AI help).

## 2026-12-21 — a mouse is worth less food, and more pounces miss

- **What changed:** in `src/sim/constants.js`, `PREY_V`, the energy one
  mouse gives, is 4 (was 10), and the default Mouse dodge chance
  (`P.dodge`) is 0.65 (was 0.5). Birds and rats are now written as
  multiples of a mouse (`BIRD_VALUE` 1.4, `RAT_VALUE` 1.5,
  `BIG_RAT_VALUE` 2.5; same values as before at a mouse of 10, checked
  by the golden traces matching), so they drop with it to 5.6, 6 and 10.
- **Why and source:** citation audit, `docs/SOURCES.md`, area 3. A real
  mouse (about 30 kcal, a soft, commonly quoted figure) is an eighth to
  a ninth of an adult cat's 220 to 275 kcal a day (Bermingham et al.
  2010, Br J Nutr); a sim mouse was a third of a resting adult's 30
  energy a day, and is now about an eighth. Feral cats filmed by collar
  cameras caught prey in 32% of hunts (McGregor et al. 2015, PLOS ONE);
  the sim's pounces caught prey 47% of the time, now 35%. Cho chose to
  reduce both (2026-12-21).
- **Tuning runs (32-map Default, `tools/batch.mjs`, 6 years; before =
  main with `BREED` 6.0; `results/hunting-2026-12-21/`, with
  `hunting.py` for the hunting figures):** dodge 0.65 alone: pounce
  success 34%, cats on average -3.6 ± 1.9. Dodge 0.65 with a mouse of 5:
  cats on average -6.2 ± 2.0. Dodge 0.65 with a mouse of 4 (chosen, the
  closest to the sources): see below. The two mouse values are within
  noise of each other because most food comes from the bowls.
- **Effect of the change (B - A, mean ± SE of paired differences):**
  cats on average 56.6 to 51.5, -5.1 ± 2.4; cats at the end -3.0 ± 3.2;
  kittens born -29 ± 17; kittens surviving to adulthood 0.265 to 0.224,
  -0.042 ± 0.013 (Nutter 2004: about 25%); adopted -3.9 ± 1.3; share of
  deaths from starvation +0.008 ± 0.010; mammals killed per adult cat per
  year 203 to 166 (Loss 2013: 139 to 329); mice eaten per adult-day 0.54
  to 0.45. This moves the colony toward fewer cats, against the usual
  "slightly more cats" bias; Cho asked for it.
- **Checks:** trace check fails as expected; traces re-recorded (32
  cases). Smoke test `errors []`. Fuzz (16 x 20 days, seed 1): only the
  known `stalled` kind, 3 flags (1 or 2 before), all in run 5
  (Industrial lot), the first a thin cat (body condition 0.63) staying
  put from day 16 to 18. Thin cats are more common with less food from
  mice; not looked into further.
- Results are under review (produced with AI help).

## 2026-12-21 — no-feeding test: can the cats live without anyone feeding them?

- **What changed:** a new setting, "Bowls refill without caretakers"
  (`P.autoBowls`, `src/sim/constants.js`, on by default). Until now,
  switching off Caretakers and passers-by left the bowls refilling by
  themselves, almost always full. With `autoBowls` off as well, the bowls
  stay empty, so cats live on hunting and scraps. Default runs are
  unchanged: the golden traces matched once the new setting was left out
  of the fingerprint (temporary edit of `tools/lib/fingerprint.js`). The
  traces were then re-recorded (the settings list is part of the trace
  hash), with a new case `no-feeding` (33 cases). Fuzz picks up the new
  toggle by itself. Help text explains the setting. Cho asked for this
  test (2026-12-21).
- **Runs (32-map Default, `tools/batch.mjs`, 6 years;
  `results/no-feeding-2026-12-21/`):**
  - No caretakers, empty bowls (TNR, adopters, strays and dumped pets as
    default): cats on average 51.5 to 17.1, -34.4 ± 2.1 (paired);
    no colony died out. By landscape: Farmstead 37.4 to 6.6, Suburban
    edge 31.9 to 6.0, Industrial lot 46.1 to 7.9, Old city 90.7 to 48.0
    (the city's trash and dumps feed it). Starvation share of deaths
    0.08 to 0.24.
  - Also no people and no newcomers (no TNR, adopters, animal control,
    strays or dumped pets): 15 of 32 colonies died out within 6 years
    (Suburban edge 8 of 8, Farmstead 4, Industrial lot 3, Old city 0).
  - Same, with the mouse value and dodge chance from before today's
    change (`PREY_V` 10, dodge 0.5): 3 of 32 died out (all Suburban
    edge); cats on average 18.4 against 13.5 with the new values,
    -4.8 ± 0.7.
- **Comparison with real numbers:** Liberg, Sandell, Pontier & Natoli
  2000 (*The Domestic Cat*, 2nd ed., ch. 7, Table 7.2; read: the density
  section) group 1-to-2000+ cats per km² by food: over 100 per km² only
  in towns with rich refuse or daily feeding; 5 to 100 where farm cats
  get most of their food from people or feral cats have rich, clumped
  prey; under 5 per km² where feral cats live on dispersed prey (rabbits,
  rodents). Such low-density feral populations persist. The sim has no
  map scale in km², so only ratios can be compared: rural maps carry
  about a fifth of their fed numbers without feeding, the city about
  half (refuse), in the direction Liberg describes. But in the sim,
  colonies living only on prey are not self-sustaining on most rural
  maps once newcomers stop, which disagrees with real feral cats
  persisting on prey. Today's lower mouse value made this much worse
  (3 to 15 of 32 maps). Why the rural maps cannot carry even a few cats
  on mice was not looked into (likely candidates: mouse numbers per
  map, kitten survival 0.17, the energy budget).
- **Checks:** default behavior unchanged (see above); traces re-recorded
  (33 cases); smoke test `errors []`. Fuzz (16 x 20 days, seed 1): only
  the known `stalled` kind, but 18 flags (was 3), 7 in run 11 (Old city,
  2x2 grid, 241 cats) and 11 in run 15 (Industrial lot, 2x2 grid). Both
  runs have caretakers and full bowls: the new toggle shifts the random
  draws that pick every later fuzz setting, so all 16 runs are different
  maps from before. Not looked into further.
- Results are under review (produced with AI help).

## 2026-12-22 — young males leave home at 1 to 2 years, not 8.6 months

- **What changed (`src/sim/step.js`, `src/sim/cats.js`):** each cat now
  draws an age between 1 and 2 years of the sim's year
  (`leaveHomeAge`), and a male decides once, at that age, whether to
  leave home. Before, every male decided at 1.6 x `ADULT` (8.6 months).
  The chance is still 60% for intact and 20% for neutered males, but in
  Old city it is now 20% for all males. A male that arrives from
  elsewhere before his leaving age gets the same single decision; one
  that arrives older can still leave because of hunger, like any adult.
- **Why and source:** citation audit, `docs/SOURCES.md`, area 6,
  difference 1. Liberg et al. 2000: in one population all males left
  between 1 and 2 years; in rural Sweden 16 of 19 barn toms left in
  their 2nd or 3rd year. Devillard et al. 2003 (as summarized in
  `docs/HANDOFF.md`): no male dispersal in a dense urban colony. The 20%
  is a tuning guess, the share the code already uses there for harassed
  young males. Cho chose the ages on 2026-12-22, and that young
  arrivals decide too (Liberg et al. describe males switching between
  groups).
- **32-map Default test** (`tools/batch.mjs`, 4 landscapes x seeds 1001
  to 1008 x 6 years; before = `results/no-feeding-2026-12-21/default.jsonl`,
  which one map re-run on the version before the change reproduced
  exactly; after = `results/leave-age-2026-12-22/after.jsonl`), paired by
  map, after minus before, mean ± SE:
  - Cats, average over the run: 51.5 to 49.5, -2.1 ± 2.7 (null). Kitten
    survival 0.224 to 0.227, +0.004 ± 0.011 (null).
  - Males leaving on coming of age (`dispersed` minus `emig`,
    `leaving.py`): 7.0 to 5.3 per 100 adult-years, -1.7 ± 0.8. Old city
    alone: 10.1 to 3.0, -7.1 ± 0.9.
  - Replacement toms arriving: 5.7 to 4.2 per 100 adult-years, -1.5 ±
    0.7, since each male that leaves brings in 0.85 of a new one.
  - Fights over queens: 126 to 118 per 100 adult-years, -8 ± 7 (null).
  - Of the 25 measures in the standard comparison, one is past 2 SE:
    cats taken by animal control, 0.97 to 1.69 per map over 6 years,
    +0.72 ± 0.33. With 25 measures, about one is expected by chance.
- **First version, not kept:** only founders and males that grew up in the
  colony could leave this way (`residents-only.jsonl`). Letting young
  arrivals decide too raised leaving on coming of age from 2.9 to 5.3 per
  100 adult-years (+2.4 ± 0.4); cats on average -1.3 ± 1.6 (null).
- **Not changed:** the toms that arrive to replace leavers are still 8 to
  12 months old, which no longer matches the age at which toms leave.
  (Changed later the same day; see the next entry.)
- **Checks:** trace check fails as expected; traces re-recorded (33
  cases). Smoke test `errors []`. Fuzz (16 x 20 days, seed 1): only the
  known `stalled` kind, 9 flags (18 before).

## 2026-12-22 — prey-only cats: empty bowls, following other cats, finishing hunts

- **What changed** (`src/sim/decisions.js`, `src/sim/step.js`; design note
  `docs/design/prey-only-hunting.md`, decisions 1A, 1b A and 2A, approved
  by Cho 2026-12-22):
  - A bowl a cat has never seen stocked stays empty in its memory. Before,
    it counted as full again after 2 days. Bowls seen stocked keep the
    2-day rule. So do garbage piles, which refill by themselves; the
    design note did not say this.
  - Seeing another cat eat at such a bowl marks it as stocked. A cat that
    can see the bowl reads its stock anyway, so this matters only when the
    eating cat is in sight and the bowl is just out of it: 0 to 3 times
    per fed map in 6 years.
  - The prey a cat is already after is worth 3 more, before distance and
    danger are subtracted.
- **Sources:** none gives a rate for any of these; all are tuning guesses.
  Closest support for the second: Chesler 1969 (Science 166:901-903) and
  the review by Fugazza et al. 2021 (Animal Cognition 24:121-131).
- **Correction to the design note:** of the 11.1% of prey-only cats' time
  spent going to "empty bowls", 7.5% was bowls and 3.6% was emptied
  garbage piles. After the change the bowl part is 2.8%, all of it trips
  to bowls the cat knows of but has not looked at yet.
- **Hunting, prey-only** (6 rural maps, 10 days, one run each): mouse kills
  per adult-day 1.8 to 2.5; hunting ticks per kill 64 to 59; share of
  hunting ticks on hunts dropped halfway 41% to 24%, but on time-outs 21%
  to 27%. A cat needs about 7.5 kills a day.
- **32 maps, prey-only, 6 years** (`results/prey-only-fixes-2026-12-22/`):
  cats on average 13.6 to 15.6, +2.0 ± 0.9. Colonies that died out: 15
  before, 15 after. The main goal is not met.
- **32 maps, fed:** cats on average 51.5 to 47.5, -4.1 ± 2.2. Old city
  -15.5 ± 3.1 of 90.7; Industrial lot -7.5 ± 4.0; Farmstead +4.5 ± 4.5;
  Suburban edge +2.2 ± 2.7. On Old city alone, the chase bonus by itself
  gives -12.4 ± 3.9 and the bowl rules by themselves -5.3 ± 3.3. The
  bonus applies to well-fed cats too, and 3 is large next to the value of
  a mouse (4 before the time of day and skill are counted).
- **Trials, not in the sim:** scaling the bonus by hunger
  (`3 * desperation(c)`) gives Old city -0.8 ± 3.8 with the same prey-only
  kills (2.15 against 2.16 per adult-day; 12 rural maps, 20 days). A final
  rush at 2.4 instead of 1.6 times walking speed on top gives 3.08 kills
  and 6.3 adults alive per map on day 20 (3.9 without it), and Old city
  -7.4 ± 3.1. Raising hungry cats' interest in prey (decision 3A) changed
  nothing (2.12 kills); halving the chase limit made it worse (1.66).
- **Checks:** traces re-recorded (33 cases); smoke test `errors []`. Fuzz
  (16 x 20 days, seed 1): only the `stalled` kind, but 45 flags (was 18).
  In the two runs replayed (7 and 15; 38 of the 45), these are starving
  cats lying down: below 15 energy a thin cat with no food in mind rests
  where it is, and it no longer has an empty bowl to walk to. A trial in
  which such cats sometimes get up to search changed little (32 maps,
  prey-only: cats on average +0.8 ± 0.5, 13 colonies died out).
- Results are under review (produced with AI help).

## 2026-12-22 — chase bonus by hunger, and a faster final rush

- **What changed** (Cho chose this after the entry above, 2026-12-22):
  - The bonus for the prey a cat is already after is now
    `3 * desperation(c)`: nothing for a well-fed cat, 3 for a starving one
    (`src/sim/decisions.js`).
  - The final rush, within 16 px or after prey that is running, is 2.4
    times the cat's walking speed instead of 1.6 (`RUSH_SPEED`,
    `src/sim/constants.js`).
- **Sources:** real cats walk at 0.61 to 0.63 m/s (Verdugo et al. 2013, BMC
  Vet Res 9:129) and a cat galloped at 3.2 and 4.33 m/s (Kim et al. 2014,
  J Bionic Eng; only parts of the abstract read), 5 to 7 times as fast.
  That supports a faster rush. The 2.4 is a tuning guess, picked in a
  20-day trial on 12 rural maps, which are also among the 32 below, so
  the result may look slightly better than it would on new maps. A tick is
  about 2.4 real minutes, so real speeds do not convert directly. The bonus is a tuning guess.
- **32 maps, prey-only, 6 years** (`compare-final.txt` in
  `results/prey-only-fixes-2026-12-22/`), against the sim before any of
  today's changes: colonies that died out 15 to 6; nine that died out
  before now survive and none is newly lost. By landscape: Suburban edge
  8 to 4 of 8, Farmstead 4 to 1, Industrial lot 3 to 1, Old city 0 to 0.
  Cats on average 13.6 to 17.4, +3.8 ± 0.8.
- **What limits it:** the surviving rural colonies are tiny. After 6 years
  the average, dead colonies included, is 0.9 cats on Suburban edge, 3.5
  on Farmstead and 4.0 on Industrial lot, so more would probably die out
  in a longer run (not tested). An adult still catches about 3.1 mice a
  day (20-day trial), against 7.5 needed to live on mice alone.
- **32 maps, fed, 6 years:** cats on average 51.5 to 52.1, +0.6 ± 1.6 (no
  clear change). Old city -7.4 ± 3.1 of 90.7 and Farmstead +7.2 ± 2.7 of
  37.4 are each beyond 2 standard errors; Suburban edge +0.4 ± 2.2 and
  Industrial lot +2.1 ± 2.8 are not. Why Old city drops is not known.
- **Also fixed:** the smoke test's drawing check failed on Old city seed
  3002. The family panel's `archiveGeneration` stored each cat's
  generation in the cat's archive record while drawing. The code is older
  than today's changes and the number is only shown, so the cats' behavior
  was not affected. It is now cached outside the record
  (`src/sim/archive.js`).
- **Checks:** traces re-recorded (33 cases) and, after the archive fix,
  checked again: they match. Smoke test `errors []`. Fuzz (16 x 20 days, seed 1): only the `stalled`
  kind, 21 flags (45 with the first version, 18 before today), 17 of them
  in run 15. Fuzz ran before the archive fix, which does not change what
  the cats do.

## 2026-12-22 — prey-only fixes merged with the new leaving age

- The two prey-only entries above were tested before young males' leaving
  age changed (the entry before them). The 32-map tests were not rerun on
  the two changes together. Traces were re-recorded on the merged version
  (33 cases); smoke test `errors []`; fuzz (seed 1) only the `stalled`
  kind, 35 flags (21 before the merge), not looked into further.
- Results are under review (produced with AI help).

## 2026-12-22 — replacement toms arrive at 1 to 2 years, and the neutering row's wording

- **What changed (`src/sim/step.js`):** a tom that arrives to replace a
  male that left is now 1 to 2 years old by the sim's year (drawn
  evenly), not 8 to 12 months. As with any male from elsewhere, one that
  arrives before his own leaving age still decides once whether to move
  on.
- **Why and source:** these toms stand for males leaving home elsewhere,
  so they should be the age at which males leave here (Liberg et al.
  2000; `docs/SOURCES.md`, area 6, difference 1). Cho asked for it on
  2026-12-22.
- **32-map Default test** (`tools/batch.mjs`, 4 landscapes x seeds 1001
  to 1008 x 6 years; before = `results/leave-age-2026-12-22/after.jsonl`,
  after = `results/replacement-tom-age-2026-12-22/after.jsonl`, full
  table in `compare.txt` there), paired by map, after minus before,
  mean ± SE:
  - Cats, average over the run: 49.5 to 48.2, -1.3 ± 1.4 (null). Cats at
    the end: 52.3 to 48.4, -3.8 ± 3.1 (null).
  - Replacement toms arriving: 4.20 to 4.22 per 100 adult-years, +0.02 ±
    0.35 (null). Males leaving on coming of age: 5.31 to 5.29, -0.03 ±
    0.42 (null).
  - Of the 26 measures in the standard comparison, two are past 2 SE:
    litters per breeding queen per year, 1.35 to 1.32, -0.030 ± 0.012,
    and the share of cats that are Hiders, 0.171 to 0.142, -0.029 ±
    0.012. With 26 measures about one is expected by chance; whether
    either is a real effect was not checked.
- **Text only:** the reality-check panel's neutering row said "Models say
  71% to 94% must be neutered for a colony to shrink" and cited two
  papers that measure different things. Foley et al. 2005 give 71% to
  94% as a standing share (read as quoted by Wolf et al. 2021, who
  conclude that the model is not valid for TNR; Foley's own full text was
  not read). Andersen et al. 2004 need over 75% of fertile cats neutered
  each year. The row now says both. The help text credited "field
  studies" for its three quarters; it now says "models".
- **Checks:** trace check fails as expected; traces re-recorded (33
  cases). Smoke test `errors []`. Fuzz (16 x 20 days, seed 1): only the
  known `stalled` kind, 9 flags (9 before).
- Results are under review (produced with AI help).

## 2026-12-22 — prey-only fixes retested on the current main

- **Why:** the prey-only fixes were first tested before young males'
  leaving age and the replacement toms' age changed. Cho asked for a rerun
  on the combined version. No sim code changed for this entry.
- **Runs** (32 maps, 6 years; before = main at c92d976, after = main plus
  the prey-only fixes; `compare-merged.txt` in
  `results/prey-only-fixes-2026-12-22/`):
  - **Prey-only:** colonies that died out 15 to 11 (6 survive that died out
    on main, 2 the other way round). With so few maps that switched, the
    drop could be chance (exact sign test on the 8 maps, p = 0.29). The
    first test gave 15 to 6, so that result was partly luck. Cats on
    average 13.6 to 17.2, +3.6 ± 0.9, close to the first test (+3.8 ± 0.8).
    Dying out by landscape: Suburban edge 6 to 5 of 8, Farmstead 4 to 5,
    Industrial lot 5 to 1, Old city 0 to 0.
  - **Fed:** cats on average 48.2 to 50.4, +2.3 ± 1.8 (null). Old city
    -1.9 ± 3.9 of 85.0 (null), so the drop in the first test (-7.4 ± 3.1)
    did not repeat, and neither did Farmstead's gain (+1.7 ± 4.1).
- **Reading:** the fixes reliably give prey-only maps more cats. Whether
  they save colonies is not settled: surviving rural colonies are 1 to 4
  cats, so chance decides which ones last.
- **Checks:** traces re-recorded (33 cases); smoke test `errors []`. Fuzz
  (16 x 20 days, seed 1): only the `stalled` kind, 34 flags against 9 on
  main. The two replayed runs in the first entry above showed starving cats
  lying down with no food in mind; the flags here were not replayed.
- Results are under review (produced with AI help).

## 2026-12-22 — rabbits as rarer, larger prey

- **What changed:** a new prey animal in every landscape but the old city
  (`src/sim/rabbits.js`), with a Rabbits switch, on by default. About three
  grown rabbits a patch, which cats rarely kill, and young ones (75 to
  220 g) from spring to autumn, which they can. A young one is worth 4 to
  11 mice. Foxes and coyotes hunt both; hawks and owls take young ones.
  Grown rabbits also die of other causes and are replaced.
- **Why and source:** Cho asked for rabbits for realism and approved the
  design with three changes on 2026-12-22. Sources, decisions and guesses:
  `docs/design/rabbits.md`. The 220 g limit is from Paul & Friend 2020
  (abstract read); the catch rate aims for 2 to 5 per fed adult per 365
  simulated days, above the 1 to 2 a year of two house cats (Flux 2017).
- **32-map Default test** (4 landscapes x seeds 1001 to 1008 x 6 years;
  `results/rabbits-2026-12-22/`), paired by map, after minus before, mean
  ± SE:
  - Cats, average over the run: 50.4 to 51.9, +1.4 ± 1.2 (null). None of
    the 26 measures is past 2 SE. The 8 Old city maps are unchanged, as
    they should be.
  - Rabbits caught per adult per 365 days: Farmstead 2.6, Industrial lot
    3.8, Suburban edge 4.9. A map had about 25 young rabbits a year, and
    cats took 10 to 16 of them.
  - Cats killed about 0.2 grown rabbits per map per year. A grown rabbit
    that died had lived about 0.9 years on the map, having arrived grown.
- **32-map prey-only test:** cats on average 17.2 to 17.3, +0.1 ± 0.3
  (null). Colonies that died out: 11 to 7 of 32 (5 survive that died out
  before, 1 the other way round); with so few maps that switched this
  could be chance (exact sign test, p = 0.22). These hungrier cats caught
  8 to 15 rabbits per adult per 365 days.
- **Also found:** garbage, not mice, limits rural prey-only colonies. On 12
  rural maps over 3 years, cats got 74% of their energy in years 2 and 3
  from the garbage pile and 24% from mice; without garbage all 12 colonies
  were gone within 45 days (`docs/design/rabbits.md`).
- **Checks:** with rabbits off, all 33 trace cases match the version before,
  leaving the new setting and counters out of the comparison. Traces
  re-recorded with rabbits on. Smoke test `errors []`. Fuzz (16 x 20 days,
  seed 1): only the `stalled` kind, 12 flags; the new setting shifts the
  fuzz test's random settings, so the count can't be compared with earlier
  ones.
- Results are under review (produced with AI help).

## 2026-12-22 — more names for people and cats

- **What changed:** 316 more names for caretakers and neighbors (25 to
  341) and 360 more for cats (30 to 390), at Cho's request. Both lists
  moved from `disease-and-life-cycle.js` to their own file,
  `src/sim/names.js`. The names are invented lists, not sampled from any
  population. A given seed now gives different names than before.
- **Colonies are unchanged:** the 33 golden-trace cases were run on the
  page before and after with every listed name replaced by one
  placeholder before hashing. All checkpoints were identical, including
  the number of random draws, so only the name text differs.
- **Checks:** the ordinary trace check hashes name text, so its traces
  were re-recorded (33 cases).

## 2026-12-22 — log lines say "her" for queens

- **What changed:** three log lines always said "him": a caretaker naming
  a cat, a cat sprayed by a skunk, and a cat beating off a gang at the
  food. They now say "her" for a queen. Cho asked for the fix.
- **Checks:** text only. With "him" and "her" masked, the 33 trace cases
  match the page before the change. The traces hash log text, so they
  were re-recorded.

## 2026-12-22 — cats waking in a pile groom a pile-mate

- **What changed (`src/sim/step.js`):** a cat that wakes in a sleeping pile
  is meant to groom a pile-mate 60% of the time, but it never did. The code
  set the pile count (`c.pile`) to 0 one line before testing it. It now
  decides first and clears the count after. The bug was found while
  describing the cat's fields (`src/sim/types.js`). Cho asked for the fix on
  2026-12-22.
- **Source:** none for the 60%. It was already in the code and is a tuning
  guess; this change only makes it take effect.
- **32-map Default test** (`tools/batch.mjs`, 4 landscapes x seeds 1001 to
  1008 x 6 years; before =
  `results/prey-only-fixes-2026-12-22/default-merged.jsonl`, after =
  `results/pile-grooming-2026-12-22/after.jsonl`, full table in
  `compare.txt` there), paired by map, after minus before, mean ± SE. The
  before file is an earlier run; the sim just before this change gives the
  same first year on the 8 maps rerun (seeds 1001 and 1002).
  - Times one cat groomed another: 979 to 5626 per map over the 6 years,
    +4647 ± 460. This is the direct effect.
  - Cats, average over the run: 50.4 to 52.3, +1.8 ± 1.9 (null). Cats at
    the end: 48.2 to 51.0, +2.8 ± 2.7 (null).
  - Grooming can pass on disease, but cases did not clearly rise: cat flu
    533 to 557 per map, +24 ± 27 (null); FeLV 21.9 to 26.3, +4.4 ± 6.4
    (null).
  - Fights: 247 to 267 per map, +20 ± 23 (null).
  - None of the 26 measures in the standard comparison is past 2 SE.
- **Reading:** cats now groom each other nearly 6 times as often, with no
  clear effect on the colony. A change of up to about 4 cats either way
  around +1.8 would not show in a test of this size.
- **Text:** the help's Grooming paragraph now mentions it.
- **Checks:** traces re-recorded (33 cases). Smoke test `errors []`. Fuzz
  (16 x 20 days, seed 1): only the known `stalled` kind, 44 flags against
  34 before. 35 of the 44 are in run 15, which had 18 before and ended with
  43 cats against 100.
- **Run 15 looked into:** it starts with 480 cats on 4 patches, and its
  settings make the caretakers quit on day 6 with nobody taking over, so
  most of the cats starve in either version. Before the fix, one caretaker
  happened to move away on day 5, so a neighbor could start feeding on day
  9; after it, all four quit and no food came back. Repeating the run with
  20 random streams per version (after minus before, mean ± SE): flags 15.2
  to 19.2, +4.0 ± 3.2; cats at the end 50.1 to 45.3, -4.8 ± 4.0; starved
  451 to 453, +1.8 ± 3.3 (all null). Of 687 flagged cats 675 starved; they
  spent 99% of the flagged time lying down with almost no energy, and none
  of it grooming.
- **Merged with rabbits and the new names:** the tests above ran before
  those changes. On the merged version only the traces (re-recorded, 33
  cases) and the smoke test (`errors []`) were rerun, not the 32 maps or
  the fuzz test.
- Results are under review (produced with AI help).

## 2026-12-22 — the page is redesigned: tabs, charts and grouped options

- **What changed:** only the page. The map and its options fill the first
  screen, and the rest is in six tabs: Dashboard, Cats and caretakers,
  Families, Reality check, Experiments, How it works. Map options are green
  and sim options yellow. Charts replace most of the colony ledger, whose
  full list stays under Dashboard, All numbers. The help text is the same,
  split into topics, apart from two renamed topics and three places that
  named a part of the page that moved. Cho asked for it and approved a
  mockup; see `docs/design/webpage-redesign.md`.
- **Length:** on a 1400 px wide screen the page was 14,408 px tall. After 45
  simulated days it is now 1,250 to 1,900 px, and 2,500 px for Cats and
  caretakers with both main characters.
- **Where the numbers come from:** joined, left and causes of death are
  counted from the archive of every cat (`S.arch`); lines over time from the
  daily table (`S.daily`), which the CSV export also uses. The ends of the
  reality check lines were picked for looks and have no source.
- **Checks:** the 33 trace cases match the version before, so the simulation
  is unchanged. The smoke test now opens every tab, view and chapter on a
  computer screen and at 390 px, and checks that joined minus left gives the
  number of cats alive: `errors []`.
  Fuzz (16 x 20 days, seed 1): same output, line for line, as the
  version before (16 flags, all of the known `stalled` kind).

## 2026-12-22 — animal drawings: dogs, coyotes, foxes, raiders to scale

- **What changed (`src/ui/draw.js`, drawing only):** Cho asked for dogs that
  look like dogs, coyotes thinner than dogs, fox ears, and raiders drawn to
  scale. Dogs now have folded flap ears, a pale muzzle, legs and a curled
  tail. Coyotes are narrow, with pointed ears and a black-tipped tail. Foxes
  have black-backed ears. The size of each animal, nose to rump, is now its
  real length times 0.35 px per cm, the scale at which a grown female cat
  (50 cm) is already drawn (about 17.6 px).
- **Lengths, nose to rump (before to after, px):** raccoon 57 cm (27 to 20),
  opossum 41 cm (29 to 14), skunk 37 cm (27 to 13), fox 60 cm (30 to 21),
  coyote 90 cm (35 to 32), dog 90 cm (36 to 32).
- **Sources:** raccoon, skunk, fox (eastern US average) and coyote: total
  minus tail length, Mammals of Minnesota, University of Minnesota Duluth
  (mnmammals.d.umn.edu). Opossum: averages on Wikipedia, "Virginia opossum".
  Cat: stray and feral cats in Western Australia, females 504 mm (Animals
  2020, 10, 707; PMC7222765). The dog's length is an estimate for a medium
  stray, and all body widths are drawing choices. Mice, rats, rabbits and
  birds were not rescaled.
- **Checks:** traces match (33 cases, so the simulation is unchanged). Smoke
  test `errors []`. Fuzz (16 x 20 days, seed 1): only the known `stalled`
  kind, 16 flags.

## 2026-12-22 — the live site moves from v74 to commit 3cb5189

- **What changed:** https://choyun1.github.io/cat-colony-sim/ shows the merge
  of PR 70 instead of v74. It brings the page redesign and every simulation
  change since v74, listed in the entries above. The claude.ai artifact still
  shows v74. Cho said to update the live site.
- **Checks:** the published page is the one checked for PR 70 after merging
  `main` (33 trace cases match, smoke test `errors []`). The site built from
  it was opened at 1400 and 390 px: every tab opens, no page errors, and it
  is never wider than the screen.

## 2026-12-22 — the speed control becomes a slider

- **What changed (page only):** Cho asked for the simulation speed to be a
  sliding bar with fixed points. The Speed button, which stepped through the
  speeds one click at a time, is now a slider that snaps to the same five
  speeds: 0.5×, 1×, 3×, 8× and 20×. The stops are evenly spaced, so distance
  along the bar is not proportional to speed. The numbers under the bar can
  be clicked, and the arrow keys work. When the computer can't keep up,
  "running at N×" still shows, now under the word Speed.
- **Checks:** traces match (33 cases, so the simulation is unchanged). The
  smoke test now clicks every speed and tries the arrow key: `errors []`.
  Fuzz (16 x 20 days, seed 1): only the known `stalled` kind, 16 flags.

## 2026-12-22 — the live site moves to commit f46626a

- **What changed:** https://choyun1.github.io/cat-colony-sim/ shows the merge
  of PR 74 instead of commit 3cb5189. It brings the speed slider and PR 71
  (part of the simulation step split into named functions, same behavior).
  The claude.ai artifact still shows v74. Cho said to update the live site.
- **Checks:** the page's scripts are the ones checked for PR 74 (33 trace
  cases match, smoke test `errors []`). The site built from it was opened at
  1400 and 390 px: the slider works, no page errors, and it is never wider
  than the screen.

## 2026-12-22 — step() split into named functions: 1.75x faster

- **What changed (`src/sim/step.js`):** as part of the names-and-comments
  pass (Cho asked on 2026-12-22 to split step() at the same time), step()
  is now a short list of calls to named functions: the world (weather,
  prey, traffic, wild animals), people and newcomers, 21 phases for each
  cat, meals, friendships and death records. The functions run in the
  same order, so the random draws are the same. Why it is faster: V8's
  optimizing compiler refuses functions over 60 KB of bytecode, and
  step() was over 114 KB (profile of 2026-12-21,
  `/mnt/project-files/diagnostics/profile-2026-12-21/`); the pieces are
  small enough to be optimized.
- **Behavior:** unchanged. Golden traces match (33 cases, every
  checkpoint identical), and the 32-map outputs below are identical.
- **32-map Default test** (`results/step-split-2026-12-22/`, before =
  step.js as of 8e77e39, after = the split; paired by map): seconds per
  map 161.9 before, 92.5 after, -69.4 ± 2.4, 1.75x faster; all 32 maps give
  identical outputs apart from the time. The machine was slower than on
  2026-12-21 (86 s/map after PR 29), so the ratio is the result, not the
  seconds.
- **Also found, not changed:** strays arrive 30% female (now marked a
  tuning guess in docs/SOURCES.md, area 5). In `kittenStages`, a mother
  counts a coyote in `S.wild` as a worry, but coyotes live in `S.coys`,
  so that branch never fires.

## 2026-12-22 — clock numbers follow the length of the day, part 1

- **What changed:** nothing in how the sim behaves. This is the first step
  toward 1,200-tick days (`docs/design/longer-days.md`, accepted by Cho on
  2026-12-22). Numbers that belong to the clock now follow `DAY` through two
  new helpers in `src/sim/constants.js`: `TICK_SCALE`, for amounts and
  chances per tick, and `clockTicks()`, for timers and checks every so many
  ticks. A day is still 600 ticks, where both change nothing.
- **Covered:** every file in `src/sim/` except `step.js`, which comes next:
  weather changes, the cold's energy cost, length of cat flu, the pause
  between litters, how often a mother nurses, how long a tom stays away from
  a queen after giving way, and how often rats feed.
- **Left in plain ticks on purpose:** walking, chases, how often animals look
  around, and how long a cat plays or sits on a perch.
- **Checks:** the 33 trace cases match the version before. Smoke test
  `errors []`. Fuzz (16 x 20 days, seed 1): only the known `stalled` kind,
  16 flags.

## 2026-12-22 — clock numbers follow the length of the day, part 2

- **What changed:** nothing in how the sim behaves. `src/sim/step.js` now
  follows `DAY` too, which finishes steps 2 and 3 of
  `docs/design/longer-days.md`. A day is still 600 ticks.
- **Sorted as the clock (same value per day at any day length):** weather,
  mouse births and deaths, food for bowls, energy use, healing, disease,
  cars and passers-by per day, dog visits, trap and street-dog times, fading
  of rank and fear, and how often a cat starts to play, perch, groom a friend
  or walk into a trap.
- **Left in plain ticks:** walking, chases, bites, how long a meal, a
  grooming, a nursing or a wait at a bowl lasts, and the checks animals make
  on the way (each such number stays as written).
- **Missed in part 1, fixed here:** the food a caretaker brings was
  `7 * food * DAY`, a per-tick amount times the day, so 1,200 ticks would
  have doubled it. The first probe in the design note had that doubled food.
- **Check for missed numbers:** a test copy (`stretch.py` in
  `results/longer-days-check-2026-12-22/`) sets 1,200 ticks a day, halves
  every speed and doubles the length of every action. Daily results should
  then equal the 600-tick sim, and any clock number still tied to the tick
  shows up as doubled. 32 Default maps (4 landscapes x seeds 1001 to 1008) x
  1 year, paired by map, 1,200 minus 600, mean ± SE:
  - Cats on the map, average: 45.9 to 46.4, +0.4 ± 1.0.
  - Births per day per map: 1.51 to 1.47, -0.03 ± 0.06.
  - Mice caught per day per map: 19.6 to 19.0, -0.6 ± 0.9.
  - Share of adults' time asleep: 40.6% to 40.0%, -0.5 ± 0.25 points.
  - Of 265 quantities, 25 differ by 2 SE or more; about 13 would by chance.
    Three are measured in ticks or seconds, so they should differ. Five are
    counts that about double (tags in play, grooming starts, escapes from
    dogs and coyotes, nursing starts, waits on a perch). From reading the
    code, I think these are actions that can restart every tick, because
    time spent grooming, energy and births don't move with them. The rest
    are small or rare (for example wounds +0.001 ± 0.0004 on a 0 to 1 scale,
    cats leaving the map 4.1 to 6.0 per map-year, +1.8 ± 0.8). I found no
    missed number behind them, but rare events can't be ruled out with 32
    map-years.
- **Checks:** the 33 trace cases match the version before. Smoke test
  `errors []`. Fuzz (16 x 20 days, seed 1): only the known `stalled` kind,
  15 flags; run before merging PR 84.
- Results are under review (produced with AI help).

## 2026-12-22 — a day is 1,200 ticks

- **What changed:** `DAY` goes from 600 to 1,200 ticks (step 4 of
  `docs/design/longer-days.md`, accepted by Cho). A year is still 40 days, so
  it is now 48,000 ticks. At 1x a day lasts 20 seconds instead of 10. Cats
  and people walk at the same speed on screen, so they get about twice as far
  in a day. The same seed gives a different story than before.
- **Retuned**, because the change alone moved these too far:
  - **Walking costs more energy:** 0.018 x speed for each tick of moving (was
    0.012), about 8 energy a day on top of the 30 for rest. A first try
    without this had 82 cats on average against 58, because cats spent less
    of the day getting to food and almost none starved. Tuning guess.
  - **Fed cats hunt less** (`FED_HUNTING` in `src/sim/decisions.js`): prey is
    worth 0.1 as much to a cat with 35 energy or more as to one with 10 or
    less. Direction from Silva-Rodríguez & Sieving 2011 (Conserv Biol
    25:808-815, abstract read): poorly fed owned cats were more likely to
    prey on wild vertebrates, odds ratio 4.7. The value is tuned to the 139
    to 329 mammals per cat per year of Loss et al. 2013.
  - **Coyotes, foxes, raccoons, opossums and skunks stay about half the
    night** (`NIGHT_OUT` in `src/sim/step.js`), then head home. Staying all
    night, coyotes killed about 7 times as many cats (16 maps x 1 year, 3.3
    against 0.4 a year per map). Tuning guess.
  - **Traps:** a cat near a baited trap is tempted 22% of the times it
    chooses (was 30%, but it now chooses twice as often). Tuning guess.
  - **Toms fighting over a queen** are checked half as often a day, and
    grooming and nursing remove 2/3 as many parasites per tick, to keep both
    near today's level per day.
- **Numbers missed in part 2, fixed here:** the ticks lived by adults and by
  unspayed queens (`S.adT`, `S.queenT`) added 120 per reading, which is now
  240. Without it, litters per queen would have read twice too high. The
  search for missed numbers did not catch them, because it looked for values
  that change and these should have doubled but didn't. The energy chart in
  the cat's panel had the same mistake.
- **32-map Default test** (4 landscapes x seeds 1001 to 1008 x 6 years; files
  in `results/longer-days-switch-2026-12-22/`), paired by map, 1,200 minus
  600, mean ± SE:
  - Cats, average over the run: 57.7 to 62.5, +4.8 ± 2.2. At the end: 59.2 to
    61.7, +2.5 ± 4.2.
  - Kittens that reach adulthood: 23.5% to 24.1%, +0.7 ± 1.2 points.
  - Litters per breeding queen per year: 1.36 to 1.27, -0.09 ± 0.02 (source:
    1.4, Nutter 2004).
  - Mammals killed per adult per year: 217 to 263 (source: 139 to 329).
  - Adults that starve, per 100 adult-years: 3.2 and 3.2. Killed by a coyote:
    2.5 to 1.6. Hit by a car: 4.2 to 3.6. (Pooled over maps, no SE.)
  - Cats adopted per map: 34.0 to 38.4, +4.3 ± 1.5.
  - Food eaten by raiders: 13,502 to 10,840, -2,663 ± 658.
- **32-map prey-only test** (no feeding, no people, no newcomers): cats on
  average 18.5 to 20.7, +2.2 ± 0.9. Maps with no cats left after 6 years: 10
  to 5 of 32.
- **What else is different** (final version, 16 maps x 1 year, same paired
  comparison): adults sleep 11.5 hours a day, was 9.6 (source: 8.9 to 12.2,
  Guitterres-Rivas 1980), and walk about 1.5 times as far (458 to 685 px a
  day, summed over 24-minute steps). They cross roads 1.8 times as often.
  Contests over food changed by +1.3 ± 0.7 a day per map, from 12.5, which is
  not clear. A caretaker's round takes about 6 hours instead of 13 (first
  probe in the design note; not measured again).
- **Run time:** 93 s per map in the Default test against 59 s, 1.6 times as
  long, with 4 maps at once.
- **Comparing with older results:** compare per day or per year, never per
  tick. `adT` and ages count ticks, so divide by 48,000 for years, not 24,000.
- **Checks:** traces re-recorded (33 cases). Smoke test `errors []`. Fuzz (16 x
  20 days, seed 1): only the known `stalled` kind, 16 flags.
- Results are under review (produced with AI help).

## 2026-12-22 — adopters come by day and leave before dark

- **What changed (`src/sim/step.js`, `sendAdopters` and the adopter part of
  `moveCaretakersAndAdopters`):** Cho noticed adopters hanging around until
  night. Each was told to look around for 420 ticks of a 600-tick day
  (about 17 hours), and appeared and vanished in the middle of a patch.
  Now an adopter starts beside the road nearest the spot they will visit,
  walks in at 2.4 px a tick (a caretaker's pace), looks around for 100
  ticks (4 hours), picks a cat as before (within 120 px, same weights) and
  walks back to the road.
- **Before dark:** nobody sets out in the last 150 ticks (6 hours) before
  nightfall, spots too far to reach and return from in time are skipped,
  and an adopter running late cuts the look short. In winter this means
  they come in the first hours of the morning.
- **Source:** none. The 4 hours, the 6 hours and the pace are guesses. A
  real visit is probably shorter, but at this scale an hour is 25 ticks.
- **Visits** (`visits.mjs` in the results folder below): on 12 one-year, one-patch maps (5 landscapes with seed 1001,
  Suburban edge with seed 1002 in 7 climates), adopters spent 0 ticks on
  the map after dark; before, 1,221 to 3,551 per map. A visit lasted 161
  to 196 ticks on average (map means); before, 561 to 779. Visits per map
  went from 8.2 to 10.6 a year; the Adopters setting of 2 a week asks for
  11.4. The old long visits kept others away, because a patch has room for
  one adopter at a time.
- **32-map Default test** (`tools/batch.mjs`, 4 landscapes x seeds 1001 to
  1008 x 6 years; files and full table in
  `results/adopter-visits-2026-12-22/`), paired by map, after minus before,
  mean ± SE. No summary measure moved by 2 SE or more:
  - Cats adopted per map over the 6 years: 48.8 to 51.5, +2.7 ± 1.9.
  - Kittens that grew up tamer from being near people (`socialized`): 86.6
    to 94.2 per map, +7.6 ± 7.0; per 100 births, 29.5 to 27.8, -1.7 ± 1.2.
  - Average tameness: 0.568 to 0.571, +0.002 ± 0.015.
  - Cats, average over the run: 52.1 to 54.1, +2.0 ± 2.2.
  - A small rise in adoptions, or a small drop in how many kittens are
    tamed, can't be ruled out with 32 maps.
- **Checks:** traces re-recorded (33 cases); the case with adopters off is
  unchanged, and the other 32 moved. Smoke test `errors []`. The fuzz test
  has a new check, `adopter-after-dark`, which flags the version before and
  not this one. Fuzz (16 x 20 days, seed 1): only the known `stalled` kind,
  15 flags.
- Results are under review (produced with AI help).

## 2026-12-22 — the land changes gradually through the year

- **What changed (`src/ui/paint.js`, `src/ui/looks.js`, drawing only):** Cho
  found the foliage changes jarring and asked for a gradual change.
  1. The background is still repainted 64 times a year, and when snow builds
     or melts or the field is harvested, but each new picture now fades in
     over the last one. The fade lasts as long as the last wait between
     repaints, 1.5 to 13 s, and 1.5 s after a skip.
  2. Bug fixed: a meadow's flowers and the trees in the woods drew from one
     random sequence, so whenever the number of flowers changed, the trees
     and hedge leaves got new places, sizes and kinds. Each meadow now has
     its own sequence, and every tree stays put all year.
  3. Each deciduous tree buds, turns and drops its leaves a little before or
     after its neighbors, by the same amount every year.
- **Source for the spread:** Denéchère et al. 2021, Int J Biometeorol
  65:369-379 (doi 10.1007/s00484-019-01762-6): the standard deviation of
  single trees' dates within a population averaged 4.0 days for budburst
  (range 1.7 to 9.7) and 8.5 days for autumn (4.2 to 15.7), over 14
  populations of 9 European species. Used as shares of a 365-day year.
  Guesses: a normal distribution cut at 2.5 standard deviations, spring and
  autumn timing independent of each other, and the same spread in all
  climates. How well the woods hide animals still follows the average tree.
- **Result:** share of the land that changes by more than 25 of 255 color
  levels within 0.2 s, worst moment in autumn on one Farmstead map in New
  England: before 8.1% at 1x and 8.4% at 8x, after 0% and 0.07%.
- **Cost:** on a 5x5 map, headless, a frame took 20.6 ms during a fade and
  17.6 ms without one (one run each). A repaint is not clearly slower.
- **Checks:** traces match (33 cases, so the simulation is unchanged). Fuzz:
  only the known `stalled` kind, 16 flags. Smoke test: the first run reported
  the dashboard's count of cats one short of the number alive, on the phone
  screen; a second run gave `errors []`. This is older than this change: on
  the version before, a newcomer or litter can be alive for a while before it
  is added to the archive that the dashboard counts from (1.6 to 2.7% of
  ticks on three Old city maps). Not fixed here.

## 2026-12-22 — neutering check against Miller 2014

- **Why:** Cho asked for a cross-check of neutering against the population
  model of Miller et al. 2014 (PLOS ONE 9(11):e113553), which neuters a fixed
  share of the intact cats every 6 months. No sim code changed.
- **How:** a new script, `tools/steady-neutering.mjs`, neuters each intact
  adult with a chance of 0 to 50% every half year (20 `DAY`), from outside
  the sim. Off in every run: the TNR program, neutering by caretakers,
  adoption, homes found by caretakers and animal control. 96 maps: Old city,
  seeds 1001 to 1008, 6 rates, isolated (`imm` 0, `dump` 0) or with the
  default newcomers, 4 untreated years and then 20 years of neutering. Runs
  and full numbers: `results/miller-neutering-2026-12-22/`.
- **Result:** cats in the last 5 years as a percentage of the same maps
  untreated, mean ± SE over 8 maps. Adults are 0.45 `YEAR` or older. Miller:
  Table S5, large urban, year 50, divided by its one untreated count (193).

  | Neutered every half year | Isolated: Miller | adults | all cats | Newcomers: Miller | adults | all cats |
  |---|---|---|---|---|---|---|
  | 10% | 87% | 130 ± 5% | 110 ± 4% | 96% | 125 ± 4% | 110 ± 4% |
  | 20% | 10% | 108 ± 15% | 84 ± 12% | 86% | 132 ± 3% | 105 ± 3% |
  | 30% | 0% | 82 ± 17% | 60 ± 13% | 67% | 136 ± 3% | 106 ± 2% |
  | 40% | 0% | 12 ± 3% | 8 ± 2% | 52% | 115 ± 9% | 88 ± 7% |
  | 50% | 0% | 4 ± 3% | 3 ± 2% | 44% | 124 ± 4% | 92 ± 4% |

  - **Isolated:** adults fall to half at about 35% per half year (read off
    the table by straight lines), against about 15% in the paper. At 40%
    all 8 colonies lost every intact female.
  - **With newcomers:** adults never fell below the untreated number. All
    cats, kittens included, were lower by 8.8 ± 4.2 of 110.8 at 50%.
  - Neutering did cut births: with newcomers, from 147 a year to 25 at 50%.
- **What offsets it:** with newcomers, from 0% to 50%, adult deaths fell
  from 42 to 19 per 100 adult-years, starvation among them from 12 to 1,
  and adults leaving the area from 26 to 4 per 100 adult-years. The share
  of kittens reaching adulthood rose from 28% to 48%.
- **Likely causes, not separated by a test:** in the code a neutered cat uses
  20% less energy (`step`, a tuning guess whose direction is cited), is less
  likely to leave (`step`), and fights less (`contests.js`); fewer kittens
  also means less crowding and less disease. Miller 2014 has a fixed adult
  death rate of about 10% a year and leaves out better survival with
  neutering on purpose. The guess made before the runs, that these colonies
  would shrink at lower rates than Miller's because more adults die, was
  wrong.
- **Against field data:** Gunther et al. 2022 (abstract; docs/SOURCES.md) saw
  no decline in highly neutered areas with untreated neighbors, and longer
  lives and more breeding offsetting neutering. So the direction is
  plausible. The size is not checked: citywide they got about -7% a year
  above 70% neutered.
- **Limits:** one landscape. 20 years against 50: the isolated colonies at
  30% were still falling, and 3 of 8 had no intact female left, so more
  years would bring the isolated results closer to the paper's. "Isolated"
  colonies still got about 1 to 2 replacement toms a year.
- **Checks:** an untreated 2-year run with the script gave the same counters
  each year and the same headcount each season as `tools/batch.mjs` with the
  same settings. The first 4 years are identical at all 6 rates for every
  seed. The share neutered per round came out at 9.7% to 51.8%, as set.
- Results are under review (produced with AI help).

## 2026-12-22 — mothers now notice coyotes near the nest

- **What changed (`kittenStages` in `src/sim/step.js`):** every 10 ticks a
  mother within 220 px of her young checks for danger near them. A coyote
  within 90 px was meant to worry her, but the code looked for coyotes in
  `S.wild` (foxes, dogs, bowl raiders) while they live in `S.coys`, so it
  never happened. It now looks in the coyotes' own list. A worried mother
  has the same 25% chance per check, at most once in 1.5 days, of moving a
  litter that is still in the nest. She does not charge the coyote. The
  25%, the 90 px and the 1.5 days are unchanged. Cho asked for the fix.
- **Source:** cats move their nests several times before weaning, and
  Feldman 1993 (Anim Behav 45, 13-23; only a summary of the abstract was
  read) suggests this hides kittens from predators and infanticidal cats.
  No source was found for moves triggered by a coyote; the values are
  tuning guesses.
- **How often it happens:** counted directly over the first 2 years on the
  24 maps other than Old city (mean ± SE over maps), 1.5 ± 0.3 nest moves
  per map because of a coyote, out of 32 nest moves and 103 births per map.
- **32-map Default test** (`tools/batch.mjs`, 4 landscapes x seeds 1001 to
  1008 x 6 years; before = `results/step-split-2026-12-22/after.jsonl`,
  after = `results/coyote-nest-moves-2026-12-22/after.jsonl`), paired by
  map, after minus before, mean ± SE, totals per map over the 6 years:
  - All nest moves: 67.7 to 71.3, +3.6 ± 2.7 (null).
  - Cats, average over the run: 52.1 to 53.6, +1.4 ± 1.2 (null). Kittens
    surviving to adulthood: 24.6% to 24.2%, -0.4 ± 0.8 points (null).
  - Kittens killed by coyotes: 1.8 to 2.8, +1.0 ± 0.8 (null). The fix does
    not show a protective effect.
  - Past 2 SE: average tameness 0.568 to 0.599, +0.030 ± 0.014; share of
    deaths from cars 4.7% to 3.9%, -0.8 ± 0.4 points; kittens starved 10.3
    to 12.1, +1.9 ± 0.9; kittens dead of cat flu 61.2 to 66.0, +4.8 ± 2.4.
    All are barely past 2 SE among more than 50 measures looked at, where
    two or three would be expected by chance, so none is claimed as an
    effect. More kittens starving could in principle follow from extra
    moves, but this test can't tell.
  - Old city has no coyotes: all 8 maps are identical.
- **Text:** the help's Kittenhood paragraph says so, and now says that she
  "sometimes" moves the litter after trouble. The event reads "Moved her
  kittens to a new nest after a coyote came near".
- **Checks:** traces re-recorded: 8 of 33 cases changed. Smoke test
  `errors []`. Fuzz (16 x 20 days, seed 1): only the known `stalled` kind,
  15 flags against 16 before.
- Results are under review (produced with AI help).
- **Merged with the adopters' daytime visits (the entry above):** the
  tests above ran before that change. On the merged version only the
  traces (re-recorded, 33 cases) and the smoke test were rerun, not the
  32 maps or the fuzz test.

## 2026-12-22 — newcomers enter the archive when they arrive

- **What was wrong:** the dashboard's sum (at the start + joined − left =
  cats now) could be short for two reasons. (1) Kittens born here enter the
  archive (`S.arch`) at birth, but abandoned pets, incoming toms and
  immigrants entered it only at the next `record()`, every 120 ticks, so a
  newcomer could be missing for up to 119 ticks (0.2 days). (2) A cat that a
  caretaker picks up for the vet or neutering was subtracted as "away" one
  tick before it left the map. The smoke test could fail by chance on this.
- **What changed:** `addNewcomers` in `src/sim/step.js` archives each
  newcomer as it arrives, and the dashboard counts a cat as away only once
  it is off the map. The archive entry also starts with the cat's real
  neutered state instead of "no" until the next `record()`.
- **What it moves:** only the archive, which the panels and the CSV export
  read and the simulation does not. A newcomer's `first_seen_day` in the
  export is now its arrival (up to 0.2 days earlier).
- **Checks:** with `S.arch` left out of the state hash, the page before and
  after match in all 33 trace cases at every checkpoint. With it included,
  243 of 287 checkpoint hashes differ, as expected, and random draws and cat
  counts are the same at all 287, so new golden traces are recorded. The
  smoke test has a new part: 20 days on one map (Suburban edge, seed 3003)
  with 29 arrivals, 16 litters and 4 pickups, checking the sum after every
  tick that changes who is on the map. The old page is wrong after 29 of
  those changes, the new one after none; the whole smoke test gives
  `errors []`. Fuzz (16 x 20 days, seed 1): only the known `stalled` kind,
  16 flags, as before. The 32-map test was not run, because the simulation
  itself is unchanged.
- **After merging main (up to PR 84):** the numbers above are from before
  the merge. On the merged version, random draws and cat counts match
  main's golden traces at all 287 checkpoints (236 hashes differ), and new
  traces are recorded. The new smoke test part saw 54 arrivals, 17 litters
  and 3 pickups with the sum never wrong; the whole smoke test gives
  `errors []`. Fuzz: only `stalled`, 14 flags. The comparison without
  `S.arch` was not repeated.

## 2026-12-22 — toms on the map father kittens again

- **The mistake:** in `breed` (`src/sim/step.js`) a mother's list of mates
  (`c.dads`) was cleared just before her kittens were made, so
  `pickDadFrom` always found it empty and made up a tom from outside. On 4
  maps (one per landscape, seed 1001, 60 days) all 412 kittens had an
  outside father, though 127 of the 130 litters had a mother who had mated
  with a tom on the map. The published v74 has the same mistake. Two
  things followed: kittens inherited nothing from the colony's toms, and
  the rule that a tom spares the litters of queens he mated with never
  applied. The type check of step.js (PR 79) found it.
- **What changed:** the list is cleared after the kittens are made. Cho
  said to fix and test it. This is what the help text already said, so the
  help text and the rates are unchanged.
- **Fathers now** (4 landscapes x 2 seeds x 80 days, 976 kittens in 290
  litters): 74 kittens (8%) have a father from outside, because the queen
  had no living mate from the map. Litters with several fathers:
  Farmstead 44 of 64 (69%), Suburban edge 20 of 56 (36%), Industrial lot
  37 of 59 (63%), Old city 67 of 111 (60%). Say 1999 found 70% to 83% in a
  dense town and 0% to 22% in the country, so the town is a little low
  and the farm far too high. Not changed; see docs/SOURCES.md, area 6.
- **32-map Default test** (`results/kitten-fathers-2026-12-22/`, 6 years,
  paired by map, both sides from before PR 80): cats on average over the
  run 52.1 before, 53.2 after, +1.0 ± 1.4 (null); cats at the end 48.6 to
  53.1, +4.5 ± 2.0; kittens born +0.7 ± 11.3 and kittens surviving to
  adulthood -0.008 ± 0.015 (both null); kittens killed by a tom 0.8 to 1.1
  per map, +0.3 ± 0.4 (null). Share of deaths from illness 0.628 to 0.659,
  +0.031 ± 0.013, and from predators 0.217 to 0.193, -0.024 ± 0.011.
  Mellows 0.155 to 0.120 of the cats, -0.035 ± 0.017; Hiders 0.136 to
  0.177, +0.041 ± 0.019. No colony died out on either side. Of the 26
  measures in the table 5 are at 2 SE or more, none above 2.4 SE; about 1
  would be by chance alone, so treat each one as weak.
- **Checks:** traces re-recorded, again after merging main up to PR 83.
  Smoke test `errors []` on that merged version. Fuzz (16 x 20 days, seed
  1): only the known `stalled` kind, 14 flags, run before PRs 76, 83 and
  84 were merged in. The 32-map test was not repeated after merging.

## 2026-12-22 — adopters can decide against a cat

- **What changed (`src/sim/step.js`, `ADOPTER_TAKES`):** Cho asked whether
  adopters always take a cat. They did whenever a cat out of its nest was
  within 120 px, even a lone, nearly wild one, because tameness only set
  which cat they picked. Now, having picked one, they take it with chance
  0.59 x its tameness (about 53% for a typical Mellow, 21% for a Bully, 5%
  for a Hider). Otherwise they leave without one. The adopter's info box
  says which it was, and `S.adoptDeclined` counts them.
- **Source:** 41% of shelter visitors who meant to adopt a dog and met one
  did not adopt it (Protopopova & Wynne 2014, *Appl Anim Behav Sci*
  157:109-116; read in a summary, not the paper). No such figure was found
  for cats. Multiplying by tameness is a guess; tamer cats being adopted
  more often is cited (Spehar 2019, `docs/SOURCES.md`).
- **32-map Default test** (`tools/batch.mjs`, 4 landscapes x seeds 1001 to
  1008 x 6 years; before = `results/adopter-visits-2026-12-22/after.jsonl`,
  after and full tables in `results/adopter-declines-2026-12-22/`),
  paired by map, after minus before, mean ± SE:
  - Cats adopted per map over the 6 years, all routes: 51.5 to 28.0,
    -23.5 ± 1.7. 20.4 adopters per map decided against a cat.
  - Cats, average over the run: 54.1 to 55.1, +1.0 ± 1.9 (null). At the
    end: 52.3 to 56.7, +4.4 ± 3.1 (null).
  - Kittens surviving to adulthood: 0.267 to 0.234, -0.032 ± 0.013.
    Share of deaths from starvation: 0.075 to 0.092, +0.017 ± 0.008. This
    fits cats that stay instead of being adopted competing for the same
    food, but that was not tested, and with 26 measures one or two would
    pass 2 SE by chance.
  - Share of cats that are Gremlins: 0.134 to 0.159, +0.025 ± 0.011. Old
    age as a share of deaths also passed 2 SE, at 0.001 to 0.002.
  - Average tameness: 0.571 to 0.584, +0.014 ± 0.013 (null).
- **Against real programs:** cats adopted, as a share of cats adopted plus
  adults that died or left, fell from 35.3% to 22.4%. Real programs: 27% to
  45% (`docs/SOURCES.md`, area 5). So adoption is now somewhat low. The
  number of visits (2 a week) is a guess; it is raised to 3 in the next
  entry.
- **Checks:** smoke test `errors []`. Fuzz (16 x 20 days, seed 1): only the
  known `stalled` kind, 16 flags. Traces re-recorded (33 cases);
  they still match after merging `main` (gradual foliage, type checks).
- Results are under review (produced with AI help).

## 2026-12-22 — adopters visit 3 times a week instead of 2

- **What changed (`src/sim/constants.js`, `P.rate`):** the default number of
  adopter visits per colony goes from 2 to 3 per 7 days. Since adopters can
  decide against a cat (entry above), fewer cats were adopted than in real
  programs. Cho asked for the increase.
- **Source:** the number of visits is a tuning guess, checked against the
  share of cats that real programs find homes for (27% to 45%,
  `docs/SOURCES.md`, area 5).
- **32-map Default test** (`tools/batch.mjs`, 4 landscapes x seeds 1001 to
  1008 x 6 years, the same page with `--set rate=2` and with the default of
  3; files and full tables in
  `results/adopter-visits-3-a-week-2026-12-22/`; run before merging PR 85,
  which lets toms on the map father kittens), paired by map, 3 minus 2
  visits, mean ± SE:
  - Cats adopted per map over the 6 years, all routes: 27.5 to 34.5,
    +7.0 ± 1.3. As a share of cats adopted plus adults that died or left:
    22.5% (880 of 3,913) to 25.7% (1,105 of 4,294), still just under the
    lowest real program (27%).
  - Cats, average over the run: 56.4 to 55.6, -0.8 ± 1.8 (null). At the
    end: 58.4 to 56.3, -2.1 ± 2.8 (null).
  - Fewest cats on any day: 30.3 to 27.8, -2.6 ± 1.2. Average age at death
    of adults: 3.13 to 2.95 years, -0.17 ± 0.06. With 26 measures, one or
    two would pass 2 SE by chance.
  - Average tameness: 0.586 to 0.563, -0.023 ± 0.013 (null).
- **Checks:** after merging PR 85: smoke test `errors []`; fuzz (16 x 20 days,
  seed 1) only the known `stalled` kind, 15 flags; traces re-recorded (33
  cases).
- Results are under review (produced with AI help).
## 2026-12-22 — Names and comments for the page code (ui/, first part)

- **What changed:** the names-and-comments pass, done for `src/sim/` in
  PRs 42 to 77, now covers ten of the thirteen files in `src/ui/` (all
  but the map drawing: `paint.js`, `draw.js`, `looks.js`, which wait for
  the foliage work to merge). Unclear local names are renamed (for example
  `bf`, `bv`, `rv` in the inspector became `bestFriend`,
  `bestFriendship`, `rival`), each function has a header comment, and
  blocks say what they do. Two unused locals were deleted (`ms` in the
  batch results, `lv` in the caretaker cards), and one unused lookup
  (`live` in the family tree).
- **Behavior:** unchanged. The page code draws no random numbers and
  changes no sim state differently; golden traces match (33 cases) and
  the smoke test gives `errors []`.
- **Also found, not changed:** the inspector's "Knows N bowls" and the
  cards' "Places known: bowls" count garbage piles and city scraps as
  bowls (anything a cat knows that is not water). The Reality check's
  "Kittens surviving to adulthood" counts a kitten that was adopted or
  removed as a survivor, since `S.kdead` counts only deaths.

## 2026-12-22 — the live site moves to commit 0c55534

- **What changed:** https://choyun1.github.io/cat-colony-sim/ shows the merge
  of PR 86 instead of commit f46626a. It brings PRs 76 to 87. The ones that
  change what the simulation does: the land changes gradually through the
  year (PR 78), adopters come by day and leave before dark (PR 80), the
  dashboard's joined minus left count is fixed (PR 83), mothers notice
  coyotes near the nest (PR 84), toms on the map father kittens (PR 85),
  and adopters can decide against a cat and visit 3 times a week (PR 86).
  Each has its own entry above. The claude.ai artifact still shows v74. Cho
  said to update the live site.
- **Checks:** run on this commit: traces match (33 cases), smoke test
  `errors []`, fuzz (16 x 20 days, seed 1) only the known `stalled` kind,
  15 flags. The site built from it was opened at 1400 and 390 px: every tab
  opens, no page errors, and it is never wider than the screen.

## 2026-12-22 — which effect of neutering keeps colonies from shrinking

- **Why:** in the check against Miller 2014 (entry "neutering check against
  Miller 2014"), Old city colonies shrank much less than the paper's. Cho
  asked which effect of neutering is behind it. No sim code changed.
- **How:** test copies of the page (commit 6c9dea9) with one effect off, or
  all three, neutered by `tools/steady-neutering.mjs` (new option
  `--keep-rank`):
  - *energy*: a neutered cat uses 20% less energy;
  - *leaving*: it never leaves when starving or pushed out, and half as
    often over empty bowls;
  - *fighting*: it escalates 40% less often, and its rank is halved.

  72 maps, Old city, seeds 1001 to 1008, 4 untreated years and 20 with
  neutering, paired by seed with the earlier runs. Files:
  `results/neutering-effects-2026-12-22/`.
- **Result:** adults in the last 5 years, mean ± SE over 8 maps. Untreated:
  77.3 ± 2.1 with newcomers, 71.0 ± 2.6 isolated.

  | Version | Newcomers, 30%: adults | change | Isolated, 20%: adults | change |
  |---|---|---|---|---|
  | all effects on | 104.7 ± 2.9 | | 75.2 ± 10.3 | |
  | energy off | 86.7 ± 2.1 | -18.0 ± 1.5 | 77.9 ± 3.1 | +2.8 ± 12.2 (null) |
  | leaving off | 96.8 ± 2.7 | -7.9 ± 1.2 | 89.7 ± 3.4 | +14.6 ± 11.6 (null) |
  | fighting off | 100.5 ± 4.2 | -4.2 ± 3.6 (null) | 95.2 ± 3.5 | +20.1 ± 8.0 |
  | all three off | 83.6 ± 2.6 | -21.1 ± 2.8 | 80.1 ± 3.5 | +5.0 ± 11.7 (null) |

  - **With newcomers**, neutering added 27 adults to the untreated 77.
    Turning off the energy saving removed 18 of them, leaving 8, fighting
    no clear number. The effects overlap, so they do not add up.
  - **With all three off colonies still did not shrink:** adults were 112 ± 5%
    of the same version untreated, all cats 91 ± 5% (Miller: 67%).
  - **Isolated:** no version came near Miller's 10%; all stayed at 108% to
    135% of the untreated adults. The +20 with fighting off leans on one map
    (seed 1002, 12 adults to 78), where all intact females had been lost by
    chance in the earlier run, so it should not be read as an effect.
- **Reading:** the energy saving is the largest single cause, but not the
  root one. Untreated, these colonies are crowded: 42 adult deaths and 26
  departures per 100 adult-years, and 147 births a year for about 77 adults.
  With 30% neutered every half year, births fall to 51, but even with all
  three effects off deaths fall to 24 and departures to 13. So fewer kittens
  leave room for the adults to live longer. That is reasoned from these
  counts, not tested by itself. In Miller 2014 crowding raises only kitten
  deaths, and adults die at a fixed rate until the colony hits its cap.
- **The 20% energy saving now has sources** (docs/SOURCES.md, area 3): 17.6%
  less after neutering (Merenda 2021) and 25% below the standard figure
  (Mitsuhashi 2011), abstracts read. It was marked as a tuning guess. No
  change recommended.
- **Limits:** one landscape, one neutering rate per condition, 20 years. A
  neutered cat's bigger appetite (x1.3 of the food past full) stayed on in
  every version.
- **Checks:** with the new option unused, the script reproduces an earlier
  run's first 5 years exactly. The all-off version, untreated and isolated,
  matches the normal page day by day for 5 years, so the edits touch only
  neutered cats.
- Results are under review (produced with AI help).
## 2026-12-22 — Names and comments for the map drawing (ui/, last part)

- **What changed:** the names-and-comments pass now covers the last three
  files in `src/ui/`: `looks.js`, `paint.js` and `draw.js`. Unclear names
  are renamed (for example `SL` became `seasonNow`, `L` `layout`, `small`
  `zoomedOut`, `px` `markerSize`), each function has a header comment, and
  the long painting functions and `draw()` say what each block draws. The
  usual short canvas names stay (`g` the context, `x`, `y`, `w`, `h`), as a
  note at the top of `paint.js` explains. One unused local (a grass color
  in `seasonLook`) is deleted.
- **Behavior:** unchanged. Drawing reads the sim but never changes it or
  draws from its random numbers; golden traces match (33 cases) and the
  smoke test's drawing checks give the same state, `errors []`.
