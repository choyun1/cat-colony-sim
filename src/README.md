# Simulator source

The simulator is edited here, in pieces, and built into the single page
`sim/colony.html` that the browser, the test tools, GitHub Pages, and the
claude.ai artifact all use.

```
npm ci                          # once: installs esbuild, ESLint, and Playwright
node tools/build.mjs            # rebuild sim/colony.html after any change here
node tools/build.mjs --check    # does sim/colony.html match src/? (CI runs this)
```

Commit the rebuilt `sim/colony.html` together with the change to `src/`.

Short names that the whole code uses (`P`, `S`, `TY`, `c.E`, `c.tr` and
the like) are explained, with units, in `docs/GLOSSARY.md`. Where the
simulator's rates come from is in `docs/SOURCES.md`.

## How the files fit together

Every file listed in `parts.txt` is a real JavaScript module (step 2 of
the refactor in `docs/design/refactor-and-pages.md`):

- **Each file has its own scope.** It lists what it uses, and from which
  file, in its `import` lines, and other files can use only what it
  `export`s. To find where something is defined, follow the import line.
- **Setters.** A module cannot assign a variable it imported, so a
  variable that other files change has a setter next to its declaration:
  `reset()` seeds the random generator with `setSR(...)` rather than
  `SR = ...`, and the page code selects a cat with `setSEL(cat)`.
  Reading the variable works as before.
- **Legacy pieces.** The build still accepts a file with no `import` or
  `export` lines: such files are joined, in `parts.txt` order, into one
  "legacy chunk" with one shared scope, the way the whole script worked
  before the refactor. No file is one now; the support stays so the
  build can bundle older layouts.

How it is built (`tools/build.mjs`, `tools/lib/source-parts.mjs`):

- **Load order.** Files load in the order their imports reach them,
  starting from the files listed in `parts.txt`, in that order. Code at
  the top of a file (outside functions) runs when the file loads.
  The build fails if a file uses, while it loads (outside functions), a
  name from a file that loads after it. This matters because the bundle
  turns top-level `let` and `const` into `var`, so reading too early
  would give `undefined` rather than an error.
  The check follows the functions a file calls while loading, by name,
  and counts unnamed functions as running at once, except event handlers
  and timers (`x.onclick = () => ...`, `addEventListener`, `setTimeout`).
  It cannot see order that matters only through the page (one file
  building buttons that another looks up); the smoke test covers that.
- **Other checks.** The build also fails on a name that is not defined
  anywhere (a missing import), an assignment to an imported name, and a
  top-level name declared in two files (names stay unique, as they were in
  one scope, so the bundler never renames one).
- **Bundling.** esbuild joins the modules and the legacy chunk into one
  function in the page, keeping names as written, with `"use strict"`
  (modules always run in strict mode). The built page has none of the
  comments in `src/` and esbuild's own line breaks and spacing; read and
  edit the code here, not in the page.
- **`sim/` is the simulation, `ui/` the page.** Files in `sim/` change
  the colony and import only from `sim/` (the build checks this), so the
  simulation can run without a page. When something happens that the page
  shows but that does not change the colony (a cat's call, a fight
  cloud, a new map to resize for, the ground changing look after the
  harvest), the simulation calls a hook in `sim/view-hooks.js`, which the
  page fills in (`ui/draw.js`, `ui/paint.js`). Files in `ui/` draw the
  colony and handle the page; `sim/constants.js` still defines the `$`
  page helper used by both.
- **File notes.** Lines at the top of a file that start with `//#` say
  what the file holds; the build leaves them out.
- **Formatting.** Every JavaScript file and the style sheet are formatted
  with Prettier (`.prettierrc.json`). Run `npx prettier --write <file>`
  after editing one; CI fails if a file drifts from Prettier's format. The
  page template is left as written (`.prettierignore` says why).

