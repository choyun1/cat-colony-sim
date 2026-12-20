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
- Not run: the 32-map Default test (no baseline yet). 8 days is short
  for population effects; rat numbers and cat body condition over a
  year are unchecked. Scripts: project files,
  diagnostics/rats-2026-12-20/.
