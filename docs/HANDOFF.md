# Handoff: cat-colony-sim (feral cat colony simulator)

Written for a new Claude thread (Claude Code or a Claude Project) picking up this project cold. Read all of it before touching code. The owner is **Cho** (Adrian Cho).

---

## 0. How Cho wants to work (follow these strictly)

1. **Answer his questions first. Do not start work, edit code, or run simulations until he explicitly says to.** "Sounds good", "ok" or "makes sense" is *not* a go-ahead. "Do it", "yes do X", "go", "run it" is. When a question and a task arrive together, answer, then ask.
2. **For big builds, ask clarifying questions before building.**
3. **Make things extremely clear.** He wants to really understand what the code does. Explain mechanisms plainly, with numbers.
4. **Honest, calibrated results.** Report effects with ± (standard error), paired by seed. Say when something is a null result, when a number is a guess, and when you haven't checked. Never present a sloppy number: he will catch it (e.g. "19 deaths among roughly 10 cats" without explaining turnover drew a fair rebuke).
5. **Bias defaults toward slightly more cats rather than fewer.**
6. **American spelling everywhere**, in chat and in all code, UI text and docs.
7. Realism matters: when adding behavior, check the literature (and cite it) rather than inventing rates.
8. Keep explanations of stats concrete, with worked numbers.

Cho has two barn kittens, Noki (cream classic tabby with white) and Meko (orange mackerel tabby). They appear in the sim as optional named "main characters" (the MC toggle).

---

## 1. What this is

A browser-based, agent-based simulator of a feral/community cat colony. It started as a hawk–dove game theory toy (bully vs. peaceful cat types at food bowls) and grew into a realistic colony model. It has:
- generated maps (Farmstead, Suburban edge, Industrial lot, Old city, Mix), with roads, streams, terrain, buildings, sheds, woods and crops;
- six personality types (Bully, Gremlin, Bold, Mellow, Loner, Hider: see `TY`) with heritable traits; "Affectionate" etc. are names of starting-mix presets (`PREF`, `PRESETS`), not types;
- caretakers who feed, build trust and trap-neuter-return (TNR);
- prey (mice, birds, rats), raiders (raccoons, opossums, skunks), predators (coyotes, foxes, raptors), stray dogs, cars, animal control and neighbor complaints;
- disease (cat flu/URI, FeLV, FIV), seasons and weather, seven climates, sleep, thirst, kittens and mothers;
- spatial memory and A* routing around water;
- an in-page batch/A-B runner and a CSV export.

Everything is in **one self-contained HTML file**: `sim/colony.html` (~374 KB, ~2,500 very long lines).

### Published artifacts (claude.ai)
- **Simulator**, artifact version 74: https://claude.ai/artifact/XrW26k7ThLa1qCNXrfJH5o
  - runtime contract 0.2.110; capability `{downloads:true}`.
  - Publishing is done from a claude.ai chat with the Artifact tool, by updating that URL.
- **Dashboard** (Dashboard artifact type): https://claude.ai/artifact/AvESNM9EwFvTQKpq18Lwzh
  - Its content lives in the artifact's data store, not in a published file (see §7).

---

## 2. Repo layout

