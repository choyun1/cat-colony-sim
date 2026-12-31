# Refactor the simulator into modules and publish it on GitHub Pages

Design note, 2026-12-20. Status: **answered** and built (see
the end).

## In short

`sim/colony.html` is one 374,420-byte file: 88 lines of CSS, 185 lines of
HTML and about 2,200 lines of JavaScript, 59 of them longer than 500
characters (the longest is 4,677). Simulation, drawing and controls share
one scope, so nothing can be run or tested without a browser, and a reader
cannot tell which code changes the colony and which only paints it.

The plan has four parts:

1. **Prove first, then move.** Before any code moves, build a tool that
   records a fingerprint of the full simulation state each simulated day
   for a fixed set of seeds and settings ("golden traces"). Every refactor
   PR must reproduce those traces exactly. A refactor that changes one
   cat's position by one bit fails.
2. **Split the file** into small JavaScript modules under `src/`: a
   simulation core with no browser code (it runs in plain Node) and a
   browser part (drawing, controls, panels). A small build step bundles
   them back into one self-contained HTML file, so the page still opens
   by double-click and can still go to the claude.ai artifact.
3. **Make it readable** module by module: normal line breaks, clear names
   for unclear local names and functions, comments that say why, and a
   source for each rate (see decision 9).
4. **Publish on GitHub Pages** with a workflow that builds the page on
   every merge to `main`. Cho has to switch one repository setting once;
   this session cannot do it (decision 7).

About 7 to 10 PRs, each reviewable on its own (decision 8). Nothing in the
plan changes simulation behavior; behavior changes stay separate work.

## Terms

- **Sim core:** code that changes the colony: map generation, routing,
  weather, cats, genetics, disease, caretakers, wildlife, `reset()`,
  `step()`. Today lines 280 to 1,792 plus a few pieces in the UI section,
  about 193 KB.
- **Drawing:** code that paints the map, cats, effects and charts (lines
  1,837 to 2,211, about 73 KB).
- **UI:** controls, panels, family tree, batch panel, CSV export (lines
  2,212 to 2,478, about 40 KB).
- **Golden trace:** for one seed and settings, a list of one hash per
  simulated day, computed from the full state (every cat's fields, every
  station's stock, wildlife, people, death counts, and the number of
  random draws so far), plus a full state snapshot at the end. Two
  versions "behave identically" when their traces match exactly for every
  case in the set.
- **ES module:** a JavaScript file that names what it imports and
  exports. Browsers load them natively, but not from `file://` pages.
- **Bundle:** one JavaScript file made from many modules by a build tool.
- **esbuild:** a widely used, MIT-licensed bundler, a single development
  dependency with no dependencies of its own.

## What I checked in the current file

- The sim core touches the page in one place only: the `$` helper is
  defined among the constants. No `document` or canvas calls happen
  before line 1,793.
- Drawing code never draws a random number: all 6 uses of `SR()`,
  `rnd()` or `gauss()` after line 1,793 are sim logic that sits in the
  wrong section (`leaveBody`, and `carerHands`, the caretaker vet trips,
  hand TNR and rehoming, inside the UI "trust" section). Those move into
  the core.
- The core calls two visual functions, `say` (speech bubbles, 9 call
  sites) and `scuffle` (fight dust). Both return early during batch runs
  and use `performance.now()`. They become optional hooks the browser
  fills in; the trace check will show whether they touch sim state.
- `astar()` times itself with `performance.now()` into `S.astarMs`. That
  is a diagnostic, not behavior, but it must be left out of the trace.
- Citations in the code today: 7 papers, 18 mentions (Burling et al.
  2017, Miller et al. 2014, Loss et al. 2013, Warner 1985, Nutter et al.
  2004, Foley et al. 2005, Andersen et al. 2004). Most rates have none.

I have not run anything. Node 22 is available in this cloud session;
Playwright and Chromium are preinstalled.

