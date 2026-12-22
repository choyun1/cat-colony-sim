# Feral cat colony simulator

A simulation of a community cat colony that runs in your browser. Cats with
their own personalities hunt, eat, fight, make friends and raise kittens on a
generated map, while people feed them, neuter them and adopt them.

**[Run the simulator](https://choyun1.github.io/cat-colony-sim/)** (nothing to
install; the live page is version 74, an older version than the code here)

| Farmstead | Suburban edge |
|---|---|
| ![Map of a farm with a barn, stone walls, a hay meadow and a road, with cats following the caretaker to a food bowl](docs/images/farmstead.jpg) | ![Map of a street with houses, lawns and a strip of woods, with cats crowding around two food bowls](docs/images/suburban-edge.jpg) |
| **Industrial lot** | **Old city** |
| ![Map of an industrial lot with a ditch, a stream and an overgrown lot, with cats gathered near a food bowl](docs/images/industrial-lot.jpg) | ![Map of dense city blocks with a market, a park and people walking the streets among the cats](docs/images/old-city.jpg) |

The pictures show the current code on day 12 of a run.

## What it simulates

- **Cats:** six personality types, from bullies to hiders. Traits pass from
  parents to kittens, so a colony's character shifts over generations.
- **Conflict:** each contest over food is a hawk–dove game (fight or back
  down), shaped by rank, grudges and friendships.
- **People:** caretakers with their own habits, trap-neuter-return (TNR),
  adopters, neighbors who complain and animal control.
- **Nature:** mice, birds, rats and rabbits to hunt; coyotes, foxes and raptors
  to avoid; disease, traffic, seasons and weather in seven climates.

You can follow one cat, trace its family tree, change the rules while the
colony runs, and compare two setups over many runs on the page itself.

## How far to trust it

It is a model for exploring ideas, not a forecast for a real colony. Of the
roughly 100 rates listed in [docs/SOURCES.md](docs/SOURCES.md), about 30 take
their value from a published study, about 20 follow the direction a study found
with a guessed size, and about 50 are guesses. That page also lists where the
model and the studies disagree.

**An example result.** What happens with no caretakers, neutering, adoption,
animal control or newcomers, so that the cats live on what they hunt and
scavenge? The table gives the number of cats on a map, averaged over 6
simulated years, on 8 maps per landscape. A simulated year is 40 days long by
default. The change is the mean ± standard error over the same 8 maps.

| Landscape | Default settings | No people or newcomers | Change | Colonies that died out |
|---|---|---|---|---|
| Farmstead | 42.7 | 4.9 | -37.7 ± 4.1 | 1 of 8 |
| Suburban edge | 35.4 | 3.5 | -31.8 ± 2.2 | 5 of 8 |
| Industrial lot | 46.5 | 7.0 | -39.5 ± 2.8 | 1 of 8 |
| Old city | 83.0 | 54.0 | -29.1 ± 3.3 | 0 of 8 |

No colony died out with the default settings. The old city keeps its food
stalls, cafés and doorstep bowls in this test, which is probably why it holds up
best. The runs are in [results/rabbits-2026-12-22](results/rabbits-2026-12-22)
and predate the latest grooming fix. The code and results were produced with AI
help, and the results are still under review.

## Run it on your computer

Download [sim/colony.html](sim/colony.html) and open it in a browser. The whole
simulator is that one file.

To change the code, edit `src/` and rebuild the page (needs Node.js):

```
npm ci
node tools/build.mjs
```

## Find your way around

| Where | What |
|---|---|
| [src/](src/README.md) | The simulator's source code and how it fits together |
| [sim/colony.html](sim/colony.html) | The built page; never edited by hand |
| [docs/SOURCES.md](docs/SOURCES.md) | Where each rate comes from |
| [docs/GLOSSARY.md](docs/GLOSSARY.md) | Short names used in the code |
| [docs/design/](docs/design) | Design notes for the larger changes |
| [notes/NOTES.md](notes/NOTES.md) | Lab notebook: every change, test and result |
| [results/](results) | Data from the test batches |
| [tools/](tools) and [tests/](tests) | Build, test and batch scripts, and the recorded runs they check against |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Project history up to 2026-12-19, and [what was lost](docs/MISSING.md) from that time |

Version 74 is also on claude.ai as a
[simulator page](https://claude.ai/artifact/XrW26k7ThLa1qCNXrfJH5o), with a
[dashboard](https://claude.ai/artifact/AvESNM9EwFvTQKpq18Lwzh) of older batch
results.

## Contributing

Read [AGENTS.md](AGENTS.md) first: it has the rules for people and AI agents
alike. Work on a branch, log changes in behavior in `notes/NOTES.md`, and open
a pull request. Cho reviews and merges.