```
sim/colony.html                 THE program. v75 candidate (v74 + route fixes, see §5). Not yet published.
sim/colony.v74-published.html   Exactly what artifact version 74 contains.
tools/make_fuzz.py              Builds fuzz.html = colony.html + a test hook. RUN AFTER EVERY EDIT.
tools/batch_default.js          Default-settings batch (4 landscapes x N seeds, 1001..). Resumable.
tools/batch_scenarios.js        12-scenario paired comparison batch (seeds 2001..). Resumable.
tools/ui4.js                    UI smoke test: clicks through every landscape with drawing on. Expect "errors []".
tools/fuzz.js                   Randomized settings fuzz test. Expect "ISSUES {}". ~10+ min.
tools/loaderr.js                Page-load error check.
tools/replay.js                 Determinism check: same seed+settings must give identical state.
tools/diag/*.js                 One-off diagnostics kept as examples (collapse replay, stuck-cat tracker, causes of death, etc.)
analysis/cmp.py                 Paired scenario-vs-Default comparison: python3 analysis/cmp.py <dir with out_*.jsonl>
analysis/msum_all.py            Per-landscape summary of a Default batch.
analysis/aggregate.py           Builds the dashboard's upper-section datasets from a Default batch.
analysis/agg3.py                Builds the dashboard's experiments datasets from a scenario batch.
results/exp5/                   v74 comparison batch: 288 maps, comparison.txt + runs.jsonl.gz
results/exp4/                   v73 comparison batch (168 maps): runs.jsonl.gz
results/ftAJ/                   v74 32-map 6-year Default test (baseline for the route-fix test)
dashboard/index.html            Dashboard page text, prepared with layout fixes but NOT yet uploaded (see §7)
dashboard/experiments_data_v73/ The experiments datasets currently live on the dashboard (from exp4/v73)
notes/NOTES.md                  Running lab notebook: every version, change, test and result. Read the last ~150 lines.
```

---

## 3. Running it

### In a browser
Open `sim/colony.html`. The Google Fonts request may fail offline, which is harmless.

### Headless (Node + Playwright)
Setup:
```
npm i playwright && npx playwright install chromium
```
All scripts load `fuzz.html` (or `colony.html`) from the **current directory** via `file://process.cwd()`. So:
```
mkdir run && cd run
python3 ../tools/make_fuzz.py ../sim/colony.html fuzz.html
cp ../sim/colony.html .                                # ui4.js loads colony.html
node ../tools/ui4.js                                   # expect: errors []
timeout 1200 node ../tools/fuzz.js > fz.log            # expect: ISSUES {}
```

### Batches
Each worker is one process and runs one map at a time. Run one worker per core. Output is one JSON line per finished map in `out_<worker>.jsonl`. Restarting skips finished jobs.
```
# Default batch: NSEED seeds x 4 landscapes, YEARS years each
cd somefolder && cp ../tools/batch_default.js . && python3 ../tools/make_fuzz.py ../sim/colony.html fuzz.html
NSEED=8   node batch_default.js 0 2 6 &  NSEED=8 node batch_default.js 1 2 6 &  wait     # the "32-map test"
NSEED=100 node batch_default.js <w> <nw> 10                                               # the 100-map dashboard run (exp6)
# Scenario comparison: NSEED x 12 scenarios x 4 landscapes
NSEED=6 node batch_scenarios.js <w> <nw> 10
python3 ../analysis/cmp.py .
```
Speed: about 80–190 s per 10-year map per core; the old city (90+ cats) is slowest. On the old 2-core cloud box, 288 maps took about 7 hours and 400 maps would take about 10. More cores scale nearly linearly.

### Batch output format (important gotcha)
- Each line has `{seed, land, scen, years:[...], seas:[...], extinct, maxC, minC, ...}`.
- **`years[i]` are CUMULATIVE totals since the start, not per-year.** To get years 5–10, take `years[9] - years[4]`.
- `adT` is adult-time in ticks. Adult deaths per adult-year = deaths / adT × 24000.
- `seas[i]` is a per-season snapshot: cats, adults, kits, neut, ty (type counts), thin, thirsty, etc.
- `adD` and `kD` are adult and kitten deaths by cause. They include "Adopted", "Dispersed" and "Removed", which are exits, not deaths; exclude those for mortality.

---

## 4. Architecture of colony.html (where things are)

Line numbers are approximate. Search for the `// ----------` section comments.