## Decisions

### 1. When to refactor relative to the v75 checks

v75 (three route fixes) still needs the fuzz test, the replay check and
the 32-map test against a v74 baseline.

- **A.** Finish v75 first with rebuilt browser tools, then refactor.
- **B.** Refactor first. Because the refactor reproduces v75 exactly, the
  v75 checks give the same answer afterward, and they can then run on the
  Node runner, which should be faster than driving a browser (not yet
  measured).
- **Recommendation: B**, with one step first: recover v74 from the
  artifact into git history (a tag `v74`). That is needed for the
  baseline either way, and for decision 6.

### 2. Module layout

Proposed, about 25 files of 100 to 600 lines each:

```
src/
  sim/                    no browser code; runs in Node
    random.js             seeded generator (mulberry32), rnd, gauss
    settings.js           P defaults, TOG, PRESETS, PRIOR, PREF, TY
    time.js               DAY, seasons, year phase, life clock
    map/terrain.js        height field, streams, roads
    map/tiles.js          genTile: houses, yards, water, woods, stations
    map/build.js          buildMap, water and road masks
    routing.js            crossesWater, route grid, A*, route cache
    weather.js            wxStep, climates, day length, snow
    spatialGrid.js        nearList, near, gFill
    senses.js             senses, sleep, catnaps
    cats.js               newCat, body condition, aging
    genetics.js           heritability, type assignment, coat genes
    social.js             toms, queens, fights, hierarchy, alliances
    wildlife.js           raiders, predators, dogs
    disease.js            URI, FeLV, FIV, contact, bites
    caretakers.js         feeding, trust, vet trips, hand TNR, rehoming
    trapping.js           TNR traps, animal control
    decisions.js          what a cat does next
    step.js               the tick
    world.js              reset(), the state S and map globals
    archive.js            archive, overlays data, record()
    hooks.js              say/scuffle hooks (no-ops by default)
  ui/                     browser only
    looks.js  paint.js  drawCat.js  draw.js  effects.js  charts.js
    controls.js  inspect.js  family.js  batchPanel.js  export.js
    main.js               wires everything, animation loop
  index.html  styles.css
tools/                    Node scripts (decision 6)
```

How state is shared:

- **A.** One exported `world` object holding what are globals today
  (`S`, `P`, `LY`, `ROADS`, masks). Smallest change; code reads
  `world.S.cats` or imports `S` the same way.
- **B.** A `Simulation` class, so one process can hold several colonies.
  Cleaner, but it touches nearly every line, which makes "identical
  behavior" harder to review.
- **Recommendation: A now.** B could come later if batch speed needs it;
  one colony per worker process already works.

### 3. Build step

- **A. No build.** Pages serves `src/` as ES modules. The page no longer
  opens by double-click (browsers block modules on `file://`), and the
  claude.ai artifact, which must be one file, would need a separate
  bundle anyway.
- **B. esbuild** bundles `src/` into one self-contained `dist/colony.html`
  (CSS and JS inlined, not minified, so it stays readable). `npm run
  build` takes well under a second. Node tools import `src/sim/` directly
  with no build.
- **C. A hand-written joining script** with no dependencies. It works only
  if modules give up `import`/`export`, which loses most of the point.
- **Recommendation: B.** Cost: one dev dependency and a `package.json`.
  `dist/` is not committed (its diffs would duplicate `src/`); the Pages
  workflow and `npm run build` make it.

### 4. How to prove behavior is unchanged

- A trace set of about 30 cases: all 5 landscapes, the 7 climates, each
  preset, TNR modes, the main toggles off, Noki & Meko on, `crQuit` and
  `crRel`, small and large `n0`. Each runs 1 simulated year (24,000
  ticks). My guess is 5 to 15 minutes in total, to be measured before
  the set is fixed.
- Traces are made from the **current** file first (through a test hook
  injected the way the old `make_fuzz.py` did) and committed, gzipped, as
  `tests/golden/`.
