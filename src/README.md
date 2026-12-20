# Simulator source

The simulator is edited here, in pieces, and built into the single page
`sim/colony.html` that the browser, the test tools, GitHub Pages and the
claude.ai artifact all use.

```
node tools/build.mjs            # rebuild sim/colony.html after any change here
node tools/build.mjs --check    # does sim/colony.html match src/? (CI runs this)
```

Commit the rebuilt `sim/colony.html` together with the change to `src/`.

## How the pieces fit together

This is step 1 of the refactor in `docs/design/refactor-and-pages.md`:
the old single file was cut into pieces with no change to the code. So,
for now:

- **All the pieces share one scope.** They are joined, in the order listed
  in `parts.txt`, into one `<script>` block, as before. A function or
  variable defined in one file is visible in every other, and there are
  no `import` or `export` lines. Where something is defined is easiest to
  find with a search across `src/`.
- **Order matters.** A file can use at load time only what earlier files
  have already defined (functions excepted, which are visible
  everywhere). Do not reorder `parts.txt` casually.
- **`sim/` and `ui/` are a first sort, not yet a clean split.** Files in
  `sim/` change the colony; files in `ui/` draw it and handle the page.
  A few things are still on the wrong side: `ui/trust.js` holds
  simulation logic (caretakers' vet trips, hand TNR and rehoming), and
  `sim/constants.js` defines the `$` page helper and the shared globals
  for both sides. The next steps move these and turn the pieces into
  real modules.
- **File notes.** Lines at the top of a file that start with `//#` say
  what the file holds; the build leaves them out.

`index.template.html` is the page around the script (head, help text,
controls); `styles.css` is its style sheet.

## Files, in build order

| File | What it holds |
|---|---|
| `sim/constants.js` | Personality types, world size, time units, all settings (P) and their defaults, toggles, presets, the seeded random generator, and the shared global variables. |
| `sim/map/terrain.js` | Map generation, part 1: road layouts, the height field, streams and roads. |
| `sim/map/tiles.js` | Map generation, part 2: each patch built in layers (house, yard, water, woods, feeding stations, fields or lots), and buildMap. |
| `sim/routing.js` | Geometry helpers and routing around water: map lookups, crossesWater, the A* route grid and the route cache. |
| `sim/weather.js` | Weather spells, the climates, seasonal heat, coyote ground, the year clock and day length. |
| `sim/spatial-grid.js` | The spatial grid that lets a cat check only what is near it. |
| `sim/cats.js` | Senses, sleep debt and catnaps, newCat (every field a cat starts with), spawning mice and birds, cat names and life events, and small helpers about cats. |
| `sim/genetics.js` | Heritable traits, personality type from traits, coat color genes, choosing a father, starvation reserves. |
| `sim/toms-and-queens.js` | Toms, queens in heat, rival toms, female lines. |
| `sim/wildlife.js` | Bowl raiders and other predators: starting numbers, where they come from, cover. |
| `sim/disease-and-life-cycle.js` | Contagious disease (cat flu, FeLV, FIV), body condition and coming into heat, the life-cycle clock (YEAR and ages), nests and litters, mothers defending kittens, play, sleep poses, eating, injuries, and the name lists. |
| `sim/people.js` | Neighbors and their complaints, and makeCarer (one caretaker per patch, with a personality, tastes and a memory of cats). |
| `sim/knowledge.js` | Perches, fences and drinking spots, and what each cat knows of the map: learning places, looking about, exploring, forgetting, finding water. |
| `sim/rats.js` | Rats: where they live and their nightly foraging (ratStep). |
| `sim/caretaker-lives.js` | Caretakers' lives: trips, illness, moving away, replacements (lifeDay, vacate). |
| `sim/reset.js` | reset(): seeds the random generator, builds the map and the starting state S. |
| `sim/contests.js` | Contest records, harassment and the range shift, familiarity, and contests over food (hawk-dove). |
| `sim/decisions.js` | choose(): what a cat does next, from what it can sense and remember. |
| `sim/movement.js` | Beds, shelter from rain, rescue from water, and moveAround (walking around water). |
| `sim/step.js` | step(): one tick of the whole world. |
| `sim/archive.js` | The archive of every cat that has lived, and bodies left behind. |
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