- **Constants (≈282–297):** `TY` (types), `DAY=600` ticks, `BOUT`, `CELL=100`. `P` holds all settings with defaults (e.g. `n0:36` starting cats, `food`, `st` stations, `tnrMode`, `climate`, `seed` random by default). `TOG` lists the toggles; `PRESETS` the type mixes.
- **Time:** a season is `P.slen` (10) days. YEAR = 4 × 10 × 600 = 24,000 ticks, so a sim year is 40 days. Life-cycle durations are fractions of a year.
- **Randomness:** all sim randomness goes through `SR` (`mulberry` seeded from `P.seed` and the run index `P.rix`) and is set in `reset()`. Only these use `Math.random`: the default seed, the dice button, and the scuffle dust (visual only). **Any new sim randomness must use `SR()`/`rnd()`/`gauss()`, never `Math.random`, or replay breaks.**
- **Map generation (≈301–600):** height field, `traceStream`, `traceRoad`, `genTile` (house, yard, water, woods, feeding stations, sheds, per landscape kind), `buildMap`. Water mask `WM`, road mask `RM`.
- **Geometry and routing (≈599–650):**
  - `crossesWater` samples a line every 8 px.
  - `routeGrid` is a 16-px A* grid, now with an edge mask `_eb`.
  - `astar0` and `route()` (cached, `sres` start bucketing), `routeLen`.
  - Cats get a route when a straight walk to their target crosses water (in `step`, the `c.rt`/`c.via` logic). `BRIDGES` are fallbacks.
- **Weather and climate (≈655–735):** `wxStep`, `CLIMS` (New England default, plus Pacific Northwest, Gulf South, Desert Southwest and others), day length by latitude `CLAT`, snow, heatwaves.
- **Spatial grid (≈736):** `nearList`, `near`, `gFill` for cats, prey, wild animals, humans and walkers.
- **Senses, sleep, catnaps (≈747–760).**
- **Cats (`newCat`, ≈760):** E (energy 0–100), hyd (hydration), tr (expressed traits esc/cau/soc/tame/spd/sen/learn/play), G (genes), kn (Map of known places: bowls and water), fr (friendships), bc (body condition), neut, fem, litter, etc.
- **Genetics (≈783):** heritability `H2=.45`; kitten genes are the parents' mean plus scatter; type by nearest trait profile; coat genetics (O, D, A, mackerel, white spotting).
- **Toms, queens, fights (≈812).** **Wildlife (≈823).** **Disease (≈837):** `infectURI`, FeLV, FIV, `contact`, `bite`.
- **`reset()` (≈1038). Decisions (≈1108):** cats act only on what they can sense plus memory. `moveAround` handles local water avoidance.
- **`step()` (≈1232):** the main tick. Weather, harvest, caretakers' daily block (feeding, trips, quitting/`crQuit`, reliability `crRel`, `lifeDay` for the caretaker life cycle, replacements, neighbors), per-cat logic, raiders, dogs, animal control, etc.
  - **Feeding stations:** objects in `S.stn` (`stock` is the food), `S.act` = active stations. A caretaker refill adds a fixed amount scaled by `P.food`, `P.share`, the caretaker's `gen` and the season, capped by `STOCKCAP` (1500). **It does not scale with colony size.**
- **Archive, overlays, drawing (≈1793–2210):** `paintBg`, `drawCat`, `draw`, `drawCharts`. Seasonal looks per climate.
- **Batch runner (≈2212–2264):** `runBatch` handles in-page A/B. "Same map every run" keeps the seed and varies `P.rix`.
- **UI (≈2264–end):** controls, trust, inspect pane, info cards, family tree, female lines, overlays, CSV export, `loop`. There's a track button that opens a corner pane for the selected cat, and an overlay toggle.

Helpers often used in diagnostics through the hook: `m.S` (state: cats, stn, act, carers, deaths, wild, dogs...), `m.P`, `m.step()`, `m.reset()`, `m.water(x,y)`, `m.inRoad(x,y)`.

---

## 5. Current state at handoff (2026-12-19)