- Each refactor PR must match them exactly: same hashes, same number of
  random draws. Floating-point sums give different bits in a different
  order, so moving and renaming PRs must not rewrite arithmetic, even
  into equivalent-looking forms.
- The browser smoke test also runs with drawing on and compares its trace
  with the headless one, to catch drawing code that changes the colony.
- Same seed twice must give the same trace (the replay check comes free).

### 5. Renaming terse identifiers

`AGENTS.md` today says not to mass-rename (`P`, `S`, `TY`, `SR`, `c.tr`,
`c.kn` stay). A readability refactor is the time to decide this again.

- **A. Keep every name;** only add line breaks and comments.
- **B. Rename everything,** including cat fields (`c.E` to `c.energy`,
  `c.tr.esc` to `c.traits.escalate`) and batch output keys.
- **C. Rename functions and local variables whose meaning is unclear**
  (`gFill`, `dry`, `sres`, `_eb`, one-letter locals), keep the short
  core names and the fields of cats and of the state, which batch output,
  the CSV export, `results/exp5` and the notes all use, and add
  `docs/GLOSSARY.md` explaining each short name with its unit
  ("`c.E`: energy, 0 to 100").
- **Recommendation: C.** B would break the column names in existing
  results and every note that mentions them. Renames go in their own PRs,
  never mixed with moves.

Also: lines get normal breaks and indentation through Prettier, run once
per module as it is moved. Formatting changes no behavior, and the trace
check confirms it. `AGENTS.md` section 3 ("do not reformat wholesale")
would get an exception for this refactor.

### 6. Rebuilding the lost test tools

All new scripts with their own checks, not recreations presented as the
originals (`AGENTS.md` section 2):

- `tools/trace.js`: records and compares golden traces (decision 4).
- `tools/smoke.js` (replaces `ui4.js`): Playwright clicks through every
  landscape with drawing on; expects no page errors.
- `tools/fuzz.js`: random settings, runs a while, checks invariants: no
  NaN or infinite values, cats inside the map and off water, counts that
  add up (cats alive = start + births + arrivals - deaths - exits), no
  cat stuck on one spot for days. The old script's exact list of checks
  is lost, so this list is new and says so.
- `tools/run.js` and `tools/batch.js`: run maps in Node with no browser,
  writing the same JSON line format as `results/exp5`. Check: rerun a few
  exp5 maps on v74 and get the same lines, if the exp5 scenario settings
  can be reconstructed from its README (not yet checked).
- The analysis scripts (`cmp.py` and others) are not part of this
  refactor.

### 7. GitHub Pages

- **A. Deploy from a branch.** Needs the built file committed.
- **B. GitHub Actions workflow** (`.github/workflows/pages.yml`): on every
  merge to `main`, run `npm ci && npm run build` and deploy `dist/`.
- **Recommendation: B.** The page would be at
  https://choyun1.github.io/cat-colony-sim/. Pages is free for public
  repositories.
- **Cho has to flip one setting himself**, because this session's GitHub
  access cannot reach the Pages settings: Settings, Pages, "Build and
  deployment", Source: **GitHub Actions**.
- CSV export already falls back to a normal browser download when the
  claude.ai runtime is absent, so it should work on Pages (to be checked
  in the smoke test). Fonts load from Google Fonts as today.

### 8. Staging into PRs

Each PR must pass the trace check against `tests/golden/`.

1. This design note.
2. Recover v74 from the artifact and tag it; add `package.json`, the
   test hook, `trace.js`, `smoke.js`, `fuzz.js`; record golden traces
   from the current file. No sim change.
3. Pages workflow and an esbuild build that, for now, just copies the
   single file. Cho flips the setting; the current version goes live.
   (What it shows first: decision 10.)
4. Split CSS, HTML and JS into files; JS into modules exactly as written,
   plus Prettier. No renames.
