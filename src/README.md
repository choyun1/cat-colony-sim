# Simulator source

The simulator is edited here, in pieces, and built into the single page
`sim/colony.html` that the browser, the test tools, GitHub Pages and the
claude.ai artifact all use.

```
npm ci                          # once: installs esbuild, ESLint and Playwright
node tools/build.mjs            # rebuild sim/colony.html after any change here
node tools/build.mjs --check    # does sim/colony.html match src/? (CI runs this)
```

Commit the rebuilt `sim/colony.html` together with the change to `src/`.

## How the files fit together

The source is part way through the refactor in
`docs/design/refactor-and-pages.md`: from one shared script (step 1) to
real JavaScript modules (step 2), one area at a time. So a file listed in
`parts.txt` is one of two kinds:

- **A module** has `import` and `export` lines and its own scope. It can
  use only what it imports, and other files can use only what it exports.
  A module cannot assign a variable it imported (modules forbid it), so a
  variable that other files replace gets a setter: `reset()` seeds the
  random generator with `setSR(...)` rather than `SR = ...`. Modules so
  far: every file in `sim/` except `sim/shared-state.js`, `sim/reset.js`
  and `sim/overlays-and-records.js` (see the table).
- **A legacy piece** has no `import` or `export` lines. All legacy pieces
  are joined, in `parts.txt` order, into one "legacy chunk" that shares
  one scope, as the whole script did before: a function or variable
  defined in one piece is visible in every other. The chunk can use
  everything the modules export. A module can import from a legacy piece
  by its file name (`import { S } from './shared-state.js'`), so the
  imports already read the way they will once that piece is a module.

How it is built (`tools/build.mjs`, `tools/lib/source-parts.mjs`):

- **Load order.** Modules load before the legacy chunk, in the order their
  imports reach them; the legacy chunk keeps `parts.txt` order inside it.
  The build fails if a file uses, while it loads (outside functions), a
  name from a file that loads after it. This matters because the bundle
  turns top-level `let` and `const` into `var`, so reading too early
  would give `undefined` rather than an error.
- **Other checks.** The build also fails on a name that is not defined
  anywhere (a missing import), an assignment to an imported name, and a
  top-level name declared in two files (names stay unique, as they were in
  one scope, so the bundler never renames one).
- **Bundling.** esbuild joins the modules and the legacy chunk into one
  function in the page, keeping names as written, with `"use strict"`
  (modules always run in strict mode). The built page has none of the
  comments in `src/` and esbuild's own line breaks and spacing; read and
  edit the code here, not in the page.
- **`sim/` and `ui/` are a first sort, not yet a clean split.** Files in
  `sim/` change the colony; files in `ui/` draw it and handle the page.
  A few things are still on the wrong side: `ui/trust.js` holds
  simulation logic (caretakers' vet trips, hand TNR and rehoming), and
  `sim/constants.js` defines the `$` page helper. Later steps move these.
- **File notes.** Lines at the top of a file that start with `//#` say
  what the file holds; the build leaves them out.

`index.template.html` is the page around the script (head, help text,
controls); `styles.css` is its style sheet.

## Files, in build order

| File | What it holds |
|---|---|
| `sim/constants.js` | Module. Personality types, world size, time units, all settings (P) and their defaults, toggles, presets, the seeded random generator (SR, setSR, rnd, gauss), small helpers (`$`, clamp) and the speed steps. |
| `sim/shared-state.js` | The shared variables several files reassign: selected cat (SEL), colony state (S), the flood background, run, speed and busy flags. Each moves into the module that sets it when that file becomes a module. |
| `sim/map/terrain.js` | Module. Map generation, part 1: road layouts, the height field, streams and roads. |
| `sim/map/tiles.js` | Module. Map generation, part 2: each patch built in layers (house, yard, water, woods, feeding stations, fields or lots), and buildMap. Owns the map variables (LY, ROADS, STREAMS, BRIDGES, RM, MM, WM, FM, DG, DGW, DGH, MW, MH, W, H, K). |
| `sim/routing.js` | Module. Geometry helpers and routing around water: map lookups, crossesWater, the A* route grid and the route cache. |
| `sim/weather.js` | Module. Weather spells, the climates, seasonal heat, coyote ground, the year clock and day length. |
| `sim/spatial-grid.js` | Module. The spatial grid that lets a cat check only what is near it. |
| `sim/cats.js` | Module. Senses, sleep debt and catnaps, newCat (every field a cat starts with), spawning mice and birds, cat names and life events, and small helpers about cats. |
| `sim/genetics.js` | Module. Heritable traits, personality type from traits, coat color genes, choosing a father, starvation reserves. |
| `sim/toms-and-queens.js` | Module. Toms, queens in heat, rival toms, female lines. |
| `sim/wildlife.js` | Module. Bowl raiders and other predators: starting numbers, where they come from, cover. |
| `sim/disease-and-life-cycle.js` | Module. Contagious disease (cat flu, FeLV, FIV), body condition and coming into heat, the life-cycle clock (YEAR and ages), nests and litters, mothers defending kittens, play, sleep poses, eating, injuries, and the name lists. |
| `sim/people.js` | Module. Neighbors and their complaints, and makeCarer (one caretaker per patch, with a personality, tastes and a memory of cats). |
| `sim/knowledge.js` | Module. Perches, fences and drinking spots, and what each cat knows of the map: learning places, looking about, exploring, forgetting, finding water. |
| `sim/rats.js` | Module. Rats: where they live and their nightly foraging (ratStep). |
| `sim/caretaker-lives.js` | Module. Caretakers' lives: trips, illness, moving away, replacements (lifeDay, vacate). |
| `sim/reset.js` | reset(): seeds the random generator, builds the map and the starting state S. |
| `sim/contests.js` | Module. Contest records, harassment and the range shift, familiarity, and contests over food (hawk-dove). |
| `sim/decisions.js` | Module. choose(): what a cat does next, from what it can sense and remember. |
| `sim/movement.js` | Module. Beds, shelter from rain, rescue from water, and moveAround (walking around water). |
| `sim/step.js` | Module. step(): one tick of the whole world. |
| `sim/archive.js` | Module. The archive of every cat that has lived, and bodies left behind. |
| `sim/overlays-and-records.js` | Map overlay counts and the per-day records (record, archRecord). |
| `ui/looks.js` | Drawing, part 1: how the land looks through the year in each climate, and trees. |
| `ui/paint.js` | Drawing, part 2: painting the ground, streams, roads and buildings into the background; resizing. |
| `ui/draw.js` | Drawing, part 3: cats, markers, overlays, speech bubbles, fight clouds, and draw(). |
| `ui/charts-and-panels.js` | Charts, the reality-check table and the side panels (ui()). |
| `ui/batch.js` | Skip 10 days, batch runs and A/B comparisons. |
| `ui/controls.js` | Buttons, sliders and map clicks. |
| `ui/trust.js` | Trust between cats and caretakers, and what a caretaker does with a trusting cat (vet, hand TNR, rehoming). This is simulation logic; it moves into sim/ in a later step. |
| `ui/inspect.js` | The inspect pane for the selected cat, info cards, following a cat. |
| `ui/family.js` | Family tree and female lines over time. |
| `ui/overlay-controls.js` | Overlay buttons. |
| `ui/export-and-loop.js` | CSV export, map labels and low-power mode, the animation loop and startup. |