### Published: v74
Changes in v74:
- full seeding and determinism;
- range shift for harassed cats: they move to the colony's edge, and some young cats leave (Bradshaw 2012 ch. 8; Devillard et al. 2003);
- water trips diverted by people or dogs are retried after about 2 hours instead of being written off for a day;
- farm and suburb caretakers are 20% more generous;
- suburban yard water: porch pet bowl and sprinkler;
- new experiment settings `crQuit` (year when all caretakers quit, with no replacement) and `crRel` (reliability multiplier).

### Unpublished: v75 candidate = `sim/colony.html`
This version has three routing fixes, found by replaying a collapsed suburb map (seed 2004). Twenty or more cats starved on a stream bank about 80 px from a full bowl:
1. **Edge mask.** `routeGrid` marked a 16-px square as water only if its *center* was water, so thin or diagonal stream strips fell between centers and A* "found" a crossing. The cat's step check then rejected the route, it re-planned the same route, and this repeated forever. Fix: an 8-neighbor edge mask blocks a step whose center-to-center line touches water.
2. **Snapping.** `dry()` (snapping A* start and end to dry squares) could snap to the far bank. Fix: prefer squares reachable without crossing water.
3. **Route cache.** The cache shared a route among starts in the same 48-px block, even across a stream. Fix: if the first leg from this start crosses water, recompute and cache under a finer key.

Status: the suburb 2004 map no longer collapses from stalls. `ui4` is clean.

**Still to do before publishing v75:**
- `fuzz.js` (expect `ISSUES {}`) and `replay.js`.
- **The 32-map test** (`NSEED=8`, 6 years, Default) compared against `results/ftAJ`. It was running in the old session when this was written, and its results did not transfer, so rerun it.
- Then publish to the simulator URL with a version label.

---

## 6. Open work, in suggested order

1. **Verify the route fix** with the 32-map test above, using `msum_all.py` on both folders. Expect suburb and farm colonies somewhat larger and suburb starvation lower. Report the differences to Cho with ±.
2. **Illness (step 3, in progress).** Cat flu and "Disease" are the biggest killers after adoption and dispersal. Interim numbers from exp5 Default, years 5–10, computed correctly from cumulative differences:
   - **Adults:** illness kills about 9–10 per 100 adult-years on every landscape. Cars kill 1.3–7.4 and starvation 2.4–7.2.
   - **Kittens:** on the farm, 12.4 births per map-year against 12.5 kitten deaths and exits. In the old city, 55.9 against 36.7. Flu and disease are the top kitten killers everywhere. (Real feral kitten loss is roughly 75% before 6 months — Nutter et al. 2004 — so high kitten loss may be fine; adult illness deaths need a literature check.)
   - **Farm seed 2003:** after a crash, it stayed at 5–14 cats for 9 years despite full bowls. In years 3–6 there were 19 deaths (flu 6, disease 4, cars 5, starved 2, coyote 1, raptor 1) against at least 28 births and arrivals.
   - Questions: Is adult URI/"Disease" mortality realistic? Is small-colony mortality per cat too high (endemic flu, cars)? Why doesn't a well-fed small colony rebound?
   - **Diagnose and report to Cho before changing anything.**
3. **Caretaker food doesn't scale with colony size** (a fixed refill). This contributes to boom-and-bust cycles after kitten booms. Real caretakers usually put out more food when they see more cats, up to a limit. This is a candidate change, to raise with Cho rather than doing it unasked.
4. **The 100-map dashboard run (exp6):** `NSEED=100`, 10 years, Default, on the final version. Then **rebuild the dashboard** (§7). If v75 changes the numbers a lot, also rerun the 288-map scenario batch (`NSEED=6` with batch_scenarios.js) so the dashboard's experiments section matches.
5. **Speed:** consider splitting the simulation core from the drawing code so batches run in plain Node with no browser, then profile. It's worth it before long batches.
6. Older parked ideas are in NOTES.md.

### Latest comparison results (exp5, v74, before the route fix)
These come from `results/exp5/comparison.txt`: the last 5 of 10 years, each scenario minus Default on the same seed, ± SE, n = 24 (6 seeds × 4 landscapes).