5. Separate the core from the browser: move `carerHands`, trust and
   `leaveBody` into the core, add the hooks, add `run.js`. Traces match in
   Node and in the browser.
6. to 9. Renames, comments and the citation pass, two to four modules per
   PR (decision 9).
10. Update `AGENTS.md`, `README.md` and `docs/HANDOFF.md` section 4 to the
    new layout and commands.

### 9. Citing the source of every rate

Cho asked for every reference number to cite the paper it comes from.
Today 7 papers are cited in the code and most rates have no source.

- **A.** Cite only the numbers whose source is already known (in the
  code, the handoff's section 8, `NOTES.md`).
- **B.** Audit every behavioral constant. For each, a comment and an
  entry in a new `docs/SOURCES.md` table: constant, value, unit, what it
  does, source (author, year, page or table, link) and how the source's
  number became this value. Constants with no source found are marked
  **"uncited: tuning guess"**, never given an invented citation. Papers
  are found by real search and read before citing.
- **Recommendation: B, in the same module-by-module PRs as the renames,**
  done only as documentation: when a cited rate differs from the code's
  value, the PR lists it and the change waits for Cho, since changing a
  rate is a behavior change with its own 32-map test. This is the
  slowest part of the plan; the number of constants is not yet counted
  (I would guess a few hundred).

### 10. Which version GitHub Pages shows first

- **A.** The v75 candidate on `main` now, labeled as a candidate.
- **B.** v74, the published and checked version, until v75 passes its
  checks.
- **C.** Nothing until the refactor is done.
- **Recommendation: B.** It matches the claude.ai artifact and has passed
  its checks. Pages moves to v75 when Cho says go after the v75 tests.

### 11. The claude.ai artifact

- **A.** Keep publishing there too (from the same built file).
- **B.** Retire it; Pages becomes the only public copy.
- **Recommendation: A** until Cho decides otherwise; it costs one upload
  per release.

## Questions for Cho

1. Refactor before the v75 checks (decision 1)?
2. A build step with esbuild and `package.json` (decision 3)? Opening the
   page by double-click would then need `npm run build` first, or the
   github.io link.
3. How far to rename: C (unclear locals and functions, glossary for the
   rest), A or B (decision 5)? And may `AGENTS.md` allow the one-time
   reformat?
4. Citation audit as in decision 9 B, documentation only?
5. What Pages shows first (decision 10), and keep the artifact (11)?
6. Will you flip the Pages source to "GitHub Actions" when PR 3 lands?

## What came of it

(Dated lines are added here as work lands.)

- 2026-12-20: Cho chose the recommendation for questions 1 to 5 (refactor
  before the v75 checks; esbuild build step; rename option C with a
  glossary and a one-time reformat; citation audit as documentation only;
  Pages shows v74 first and the claude.ai artifact stays), and turned on
  GitHub Pages with the Actions source (question 6). PR 2 merged this note.
- 2026-12-20: v74 recovered from the artifact into the history (commit
  c4a4294, to be tagged v74), and the Pages workflow added, publishing
  that commit's file (PR 3). The planned "copy the file through esbuild"
  step became a small wrapper script instead, since there is nothing to
  bundle until the split.
- 2026-12-20: test harness merged (PR 5): golden traces, smoke and fuzz
  tests. The fuzz test found three bugs, fixed with Cho's go in PRs 7, 8
  and 9.
- 2026-12-20: a scan of the script found 77 top-level `let` variables,
  36 of them reassigned outside the section that declares them (for
  example `S` and `SR` in `reset()`, `busy` in the batch and control
  code). ES modules cannot assign to an imported variable, and they also
  change evaluation order and switch on strict mode. Cho chose to split
  in two steps: first ordered files joined into one scope (no code
  change), then real modules one area at a time. Step 1: `src/`,
  `tools/build.mjs` and a CI check that the built page matches (PR 10).

- 2026-12-20: step 2 begun. `tools/build.mjs` now bundles `src/` with
  esbuild: files with `import`/`export` are real modules, and the files
  not yet converted are joined into one "legacy chunk" that keeps the
  shared scope. Before bundling, the build checks load order (no file
  reads, while it loads, a name from a file that loads later), undefined
  names, assignments to imports and duplicate top-level names. First
  modules: `sim/constants.js` (with `setSR()`, since `reset()` replaces
  the random generator) and `sim/spatial-grid.js`; the shared variables
  that several files reassign moved to the legacy piece
  `sim/shared-state.js` until their owners become modules (PR 11).
- 2026-12-20: PR 11 merged. Next modules: `sim/map/terrain.js`,
  `sim/map/tiles.js` and `sim/routing.js`. The map variables moved from
  `sim/shared-state.js` into `sim/map/tiles.js`, their only writer;
  `buildMap` clears the height field with `clearHeightField()` from
  terrain. The load-order check now counts only reads (it had counted a
  declaration's own name, which runs nothing) (PR 12).
- 2026-12-20: PR 12 merged. Next ten files became modules: weather,
  cats, genetics, toms and queens, wildlife, disease and life cycle,
  people, knowledge, rats and caretaker lives. `step()` sets the
  palatability of the current meal with `setFP()` (PR 14).
- 2026-12-20: PR 14 merged. Contests, decisions, movement, step and
  archive became modules with only import and export lines added. Left
  as legacy pieces in `sim/`: `shared-state.js`, `reset.js` and
  `overlays-and-records.js`, whose variables the UI files also assign
  (PR 15).
- 2026-12-21: PR 15 merged. The last files became modules: shared state,
  reset, overlays and records, and all of `ui/`. The 19 variables that
  one file declares and others assign (`SEL`, `S`, `busy`, overlay and
  family-tree state, `INFO`, `bg`, `scale`, `dpr`, `eco`, ...) got setters
  beside their declarations; the 36 assignments call them. Every file in
  `src/` is now a module, and step 2 is done. The load-order check now
  treats event handlers and timers as not running at load (PR 16).
- 2026-12-21: PR 16 merged (step 2 done). Step 3, sim core apart from
  the page: `ui/trust.js` moved to `sim/trust.js`; the LOOKS table, its
  keyframe helpers and `woodsCover` moved to `sim/season-looks.js`; the
  simulation calls the page's speech bubbles, fight clouds, resize and
  repaint through `sim/view-hooks.js`, which the page fills in. The build
  now fails if a file in `sim/` imports from `ui/` (PR 17).
- 2026-12-21: PR 17 merged (step 3). Step 4, batch runs: plain Node and
  Chromium round `Math.sin`, `exp`, `log` and similar functions
  differently in the last bit, so a Node runner cannot reproduce the
  browser's runs. Cho chose to run batches in headless Chromium:
  `tools/batch.mjs` runs maps in pages like the trace tool and compares
  two batches paired by map (PR 18).
- 2026-12-21: PR 18 merged. Prettier pass started (PR 22):
  `sim/map/terrain.js`, `sim/map/tiles.js` and `sim/routing.js`
  reformatted (print width 100, single quotes, quoted object keys left as
  written). `tools/same-code.mjs` checks that the built page's code is
  token for token the same; files not yet reformatted are listed in
  `.prettierignore`.
- 2026-12-21: PR 22 merged. Prettier, second area (PR 23): constants,
  view hooks, shared state, weather, spatial grid, cats, genetics, toms
  and queens, wildlife, disease and life cycle. Same code token for
  token.
- 2026-12-21: PR 23 merged. Third area (PR 24): people, knowledge, rats,
  caretaker lives, trust, season looks, reset. Cho judged the trace and
  smoke runs on each reformat PR overkill: from PR 25 on, reformat PRs
  get only the same-code and format checks, and traces and smoke run
  once after the last file.
- 2026-12-21: PR 24 merged. Fourth area (PR 25): contests, decisions,
  movement, step, archive, overlays and records; every file in `sim/` is
  now reformatted.
- 2026-12-21: PR 25 merged. Fifth and last area (PR 26): the ten files in
  `ui/`. Every JavaScript file in `src/` is now reformatted. The page
  template and style sheet stay as written: Prettier changes the page's
  own text there (spaces between HTML tags, spaces in CSS custom property
  values), which `tools/same-code.mjs` cannot prove harmless.
  `.prettierignore` now lists only those two. Traces, smoke and fuzz run
  once on the result.
- 2026-12-21: PR 26 merged (Prettier pass done). `docs/GLOSSARY.md`
  explains the short names that stay (PR 27); renames of unclear
  functions and locals follow, one area per PR.
- 2026-12-21: Renames of unclear top-level names done (PRs 28, 30, 31);
  locals are renamed only where code is touched later (Cho's choice).
  Citation audit started: `docs/SOURCES.md` with area 1, disease
  (PR 32). No rate changed.
- 2026-12-21: Cho chose rate changes from area 1: FIV's illness effect
  x2 to x1.2 (PR 33); cat flu's length tied to YEAR, no change at
  default (PR 34). Area 2, life cycle and breeding, added to
  `docs/SOURCES.md` (this PR); no rate changed.
- 2026-12-21: PR 35 merged (area 2, and `BREED` 1.95 to 6.0, Cho's
  choice). Area 3, food, hunting and body condition, added to
  `docs/SOURCES.md`; no rate changed.
- 2026-12-22: PR 36 merged (area 3; a mouse 10 to 4 energy and Mouse
  dodge chance 0.5 to 0.65, Cho's choice). Area 4, deaths from cars,
  predators and weather, added to `docs/SOURCES.md`; no rate changed.
- 2026-12-22: PR 37 merged (area 4). Areas 5, people, and 6, behavior,
  added to `docs/SOURCES.md`, which completes the citation audit; no rate
  changed. The open points are listed there under "Differences to decide".
- 2026-12-22: GitHub Pages now publishes every merge to `main` by itself
  (Cho's choice), replacing the pinned version of decision 10.
  `.github/pages-version` can still hold it at an older commit.

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review.
Nothing it found changes a decision. The text above is left as it was written, so read it with these
corrections. Scripts: `results/design-note-reviews-2026-12-30/refactor-and-pages/`.

1. **Matching traces do not prove that behavior is identical.** They prove it for what the traced
   cases reach. PR 9 changed 2 of 32 maps and no trace, and a tiny change to the breeding rate
   failed no case (`notes/NOTES.md`).
2. **The Classic map was not traced during the refactor.** The case with that name ran on an
   industrial patch until 2026-12-22. The review compared the real Classic map across PRs 10 to 17
   and 30 to 31, and every hash was the same.
3. **The tests differ from the plan.** Traces are taken every 5 days, not every day, and there is no
   final snapshot. The planned fuzz check that cats add up was never written, and a death counted
   twice was found only on 2026-12-30. What came of it (2026-12-31): the check is written (#155,
   `notes/2026-12-31-cat-count-and-batch-version.md`).
4. **"Completes the citation audit" goes too far.** Every area was reviewed, but some constants were
   grouped with "see code" or not listed, such as the 8 days over which past contests fade.
5. **The simulation touched the page in more places than one.** `reset()` resized the canvas,
   `step()` repainted it, and four places read the woods cover from the drawing code. PR 17 fixed
   this.
6. **The recovered v74 holds up as far as tested.** On 8 maps for one year, cats, mice, FeLV cases,
   and average age match the saved v74 runs exactly.
7. **Small errors:** 19 of the 59 long lines were JavaScript, not all. The drawing code was about 68
   KB, not 73. The built page is committed, unlike decision 3 says.

**Not verified:** exp5 after year 1, and the GitHub Pages settings.