`sim/types.js` describes what a cat, a bowl, and a caretaker are made of:
every field, its type, and what it means. It holds only comments (JSDoc,
which TypeScript's checker can read) and is not in `parts.txt`, so it never
reaches the page. Update it when you add, rename, or remove a field.

`npm run types:check` (also run on every pull request) has TypeScript's
checker read these descriptions and check the files that opt in. A file opts
in with the line `// @ts-check` right after its `//#` notes. In those files
it catches a misspelled cat, bowl, or caretaker field, a missing or wrong
argument, and a value that may be null used as if it never were. Two limits:

- It does not catch a misspelled counter on the colony state (`S.something`):
  only the main lists of `S` are described. Wild animals, adopters, and dog
  walkers have only their position described.
- In a file without `// @ts-check`, nothing is reported. Every file in
  `src/sim/` has it; in `src/ui/`, only `cat-looks.js` and `animal-looks.js` do.

`/** @type {Cat} */ (x)` tells the checker "trust me, x is a cat here". It
checks nothing when the simulator runs, so use it only where the code around
it makes that true. The build takes these comments out.

`index.template.html` is the page around the script (head, help text,
controls); `styles.css` is its style sheet, in numbered sections that follow
the page from top to bottom (the list is at the top of the file).

## Files, in build order

| File | What it holds |
|---|---|
| `sim/constants.js` | Personality types, world size, time units, all settings (P) and their defaults, toggles, presets, the seeded random generator (SR, setSR, rnd, gauss), small helpers (`$`, clamp) and the speed steps. |
| `sim/view-hooks.js` | Hooks through which the simulation tells the page about speech bubbles, fight clouds, resizing, and repainting; they do nothing until the page fills them in. |
| `sim/shared-state.js` | The shared variables several files reassign: selected cat (SEL), colony state (S), the flood background, run, speed, and busy flags. Each moves into the module that sets it when that file becomes a module. |
| `sim/map/terrain.js` | Map generation, part 1: road layouts, the height field, streams, and roads. |
| `sim/map/tiles.js` | Map generation, part 2: each patch built in layers (house, yard, water, woods, feeding stations, fields or lots), and buildMap. Owns the map variables (LY, ROADS, STREAMS, BRIDGES, RM, MM, WM, FM, DG, DGW, DGH, MW, MH, W, H, K). |
| `sim/routing.js` | Geometry helpers and routing around water: map lookups, crossesWater, the A* route grid, and the route cache. |
| `sim/weather.js` | Weather spells, the climates, seasonal heat, coyote ground, the year clock, and day length. |
| `sim/spatial-grid.js` | The spatial grid that lets a cat check only what is near it. |
| `sim/cats.js` | Senses, sleep debt and catnaps, newCat (every field a cat starts with), spawning mice and birds, cat names and life events, and small helpers about cats. |
| `sim/genetics.js` | Heritable traits, personality type from traits, coat color genes, choosing a father, starvation reserves. |
| `sim/toms-and-queens.js` | Toms, queens in heat, rival toms, female lines. |
| `sim/wildlife.js` | Bowl raiders and other predators: starting numbers, where they come from, cover. |
| `sim/disease-and-life-cycle.js` | Contagious disease (cat flu, FeLV, FIV), body condition and coming into heat, the life-cycle clock (YEAR and ages), nests and litters, mothers defending kittens, play, sleep poses, eating, and injuries. |
| `sim/names.js` | The names given to people (HUMAN_NAMES) and to cats (CAT_NAMES), and nothing else. |
| `sim/people.js` | Neighbors and their complaints, and makeCarer (one caretaker per patch, with a personality, tastes, and a memory of cats). |
| `sim/knowledge.js` | Perches, fences, and drinking spots, and what each cat knows of the map: learning places, looking about, exploring, forgetting, finding water. |
| `sim/rats.js` | Rats: where they live and their nightly foraging (ratStep). |
| `sim/rabbits.js` | Rabbits: arrivals, daily life, what one is worth, and what becomes of them (rabbitStep, addRabbits). |
| `sim/caretaker-lives.js` | Caretakers' lives: trips, illness, moving away, replacements (caretakerLifeDay, vacateHouse, leaveForGood). |
| `sim/trust.js` | Trust between cats and caretakers, and what a caretaker does with a trusting cat (vet, hand TNR, rehoming). |
| `sim/season-looks.js` | How the land looks through the year in each climate (the LOOKS keyframe table) and woods cover, which the simulation uses for hiding; the page paints the land from the same table. |
| `sim/reset.js` | reset(): seeds the random generator, builds the map, and the starting state S. |
| `sim/stress.js` | Stress: what raises each cat's level, how it fades, its main cause, and how much more easily a stressed cat catches cat flu. What stressed cats do differently is in `sim/decisions.js` and `sim/movement.js`. |
| `sim/contests.js` | Contest records, harassment, and the range shift, familiarity, and contests over food (hawk-dove). |
| `sim/decisions.js` | choose(): what a cat does next, from what it can sense and remember. |
| `sim/movement.js` | Beds, shelter from rain, rescue from water, and moveAround (walking around water). |
| `sim/resting-spots.js` | How many cats fit at a perch, a tree, a building, or beside a friend, and where a cat goes when a spot is full. |
| `sim/step.js` | step(): one tick of the whole world. |
| `sim/archive.js` | The archive of every cat that has lived, and bodies left behind. |
| `sim/overlays-and-records.js` | Map overlay counts and the per-day records (record, recordArchive). |
| `ui/looks.js` | Drawing, part 1: the season's colors for painting the land (from `sim/season-looks.js`). |
| `ui/trees.js` | Drawing, part 2: trees with trunks, crowns, and bare branches, through the year. |
| `ui/home-shapes.js` | Drawing, part 3b: the shapes of homes, as parts that share the home's rectangle on the ground: a main house, a wing, a garage, a porch, or a patio; and their colors. |
| `ui/buildings.js` | Drawing, part 3: buildings with front walls and sloped roofs, the shadows that move with the time of day, lit windows, cats lying on roofs, and the bowls of food and water. |
| `ui/land.js` | Drawing, part 4: grass, lawns, overgrown ground, fields, the woods, streams, ditches, ponds, and roads. |
| `ui/paint.js` | Drawing, part 5: putting the land, hedges, fences, and buildings together in the background; fading from one picture of the land to the next; resizing. |
| `ui/cat-looks.js` | Drawing, part 6: how each cat looks: its portrait for the panels, and the same cat from above for the map. A page that reuses these files can change how a look is chosen, and what shows, through `catView`. |
| `ui/animal-looks.js` | Drawing, part 7: how the other animals look from above and how they move: dogs, night visitors, prey, hawks, and owls. |
| `ui/draw.js` | Drawing, part 8: markers, overlays, speech bubbles, fight clouds, and draw(). |
| `ui/tabs.js` | The tabs under the map, the Map options and Sim options panels, and the chapters of How it works: what is shown and what is hidden. |
| `ui/reality-check.js` | The reality check: this run beside figures measured in real cats, with their sources. |
| `ui/charts-and-panels.js` | The labels on the map, the full list of counts, and the cards for cats and caretakers (ui()). |
| `ui/dashboard.js` | The dashboard's charts (drawCharts()) and the shapes they are made of. |
| `ui/batch.js` | Skip 10 days, batch runs, and A/B comparisons. |
| `ui/controls.js` | Buttons, sliders, and map clicks. |
| `ui/inspect.js` | The inspect pane for the selected cat, info cards, following a cat. |
| `ui/family.js` | Family tree and female lines over time. |
| `ui/overlay-controls.js` | Overlay buttons. |
| `ui/export-and-loop.js` | CSV export, the sim info strip and low-power mode, the animation loop, and startup. |