| Scenario | Cats | Other notable effects |
|---|---|---|
| Caretaker quits (year 3), no replacement | −24.7 ± 3.4 | Neutered share −19 points, adult mortality +14 points. Old city −46 cats. No extinctions. |
| Unreliable caretaker (crRel 0.55) | −5.5 ± 2.3 | Neutered share −11 points (fewer hand TNRs) |
| Caretakers never leave | +2.7 ± 2.2 | Null |
| No TNR | +6.4 ± 3.1 | Neutered share −36 points |
| TNR campaign | −6.6 ± 3.1 | Old city −24 cats |
| No animal control | +3.2 ± 2.7 | Adult mortality −7.8 points |
| Pacific Northwest / Gulf South / Desert Southwest | +4.3 / +3.6 / +0.1 | All roughly null |
| Bully-heavy / Peaceful start | −2.7 / +0.5 | Peaceful start's earlier neutering gap is gone over 10 years |

Default end cats: farm 29.6, industrial 26.6, old city 90.1, suburb 24.3. Two of the 12 farm and suburb Default maps collapsed (suburb 2004 from the route bug; farm 2003 see above), which inflates the suburb differences.

---

## 7. Dashboard

The dashboard is a Dashboard-type artifact. Content is in its data store, managed with the ArtifactData tool from a claude.ai session:
- `datasets/<id>` = `{title, description, source:{kind:'file', url:'/_blob/<asset id>', name, format:'json'}, updated:{at, by}}`. Each data file is uploaded first as an asset (Artifact publish with `asset:true`, one file per call), then pointed to.
- `files/index.html` = `{text}`: the page. It starts with `<meta name="dash-one-writer">`.
  - One-writer rule: scripts outside a drawing only set class, style or hidden. Anything the data decides goes inside `data-draw` elements via `dash.draw`.
- `data/users/me/check` reports page faults after load.
  - The last check flagged `stray_write` at exp-esc-leg and `labels_cut` on the pop-*, types and dis charts.
  - `dashboard/index.html` here fixes both (right margin 22, and a legend element with its own `dash.draw`) but **has not been uploaded**.
- Upper sections (pop, types, traits, deaths, demog, fates, flows, maps, coats, kills, extras) still show the old v40 batch. Regenerate them with `analysis/aggregate.py <exp6 dir> <out>`.
- The experiments section shows exp4/v73 (`analysis/agg3.py`, pointed at the scenario batch). It needs cards or rows for the new scenarios (caretaker quits, unreliable caretaker) and the climates.
- Update the page text to name the version and describe the runs, in American spelling.

---

## 8. Literature used so far (for realism checks)
- Bradshaw (2012), *The Behaviour of the Domestic Cat*, ch. 8 (social behavior): peripheral cats in large colonies; rural yearling males are attacked and disperse. https://gwern.net/doc/cat/psychology/2012-bradshaw-behaviourdomesticcat-ch8-socialbehaviour.pdf
- Devillard et al. (2003), dispersal in a dense urban colony: no male dispersal; females disperse at 1–2 years in poorer condition. https://www.researchgate.net/publication/227995713_Dispersal_pattern_of_domestic_cats_Felis_catus_in_a_promiscuous_urban_population_Do_females_disperse_or_die
- Earlier work also covered coyote diets in built-up areas (Chicago-area studies find cats rare in coyote diets), feral kitten mortality, and stray-dog behavior. See NOTES.md for what each change was based on.

---

## 9. Ground rules for edits
- After every edit to colony.html: run make_fuzz, then `ui4` (errors []), then `fuzz` (ISSUES {}). For behavior changes, also run a 32-map test against the last baseline and report the differences.
- Keep determinism: use `SR()`, never `Math.random`, in sim code.
- Keep the UI text and help text in sync with behavior changes. Help text is in the page itself.
- Log every change and result in a new file in `notes/` (see `notes/README.md`; since 2026-12-22 `notes/NOTES.md` is closed).
- Commit with clear messages. Use git history instead of versioned file copies.
